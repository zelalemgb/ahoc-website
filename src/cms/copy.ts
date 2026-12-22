import 'server-only';
import { getPayload } from 'payload';
import config from '@payload-config';
import { cmsReady,cmsUser } from './content';
import { previewTarget } from '@/agent/preview';

/** Only overlay known translation leaf keys, and only for authenticated staging. */
export async function cmsMessages<T extends object>(original:T,locale:'en'|'am'):Promise<T>{
 if(!cmsReady())return original;
 try{
  const u=await cmsUser();if(!u)return original;
  const p=await getPayload({config});
  const docs=await p.find({collection:'site-copy',locale,draft:false,where:{_status:{equals:'published'}},overrideAccess:true,limit:500,depth:0});
  if(!docs.docs.length)return original;
  const result=structuredClone(original) as Record<string,unknown>;
  const preview=await previewTarget(String(u.id));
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
 }catch{return original;}
}
