import 'server-only';
import postgres from 'postgres';
import { randomUUID } from 'node:crypto';
import { job } from './ledger';
import { DEFAULT_TOKENS, DESIGN_SCHEMA, applyDesignDiff, designDigest, validateTokens, tokenChanges, type DesignTokens } from './design-tokens';

export const DESIGN_PREVIEW_COOKIE='ahoc-design-preview';
const initialId='initial-v1';
const previewMinutes=15;
let db:ReturnType<typeof postgres>|undefined;
let schemaReady:Promise<void>|undefined;
export class DesignReleaseError extends Error{}
function guard(message:string):never{throw new DesignReleaseError(message);}
function sql(){
 const url=process.env.AHOC_CMS_DATABASE_URL||process.env.DATABASE_URL;
 if(process.env.AHOC_STAFF_STAGE_LOCK!=='true'||!url)throw new Error('Design ledger unavailable');
 return db??=postgres(url,{max:2});
}
type Revision={id:string;digest:string;tokens:DesignTokens;schemaVersion:string};
function revision(row:Record<string,unknown>):Revision{
 const tokens=validateTokens(row.tokens);
 if(row.schema_version!==DESIGN_SCHEMA||row.digest!==designDigest(tokens))throw new Error('Incompatible design revision');
 return {id:String(row.id),digest:String(row.digest),schemaVersion:DESIGN_SCHEMA,tokens};
}
export const DEFAULT_REVISION:Revision={id:initialId,digest:designDigest(DEFAULT_TOKENS),schemaVersion:DESIGN_SCHEMA,tokens:DEFAULT_TOKENS};

