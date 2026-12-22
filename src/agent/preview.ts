import 'server-only';
import { cookies } from 'next/headers';
import { job } from './ledger';
export type DraftTarget={collection:'events'|'stories'|'website-settings'|'site-copy';id?:number;updatedAt?:string;locale?:'en'|'am'};
export const PREVIEW_COOKIE='ahoc-agent-preview';
export async function previewTarget(user:string):Promise<DraftTarget|null>{
 try{
  const id=(await cookies()).get(PREVIEW_COOKIE)?.value;
  if(!id||!/^[0-9a-f-]{36}$/.test(id))return null;
  const row=await job(user,id);
  if(!row||row.state!=='applied')return null;
  const target=row.result?.draftTarget;
  if(!target||!['events','stories','website-settings','site-copy'].includes(target.collection))return null;
  return target as DraftTarget;
 }catch{return null;}
}
