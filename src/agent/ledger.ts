import 'server-only';
import postgres from 'postgres';

let db: ReturnType<typeof postgres> | undefined;
let schemaReady: Promise<void> | undefined;
export const INITIAL_CENTS = 1000;
export const CONTENT_RESERVE = 2;
export const CODE_RESERVE = 50;
export const CODE_SESSION_LIMIT = 25;

function sql() {
  const url = process.env.AHOC_CMS_DATABASE_URL || process.env.DATABASE_URL;
  if (process.env.AHOC_STAFF_STAGE_LOCK !== 'true' || !url) throw new Error('Agent database not configured');
  return db ??= postgres(url, {max: 2});
}
async function schema() {
  const q = sql();
  await q`create table if not exists ahoc_agent_wallet (
    user_id text primary key, remaining_cents integer not null default 1000, created_at timestamptz not null default now()
  )`;
  await q`create table if not exists ahoc_agent_job (
    id uuid primary key, user_id text not null references ahoc_agent_wallet(user_id),
    mode text not null, state text not null, reserved_cents integer not null, charged_cents integer,
    provider_session text, result jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
  )`;
  await q`alter table ahoc_agent_job add column if not exists prompt text`;
  await q`alter table ahoc_agent_job add column if not exists previous_preview_id uuid`;
  await q`create index if not exists ahoc_agent_job_owner on ahoc_agent_job(user_id,created_at desc)`;
}
async function ready() {
  if (!schemaReady) schemaReady = schema().catch(e => { schemaReady=undefined; throw e; });
  await schemaReady;
}
export async function balance(user: string) {
  await ready();
  const q=sql();
  await q`insert into ahoc_agent_wallet(user_id) values (${user}) on conflict do nothing`;
  const [r]=await q`select remaining_cents from ahoc_agent_wallet where user_id=${user}`;
  if(!r)throw new Error("Agent wallet unavailable");
  return Number(r.remaining_cents);
}
export async function reserve(user:string,id:string,mode:'content'|'code'|'design',amount:number,prompt?:string,previousPreviewId?:string) {
  await ready();
  const q=sql();
  return q.begin(async t=>{
    await t`insert into ahoc_agent_wallet(user_id) values (${user}) on conflict do nothing`;
    const [wallet]=await t`select remaining_cents from ahoc_agent_wallet where user_id=${user} for update`;
    if(!wallet||Number(wallet.remaining_cents)<amount) return false;
    const [outstanding]=await t`select count(*)::int as n from ahoc_agent_job where user_id=${user} and state in ('starting','running','uncertain','applying','publishing')`;
    if(!outstanding||Number(outstanding.n)>0) throw new Error('A previous agent request still needs to finish or be reconciled.');
    await t`update ahoc_agent_wallet set remaining_cents=remaining_cents-${amount} where user_id=${user}`;
    await t`insert into ahoc_agent_job(id,user_id,mode,state,reserved_cents,prompt,previous_preview_id) values(${id},${user},${mode},'starting',${amount},${prompt??null},${previousPreviewId??null})`;
    return true;
  });
}
export async function attachSession(user:string,id:string,session:string) {
  await ready(); const q=sql();
  await q`update ahoc_agent_job set state='running',provider_session=${session},updated_at=now()
    where user_id=${user} and id=${id} and state='starting'`;
}
export async function job(user:string,id:string) {
  await ready(); const [r]=await sql()`select * from ahoc_agent_job where user_id=${user} and id=${id}`;
  return r;
}
export async function markUncertain(user:string,id:string) {
  await ready();await sql()`update ahoc_agent_job set state='uncertain',updated_at=now() where user_id=${user} and id=${id} and state='starting'`;
}
/** Settle once, under transaction and account row lock. For unknown usage keep the full hold. */
export async function settle(user:string,id:string,state:'complete'|'failed',charge:number|null,result:Record<string,unknown>) {
  await ready(); const q=sql();
  await q.begin(async t=>{
    await t`select remaining_cents from ahoc_agent_wallet where user_id=${user} for update`;
    const [r]=await t`select reserved_cents,state from ahoc_agent_job where user_id=${user} and id=${id} for update`;
    if(!r || !['starting','running'].includes(r.state))return;
    const held=Number(r.reserved_cents);
    const charged=charge===null?held:Math.max(0,Math.ceil(charge));
    await t`update ahoc_agent_wallet set remaining_cents=remaining_cents+${held-charged} where user_id=${user}`;
    await t`update ahoc_agent_job set state=${state},charged_cents=${charged},result=${q.json(result as Parameters<typeof q.json>[0])},updated_at=now() where user_id=${user} and id=${id}`;
  });
}
export async function claimDraft(user:string,id:string) {
  await ready(); const q=sql();
  const [r]=await q`update ahoc_agent_job set state='applying',updated_at=now()
      where user_id=${user} and id=${id} and state='complete' and mode='content' and (coalesce(result->'draft','null'::jsonb)<>'null'::jsonb or coalesce(result->'settings','null'::jsonb)<>'null'::jsonb or coalesce(result->'textEdit','null'::jsonb)<>'null'::jsonb)
      returning result`;
  return r?.result;
}
export async function finishDraft(user:string,id:string,url:string|null,target?:{collection:string;id?:number;updatedAt?:string;locale?:string}) {
  await ready(); const q=sql();
  if(url)await q`update ahoc_agent_job set state='applied',result=result||${q.json({draftUrl:url,draftTarget:target??null})},updated_at=now() where user_id=${user} and id=${id} and state='applying'`;
  else await q`update ahoc_agent_job set state='complete',updated_at=now() where user_id=${user} and id=${id} and state='applying'`;
}

export async function recentJob(user:string) {
  await ready(); const [r]=await sql()`select id,mode,state,charged_cents,result,prompt,created_at,previous_preview_id from ahoc_agent_job where user_id=${user} order by created_at desc limit 1`;
  return r??null;
}

export async function claimPublish(user:string,id:string){
 await ready();const q=sql();
 const [r]=await q`update ahoc_agent_job set state='publishing',updated_at=now() where user_id=${user} and id=${id} and state='applied' returning result`;
 return r?.result;
}
export async function finishPublish(user:string,id:string,published:boolean){
 await ready();const q=sql();
 await q`update ahoc_agent_job set state=${published?'published':'applied'},updated_at=now() where user_id=${user} and id=${id} and state='publishing'`;
}

/** Return only recent account-owned conversational history, never provider session IDs or credentials. */
export async function chatHistory(user:string){
 await ready();
 const rows=await sql()`select id,mode,state,prompt,created_at,charged_cents,result->>'reply' as reply,result->>'draftUrl' as draft_url from ahoc_agent_job where user_id=${user} order by created_at desc limit 30`;
 return rows.reverse();
}
export async function supersedeDraft(user:string,id:string){
 await ready();await sql()`update ahoc_agent_job set state='superseded',updated_at=now() where user_id=${user} and id=${id} and state='applied'`;
}

/** The most recent still-editable agent draft for this account, not a manual CMS edit. */
export async function recentAppliedJob(user:string){
 await ready();const [r]=await sql()`select id,mode,state,charged_cents,result,prompt,created_at,previous_preview_id from ahoc_agent_job where user_id=${user} and state='applied' order by updated_at desc limit 1`;
 return r??null;
}
