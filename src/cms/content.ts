import 'server-only';
import config from '@payload-config';
import { getPayload, type Where } from 'payload';
import {headers} from 'next/headers';
import {previewTarget,type DraftTarget} from '@/agent/preview';
import {cache} from 'react';
import {requestSiteKind} from './site-host';
import {publicSiteIsLive} from './public-site';

export const cmsReady=()=>process.env.AHOC_STAFF_STAGE_LOCK==='true' && Boolean((process.env.AHOC_CMS_DATABASE_URL||process.env.DATABASE_URL)&&process.env.AHOC_ADMIN_SESSION_SECRET);
export const cmsUser=cache(async function(){
  if(!cmsReady()||await requestSiteKind()!=='staff') return null;
  const payload=await getPayload({config});
  return (await payload.auth({headers:await headers()})).user;
});
function media(input:unknown,publicHost:boolean){
 if(!input||typeof input!=='object')return undefined;
 const v=input as {id?:string|number;url?:string;alt?:string|{en?:string};deletedAt?:string|null};
 if(v.deletedAt)return undefined;
 const url=publicHost&&/^\d+$/.test(String(v.id))?'/api/public-media/'+v.id:publicHost?undefined:v.url;
 return url?{asset:true,url,alt:typeof v.alt==='string'?v.alt:v.alt?.en}:undefined;
}
type Row={id:string|number;slug?:string;title?:unknown;summary?:unknown;excerpt?:unknown;body?:unknown;venue?:unknown;category?:string;startDate?:string;endDate?:string;publishedAt?:string;heroImage?:unknown;coverImage?:unknown};
function normalize(row:Row, type:'event'|'newsPost',publicHost:boolean){
 return {_id:String(row.id),_type:type,slug:{current:row.slug},title:row.title,summary:row.summary,excerpt:row.excerpt,body:row.body,category:row.category,startDate:row.startDate,endDate:row.endDate,publishedAt:row.publishedAt,space:{title:row.venue},image:media(row.heroImage,publicHost),coverImage:media(row.coverImage,publicHost)};
}
// Public content adapter, provider-neutral views read only published records.
// Only uses our own Payload/PostgreSQL; never calls Sanity.
export async function cmsFetch<T>({query,params={},fallback}:{query:string;params?:Record<string,unknown>;fallback:T;revalidate?:number}):Promise<T>{
 if (!cmsReady()) return fallback;
 const kind=await requestSiteKind();
 const publicHost=kind==='public';
 if(publicHost){if(!await publicSiteIsLive())return fallback;}
 else if(kind!=='staff'||!await cmsUser())return fallback;
 try {
   const p=await getPayload({config});
   let preview:DraftTarget|null=null;
   if(!publicHost){const user=await cmsUser();if(user)preview=await previewTarget(String(user.id));}
   if(query==='settings'){
     let g=await p.findGlobal({slug:'website-settings',draft:false,depth:1,overrideAccess:true});
     if(preview?.collection==='website-settings'){const draft=await p.findGlobal({slug:'website-settings',draft:true,depth:1,overrideAccess:true});if(draft.updatedAt===preview.updatedAt)g=draft;}
     return {...g,homepageHero:media(g.homepageHero,publicHost),statementImage:media(g.statementImage,publicHost),websiteLogo:media(g.websiteLogo,publicHost)} as T;
   }
   const now=new Date().toISOString();
   const base:Where={_status:{equals:'published'}};
   async function find(collection:'events'|'stories',where:Where,sort:string){
    const r=await p.find({collection,where:{and:[base,where]},locale:'all',depth:1,draft:false,sort,limit:100,overrideAccess:true});
    let rows=r.docs as unknown as Row[];
    if(preview?.collection===collection&&preview.id){
      const d=await p.findByID({collection,id:preview.id,draft:true,locale:'all',depth:1,overrideAccess:true}) as unknown as Row&{updatedAt?:string};
      if(d.updatedAt===preview.updatedAt){
        rows=rows.filter(x=>x.id!==d.id);
        const match=query==='events-on-view'?Boolean(d.startDate&&d.endDate&&d.startDate<=now&&d.endDate>=now):
          query==='events-upcoming'?Boolean(d.startDate&&d.startDate>now):
          query==='events-past'?Boolean(d.endDate&&d.endDate<now):
          query==='event-by-slug'||query==='story-by-slug'?d.slug===String(params.slug):
          query==='stories'?Boolean(d.publishedAt&&d.publishedAt<=now):true;
        if(match)rows=[d,...rows];
      }
    }
    return rows.map(d=>normalize(d,collection==='events'?'event':'newsPost',publicHost));
   }
   if(query==='events-on-view')return await find('events',{startDate:{less_than_equal:now},endDate:{greater_than_equal:now}},'startDate') as T;
   if(query==='events-upcoming')return await find('events',{startDate:{greater_than:now}},'startDate') as T;
   if(query==='events-past')return await find('events',{endDate:{less_than:now}},'-endDate') as T;
   if(query==='event-by-slug')return (await find('events',{slug:{equals:String(params.slug)}},'startDate'))[0] as T ?? fallback;
   if(query==='stories')return await find('stories',{publishedAt:{less_than_equal:now}},'-publishedAt') as T;
   if(query==='story-by-slug')return (await find('stories',{slug:{equals:String(params.slug)},publishedAt:{less_than_equal:now}},'-publishedAt'))[0] as T ?? fallback;
   async function editorial(collection:'artists'|'spaces'|'pages',where:Where={},sort='position'){
     const r=await p.find({collection,locale:'all',where:{and:[base,where]},draft:false,depth:1,limit:150,sort,overrideAccess:true,trash:false});
     let records=r.docs;
     if(preview?.collection===collection&&preview.id){
       const d=await p.findByID({collection,id:preview.id,draft:true,locale:'all',depth:1,overrideAccess:true});
       if(d.updatedAt===preview.updatedAt&&(!('deletedAt' in d)||!d.deletedAt)){
         const detailMatch=query!=='page-by-slug'||d.slug===String(params.slug);
         if(detailMatch)records=[...records.filter(x=>x.id!==d.id),d];
       }
     }
     return records.map(d=>{
       const row=d as unknown as Record<string,unknown>;
       return {...row,_id:String(row.id),_type:collection==='artists'?'artist':collection==='spaces'?'space':'page',
         slug:{current:row.slug},image:media(row.image??row.portrait??row.heroImage,publicHost),summary:row.description};
     });
   }
   if(query==='spaces')return await editorial('spaces') as T;
   if(query==='artists')return await editorial('artists') as T;
   if(query==='pages')return await editorial('pages',{},'title') as T;
   if(query==='page-by-slug')return (await editorial('pages',{slug:{equals:String(params.slug)}},'title'))[0] as T??fallback;
   if(query==='search')return [...await find('events',{},'startDate'),...await find('stories',{publishedAt:{less_than_equal:now}},'-publishedAt'),...await editorial('artists'),...await editorial('spaces')] as T;
   return fallback;
 } catch (error) {console.error('[AHOC CMS] read failed',error instanceof Error?error.message:'unknown');throw new Error('Website content is temporarily unavailable. Reload before editing or publishing.');}
}
