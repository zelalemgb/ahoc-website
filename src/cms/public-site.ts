import 'server-only';
import {cache} from 'react';
import postgres from 'postgres';
import {siteHosts} from './site-host';

let db: ReturnType<typeof postgres>|undefined;
function sql() {
  const url=process.env.AHOC_CMS_DATABASE_URL||process.env.DATABASE_URL;
  if(process.env.AHOC_STAFF_STAGE_LOCK!=='true'||!url)throw new Error('Public release database is unavailable');
  return db??=postgres(url,{max:2});
}
function readyToLaunch(){
  const hosts=siteHosts();
  // The operator attests verified backup + restore and domain readiness once.
  // This never makes the site live; only a staff publisher's explicit action does.
  return process.env.AHOC_STAFF_STAGE_LOCK==='true' && hosts.valid && hosts.publicHosts.length>0 &&
    process.env.AHOC_PUBLIC_RELEASE_READY==='true' &&
    Boolean(process.env.AHOC_CMS_DATABASE_URL||process.env.DATABASE_URL);
}
export function releaseConfiguration(){
  const {publicHosts,valid}=siteHosts();
  return {configured:valid&&publicHosts.length>0,ready:readyToLaunch(),publicUrl:publicHosts[0]?(process.env.NODE_ENV==='development'?'http://':'https://')+publicHosts[0]:null};
}
async function readLive(){
  if(!readyToLaunch())return false;
  try{
    const [r]=await sql()`select live from ahoc_public_launch where id=1`;
    return r?.live===true;
  }catch{return false;}
}
/** RSC memoization is request-scoped, never cross-request caching. */
export const publicSiteIsLive=cache(readLive);
export async function changePublicLaunch(live:boolean,userId:string){
  if(!readyToLaunch())throw new Error('Public release has not passed infrastructure preflight');
  const q=sql();
  await q.begin(async t=>{
    await t`create table if not exists ahoc_public_launch (
      id integer primary key check(id=1),live boolean not null default false,updated_at timestamptz not null default now(),updated_by text not null
    )`;
    await t`create table if not exists ahoc_public_launch_history (
      id bigserial primary key,live boolean not null,changed_at timestamptz not null default now(),changed_by text not null
    )`;
    await t`insert into ahoc_public_launch(id,live,updated_by) values(1,false,${userId}) on conflict do nothing`;
    const [old]=await t`select live from ahoc_public_launch where id=1 for update`;
    if(!old||old.live===live)return;
    await t`update ahoc_public_launch set live=${live},updated_at=now(),updated_by=${userId} where id=1`;
    await t`insert into ahoc_public_launch_history(live,changed_by) values(${live},${userId})`;
  });
}
