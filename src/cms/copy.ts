import 'server-only';
import { getPayload } from 'payload';
import config from '@payload-config';
import { cmsReady,cmsUser } from './content';
import { previewTarget } from '@/agent/preview';
import {requestSiteKind} from './site-host';
import {publicSiteIsLive} from './public-site';

/** Only overlay known translation leaf keys, and only for authenticated staging. */
export async function cmsMessages<T extends object>(original:T,locale:'en'|'am'):Promise<T>{
 if(!cmsReady())return original;
 try{
  const kind=await requestSiteKind();
  const publicHost=kind==='public';
  if(publicHost&&!await publicSiteIsLive())return original;
  const u=publicHost?null:kind==='staff'?await cmsUser():null;
  if(!publicHost&&!u)return original;
  const p=await getPayload({config});
  const docs=await p.find({collection:'site-copy',locale,draft:false,where:{_status:{equals:'published'}},overrideAccess:true,limit:500,depth:0});
  if(!docs.docs.length)return original;
  const result=structuredClone(original) as Record<string,unknown>;
  const preview=u?await previewTarget(String(u.id)):null;
  let records=docs.docs;
  if(preview?.collection==='site-copy'&&preview.id&&preview.locale===locale){const d=await p.findByID({collection:'site-copy',id:preview.id,draft:true,locale,depth:0,overrideAccess:true});if(d.updatedAt===preview.updatedAt)records=[...records.filter(r=>r.id!==d.id),d];}
  for(const doc of records){
    const segments=doc.key.split('.');
    if(segments.some(k=>['__proto__','prototype','constructor'].includes(k)))continue;
    let target=result;
    for(const segment of segments.slice(0,-1)){
      const v=target[segment];
      if(!v||typeof v!=='object'||Array.isArray(v)){target={};break;}
      target=v as Record<string,unknown>;
    }
    const key=segments.at(-1);
    if(key&&typeof target[key]==='string')target[key]=doc.value??'';
  }
  return result as T;
 }catch(error){console.error('[AHOC CMS] text read failed',error instanceof Error?error.name:'unknown');throw new Error('Website text is temporarily unavailable. Reload before editing or publishing.');}
}
