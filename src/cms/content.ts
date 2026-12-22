import 'server-only';
import config from '@payload-config';
import { getPayload, type Where } from 'payload';
import { headers } from 'next/headers';

export const cmsReady=()=>process.env.AHOC_STAFF_STAGE_LOCK==='true' && Boolean((process.env.AHOC_CMS_DATABASE_URL||process.env.DATABASE_URL)&&process.env.AHOC_ADMIN_SESSION_SECRET);
export async function cmsUser(){
  if(!cmsReady()) return null;
  const payload=await getPayload({config});
  return (await payload.auth({headers:await headers()})).user;
}
function media(input:unknown){
 if(!input||typeof input!=='object')return undefined;
 const v=input as {url?:string;alt?:string|{en?:string}};
 return v.url?{asset:true,url:v.url,alt:typeof v.alt==='string'?v.alt:v.alt?.en}:undefined;
}
type Row={id:string|number;slug?:string;title?:unknown;summary?:unknown;excerpt?:unknown;body?:unknown;venue?:unknown;category?:string;startDate?:string;endDate?:string;publishedAt?:string;heroImage?:unknown;coverImage?:unknown};
function normalize(row:Row, type:'event'|'newsPost'){
 return {_id:String(row.id),_type:type,slug:{current:row.slug},title:row.title,summary:row.summary,excerpt:row.excerpt,body:row.body,category:row.category,startDate:row.startDate,endDate:row.endDate,publishedAt:row.publishedAt,space:{title:row.venue},image:media(row.heroImage),coverImage:media(row.coverImage)};
}
// Public content adapter, provider-neutral views read only published records.
// Only uses our own Payload/PostgreSQL; never calls Sanity.
export async function cmsFetch<T>({query,params={},fallback}:{query:string;params?:Record<string,unknown>;fallback:T;revalidate?:number}):Promise<T>{
 if (!cmsReady()) return fallback;
 try {
   const p=await getPayload({config});
   if(query==='settings'){
     const g=await p.findGlobal({slug:'website-settings',draft:false,depth:1,overrideAccess:true});
     return {...g,homepageHero:media(g.homepageHero)} as T;
   }
   const now=new Date().toISOString();
   const base:Where={_status:{equals:'published'}};
   async function find(collection:'events'|'stories',where:Where,sort:string){
    const r=await p.find({collection,where:{and:[base,where]},locale:'all',depth:1,draft:false,sort,limit:100,overrideAccess:true});
    return r.docs.map(d=>normalize(d as unknown as Row,collection==='events'?'event':'newsPost'));
   }
   if(query==='events-on-view')return await find('events',{startDate:{less_than_equal:now},endDate:{greater_than_equal:now}},'startDate') as T;
   if(query==='events-upcoming')return await find('events',{startDate:{greater_than:now}},'startDate') as T;
   if(query==='events-past')return await find('events',{endDate:{less_than:now}},'-endDate') as T;
   if(query==='event-by-slug')return (await find('events',{slug:{equals:String(params.slug)}},'startDate'))[0] as T ?? fallback;
   if(query==='stories')return await find('stories',{publishedAt:{less_than_equal:now}},'-publishedAt') as T;
   if(query==='story-by-slug')return (await find('stories',{slug:{equals:String(params.slug)},publishedAt:{less_than_equal:now}},'-publishedAt'))[0] as T ?? fallback;
   if(query==='search')return [...await find('events',{},'startDate'),...await find('stories',{publishedAt:{less_than_equal:now}},'-publishedAt')] as T;
   return fallback;
 } catch (error) {console.error('[AHOC CMS] read failed',error instanceof Error?error.message:'unknown');return fallback;}
}
