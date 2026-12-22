import {NextRequest} from 'next/server';
import {getPayload,type Where} from 'payload';
import config from '@payload-config';
import {siteKind} from '@/cms/site-host-config';
import {publicSiteIsLive} from '@/cms/public-site';
import {storedMedia} from '@/cms/media-storage';

export const dynamic='force-dynamic';
export const runtime='nodejs';
const missing=()=>new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
const idOf=(v:unknown)=>typeof v==='number'||typeof v==='string'?String(v):v&&typeof v==='object'&&'id' in v?String(v.id):null;

export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){
  if(siteKind(req.headers.get('host'))!=='public'||!await publicSiteIsLive())return missing();
  const {id}=await params;
  if(!/^[1-9][0-9]{0,9}$/.test(id)||!Number.isSafeInteger(Number(id)))return missing();
  try{
    const p=await getPayload({config});
    const n=Number(id);
    const hit=await p.find({collection:'media',where:{id:{equals:n}},trash:false,limit:1,depth:0,overrideAccess:true});
    const image=hit.docs[0];
    if(!image?.filename)return missing();
    // Resolve the actual *published* record, not its latest draft version.
    // Future-dated stories are intentionally excluded; upcoming events are public.
    const settings=await p.findGlobal({slug:'website-settings',draft:false,depth:0,overrideAccess:true});
    let referenced=settings._status==='published'&&[settings.homepageHero,settings.statementImage,settings.websiteLogo].some(x=>idOf(x)===id);
    if(!referenced){
      const refs=[['events','heroImage'],['stories','coverImage'],['spaces','image'],['artists','portrait'],['pages','heroImage']] as const;
      const matches=await Promise.all(refs.map(async ([collection,key])=>{
        const clauses:Where[]=[{_status:{equals:'published'}},{[key]:{equals:n}}];
        if(collection==='stories')clauses.push({publishedAt:{less_than_equal:new Date().toISOString()}});
        const r=await p.find({collection,where:{and:clauses},draft:false,trash:false,limit:1,depth:0,overrideAccess:true});
        return r.docs.length>0;
      }));
      referenced=matches.some(Boolean);
    }
    if(!referenced)return missing();
    const bytes=await storedMedia(image.filename);
    if(!bytes)return missing();
    return new Response(bytes.data,{headers:{'Content-Type':bytes.mime,'Content-Length':String(bytes.data.byteLength),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }catch{return missing();}
}
