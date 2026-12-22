import { NextRequest, NextResponse } from 'next/server';
import { cmsUser } from '@/cms/content';
import { requestSiteKind } from '@/cms/site-host';
import { z } from 'zod';
import { PREVIEW_COOKIE } from '@/agent/preview';
import { beginDesignPreview, DESIGN_PREVIEW_COOKIE, DesignReleaseError, getDesignState, prepareDesignCandidate, prepareRollback, publishDesign } from '@/agent/design-release';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const noCache={'Cache-Control':'private, no-store'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:noCache});
const uuid=z.string().uuid(), digest=z.string().regex(/^[a-f0-9]{64}$/);
const fourViews=['en-desktop','en-mobile','am-desktop','am-mobile'] as const;
const schema=z.discriminatedUnion('action',[
 z.object({action:z.literal('prepare'),jobId:uuid}),
 z.object({action:z.literal('prepare-preview'),jobId:uuid}),
 z.object({action:z.literal('rollback'),revisionId:z.union([uuid,z.literal('initial-v1')])}),
 z.object({action:z.literal('preview'),id:uuid,digest}),
 z.object({action:z.literal('publish'),id:uuid,digest,reviewed:z.array(z.enum(fourViews)).length(4).refine(v=>new Set(v).size===4)}),
 z.object({action:z.literal('clear')})
]);
async function publisher(){
 if(await requestSiteKind()!=='staff')return null;
 const u=await cmsUser();
 return u&&['owner','publisher'].includes(u.role)?u:null;
}
function validOrigin(req:NextRequest){
 const origin=req.headers.get('origin');if(!origin)return false;
 try{const u=new URL(origin);const host=req.headers.get('host')??'';
 return u.host===host&&(u.protocol==='https:'||u.hostname==='127.0.0.1'||u.hostname==='localhost')&&req.headers.get('sec-fetch-site')!=='cross-site';}
 catch{return false;}
}
export async function GET(){
 const u=await publisher();if(!u)return reply({error:'A staff publisher must sign in.'},403);
 try{return reply(await getDesignState(String(u.id)));}catch{return reply({error:'Design release is temporarily unavailable.'},503);}
}
export async function POST(req:NextRequest){
 const u=await publisher();if(!u)return reply({error:'A staff publisher must sign in.'},403);
 if(!validOrigin(req))return reply({error:'Invalid request origin.'},403);
 let data;
 try{const raw=await req.text();if(raw.length>4096)return reply({error:'Request too large.'},413);data=schema.parse(JSON.parse(raw));}
 catch{return reply({error:'Invalid design release request.'},400);}
 const owner=String(u.id);
 try{
   switch(data.action){
    case 'prepare':return reply({candidate:await prepareDesignCandidate(owner,data.jobId)});
    case 'prepare-preview':{
      const candidate=await prepareDesignCandidate(owner,data.jobId);
      if(candidate.state!=='pending')return reply({candidate,previewReady:false});
      const nonce=await beginDesignPreview(owner,candidate.id,candidate.digest);
      const response=reply({candidate,previewReady:true});
      response.cookies.delete(PREVIEW_COOKIE);
      response.cookies.set(DESIGN_PREVIEW_COOKIE,nonce,{httpOnly:true,sameSite:'strict',secure:!['localhost','127.0.0.1'].includes(req.nextUrl.hostname),path:'/',maxAge:900});
      return response;
    }
    case 'rollback':return reply({candidate:await prepareRollback(owner,data.revisionId)});
    case 'preview':{
      const nonce=await beginDesignPreview(owner,data.id,data.digest);
      const response=reply({ok:true});
      response.cookies.delete(PREVIEW_COOKIE);
      response.cookies.set(DESIGN_PREVIEW_COOKIE,nonce,{httpOnly:true,sameSite:'strict',secure:!['localhost','127.0.0.1'].includes(req.nextUrl.hostname),path:'/',maxAge:900});
      return response;
    }
    case 'clear':{
      const response=reply({ok:true});response.cookies.delete(DESIGN_PREVIEW_COOKIE);return response;
    }
    case 'publish':{
      const nonce=req.cookies.get(DESIGN_PREVIEW_COOKIE)?.value;if(!nonce)return reply({error:'Open the reviewed candidate preview first.'},409);
      const candidate=await publishDesign(owner,data.id,data.digest,nonce);
      const response=reply({candidate});response.cookies.delete(DESIGN_PREVIEW_COOKIE);return response;
    }
   }
 }catch(e){return reply({error:e instanceof DesignReleaseError?e.message:'Design release could not be completed. No unverified change was published.'},e instanceof DesignReleaseError?409:500);}
}
