import 'server-only';
import { cookies,headers } from 'next/headers';
import {getPayload} from 'payload';
import {cache} from 'react';
import config from '@payload-config';
import {parseManualPreview,MANUAL_PREVIEW_HEADER,type PreviewCollection} from '@/cms/manual-preview';
import { job } from './ledger';
export type DraftTarget={collection:PreviewCollection;id?:number;updatedAt?:string;locale?:'en'|'am'};
export const PREVIEW_COOKIE='ahoc-agent-preview';
export const manualPreviewTarget=cache(async function(user:string):Promise<DraftTarget|null>{
 try{
   const h=await headers();const parsed=parseManualPreview(h.get(MANUAL_PREVIEW_HEADER));
   if(!parsed)return null;
   const p=await getPayload({config});const actor=(await p.auth({headers:h})).user;
   if(!actor||String(actor.id)!==user)return null;
   const {collection,id,locale}=parsed;
   const d=collection==='website-settings'?await p.findGlobal({slug:collection,draft:true,depth:0,user:actor,overrideAccess:false}):await p.findByID({collection,id,locale,draft:true,depth:0,user:actor,overrideAccess:false});
   if(!d||d._status!=='draft'||('deletedAt' in d&&d.deletedAt))return null;
   return {collection,id,locale,updatedAt:d.updatedAt??undefined};
 }catch{return null;}
});
export async function previewTarget(user:string):Promise<DraftTarget|null>{
 try{
  if(parseManualPreview((await headers()).get(MANUAL_PREVIEW_HEADER)))return manualPreviewTarget(user);
  const id=(await cookies()).get(PREVIEW_COOKIE)?.value;
  if(!id||!/^[0-9a-f-]{36}$/.test(id))return null;
  const row=await job(user,id);
  if(!row||row.state!=='applied')return null;
  const target=row.result?.draftTarget;
  if(!target||!['events','stories','website-settings','site-copy'].includes(target.collection))return null;
  return target as DraftTarget;
 }catch{return null;}
}