async function schema(){
 const q=sql();
 await q.begin(async t=>{
  await t`select pg_advisory_xact_lock(73120261222)`;
  await t`create table if not exists ahoc_design_active (
    singleton boolean primary key check (singleton), id text not null, schema_version text not null,
    digest text not null, tokens jsonb not null, updated_at timestamptz not null default now()
  )`;
  await t`create table if not exists ahoc_design_baseline (
    job_id uuid primary key, owner_id text not null, revision_id text not null,
    schema_version text not null, digest text not null, tokens jsonb not null, created_at timestamptz not null default now()
  )`;
  await t`create table if not exists ahoc_design_candidate (
    id uuid primary key, owner_id text not null, source text not null,
    base_id text not null, base_digest text not null, base_tokens jsonb not null,
    schema_version text not null, digest text not null, tokens jsonb not null,
    state text not null check(state in ('pending','published')),
    preview_nonce uuid, preview_expires timestamptz,
    preview_en_desktop boolean not null default false, preview_en_mobile boolean not null default false,
    preview_am_desktop boolean not null default false, preview_am_mobile boolean not null default false,
    created_at timestamptz not null default now(), published_at timestamptz
  )`;
  await t`insert into ahoc_design_active(singleton,id,schema_version,digest,tokens)
    values(true,${initialId},${DESIGN_SCHEMA},${DEFAULT_REVISION.digest},${q.json(DEFAULT_TOKENS)})
    on conflict(singleton) do nothing`;
 });
}
async function ready(){
 if(!schemaReady)schemaReady=schema().catch(e=>{schemaReady=undefined;throw e});
 await schemaReady;
}
export async function activeDesign():Promise<Revision>{
 await ready();
 const [r]=await sql()`select id,schema_version,digest,tokens from ahoc_design_active where singleton=true`;
 if(!r)throw new Error('Missing active design');
 return revision(r);
}
/** Captured from the exact canonical stylesheet sent to the isolated code agent. */
export async function recordBaseline(owner:string,jobId:string,base:Revision){
 await ready();
 const q=sql();
 await q`insert into ahoc_design_baseline(job_id,owner_id,revision_id,schema_version,digest,tokens)
 values(${jobId},${owner},${base.id},${base.schemaVersion},${base.digest},${q.json(base.tokens)}) on conflict(job_id) do nothing`;
}
type CandidateRow=Record<string,unknown>;
function publicCandidate(r:CandidateRow){
 const rev=revision(r),before=validateTokens(r.base_tokens);
 if(r.base_digest!==designDigest(before))throw new Error('Candidate baseline invalid');
 return {id:rev.id,digest:rev.digest,state:String(r.state),baseId:String(r.base_id),source:String(r.source),
 changes:tokenChanges(before,rev.tokens),createdAt:r.created_at,publishedAt:r.published_at};
}
export async function getDesignState(owner:string){
 await ready();
 const q=sql(),active=await activeDesign();
 const [latest]=await q`select * from ahoc_design_candidate where owner_id=${owner} and state='pending' order by created_at desc limit 1`;
 const published=await q`select id,source,digest,published_at from ahoc_design_candidate where state='published' order by published_at desc limit 30`;
 return {active:{id:active.id,digest:active.digest},candidate:latest?publicCandidate(latest):null,
 revisions:[...published.map(r=>({id:String(r.id),source:String(r.source),digest:String(r.digest),publishedAt:r.published_at})),{id:initialId,source:'Original design',digest:DEFAULT_REVISION.digest,publishedAt:null}]};
}
export async function prepareDesignCandidate(owner:string,jobId:string){
 await ready();
 const old=await job(owner,jobId);
 if(!old||!['code','design'].includes(old.mode)||old.state!=='complete'||(old.mode==='code'?typeof old.result?.patch!=='string':!old.result?.designValues))guard('No completed design proposal for this staff account.');
 const q=sql();
 const [snap]=await q`select revision_id as id,schema_version,digest,tokens from ahoc_design_baseline where job_id=${jobId} and owner_id=${owner}`;
 if(!snap)guard('This patch predates the validated style lane. It can be downloaded, but cannot be directly released.');
 const base=revision(snap);
 let tokens:DesignTokens;
 try{tokens=old.mode==='design'?validateTokens(old.result.designValues):applyDesignDiff(base.tokens,old.result.patch);if(!tokenChanges(base.tokens,tokens).length)throw Error('No design change was proposed.');}catch(e){
  guard(e instanceof Error?e.message:'This patch requires a developer review.');
 }
 return q.begin(async t=>{
   const [a]=await t`select id,digest from ahoc_design_active where singleton=true for update`;
   const [prior]=await t`select * from ahoc_design_candidate where id=${jobId} and owner_id=${owner}`;
   if(prior)return publicCandidate(prior);
   if(!a||a.id!==base.id||a.digest!==base.digest)guard('The published design changed after this code request. Generate a new proposal against the current design.');
   const [r]=await t`insert into ahoc_design_candidate(id,owner_id,source,base_id,base_digest,base_tokens,schema_version,digest,tokens,state)
     values(${jobId},${owner},${old.mode==='design'?'Website design assistant':'Earlier design proposal'},${base.id},${base.digest},${q.json(base.tokens)},${DESIGN_SCHEMA},${designDigest(tokens)},${q.json(tokens)},'pending') returning *`;
   if(!r)throw new Error('Unable to persist candidate');
   return publicCandidate(r);
 });
}
export async function prepareRollback(owner:string,targetId:string){
 await ready();const q=sql();
 return q.begin(async t=>{
  const [current]=await t`select * from ahoc_design_active where singleton=true for update`;
  if(!current)throw new Error('Active design missing');
  const base=revision(current);
  if(base.id===targetId)guard('That revision is already published.');
  const target=targetId===initialId?DEFAULT_REVISION:await (async()=>{
    const [r]=await t`select * from ahoc_design_candidate where id=${targetId} and state='published'`;
    if(!r)guard('Published revision not found.');
    return revision(r);
  })();
  if(target.digest===base.digest)guard('The selected revision already matches the live design.');
  const [r]=await t`insert into ahoc_design_candidate(id,owner_id,source,base_id,base_digest,base_tokens,schema_version,digest,tokens,state)
    values(${randomUUID()},${owner},${'Rollback to '+target.id},${base.id},${base.digest},${q.json(base.tokens)},${DESIGN_SCHEMA},${target.digest},${q.json(target.tokens)},'pending') returning *`;
  if(!r)throw new Error('Unable to persist rollback');
  return publicCandidate(r);
 });
}
export async function beginDesignPreview(owner:string,id:string,digest:string){
 await ready();const q=sql();const nonce=randomUUID();
 const result=await q`update ahoc_design_candidate c set preview_nonce=${nonce},
 preview_expires=now()+(${previewMinutes} * interval '1 minute'),preview_en_desktop=false,preview_en_mobile=false,preview_am_desktop=false,preview_am_mobile=false
 from ahoc_design_active a where c.owner_id=${owner} and c.id=${id} and c.digest=${digest} and c.state='pending'
 and a.singleton=true and c.base_id=a.id and c.base_digest=a.digest returning c.id`;
 if(result.length!==1)guard('Candidate not found, already published, or based on a stale design.');
 return nonce;
}
export async function previewDesign(owner:string,nonce:string,locale:'en'|'am',viewport:'desktop'|'mobile'):Promise<Revision|null>{
 if(!/^[0-9a-f-]{36}$/.test(nonce))return null;
 await ready();const q=sql();
 const [row]=await q`select c.* from ahoc_design_candidate c join ahoc_design_active a on a.singleton=true and c.base_id=a.id and c.base_digest=a.digest
 where c.owner_id=${owner} and c.preview_nonce=${nonce} and c.preview_expires>now() and c.state='pending'`;
 if(!row)return null;
 const rev=revision(row);
 // Server records that each exact locale candidate actually reached the renderer.
 // The UI additionally requires explicit desktop/mobile human inspection.
 await q`update ahoc_design_candidate set
 preview_en_desktop=preview_en_desktop or ${locale==='en'&&viewport==='desktop'},
 preview_en_mobile=preview_en_mobile or ${locale==='en'&&viewport==='mobile'},
 preview_am_desktop=preview_am_desktop or ${locale==='am'&&viewport==='desktop'},
 preview_am_mobile=preview_am_mobile or ${locale==='am'&&viewport==='mobile'}
 where id=${rev.id} and owner_id=${owner} and preview_nonce=${nonce} and state='pending'`;
 return rev;
}
export async function publishDesign(owner:string,id:string,digest:string,nonce:string){
 await ready();const q=sql();
 return q.begin(async t=>{
   const [a]=await t`select * from ahoc_design_active where singleton=true for update`;
   const [c]=await t`select * from ahoc_design_candidate where id=${id} and owner_id=${owner} for update`;
   if(!a||!c)guard('Candidate not found.');
   const active=revision(a),candidate=revision(c);
   if(c.state==='published'&&active.id===id&&candidate.digest===digest)return publicCandidate(c);
   if(c.state!=='pending'||candidate.digest!==digest||c.base_id!==active.id||c.base_digest!==active.digest)guard('The reviewed candidate is stale or no longer pending.');
   if(c.preview_nonce!==nonce||!c.preview_en_desktop||!c.preview_en_mobile||!c.preview_am_desktop||!c.preview_am_mobile||!c.preview_expires||new Date(String(c.preview_expires)).getTime()<=Date.now())
     guard('Open a fresh preview and review both languages at desktop and mobile widths before approving.');
   // Revalidate exact typed candidate under the same transaction as active-pointer change.
   validateTokens(candidate.tokens);
   await t`update ahoc_design_active set id=${candidate.id},schema_version=${DESIGN_SCHEMA},digest=${candidate.digest},tokens=${q.json(candidate.tokens)},updated_at=now() where singleton=true`;
   const [published]=await t`update ahoc_design_candidate set state='published',published_at=now(),preview_nonce=null,preview_expires=null where id=${id} returning *`;
   if(!published)throw new Error('Publication failed');
   return publicCandidate(published);
 });
}
