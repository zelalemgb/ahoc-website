import {NextRequest,NextResponse} from 'next/server';
import {getPayload} from 'payload';
import config from '@payload-config';
import {cmsUser} from '@/cms/content';
import {siteKind} from '@/cms/site-host-config';
import {publicSiteIsLive,releaseConfiguration,changePublicLaunch} from '@/cms/public-site';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
async function publisher(){
  const user=await cmsUser();
  return user&&['owner','publisher'].includes(user.role)?user:null;
}
function originAllowed(req:NextRequest){
  try{
    const origin=new URL(req.headers.get('origin')??'');
    const host=req.headers.get('host');
    return origin.host===host&&(origin.protocol==='https:'||((origin.hostname==='localhost'||origin.hostname==='127.0.0.1')&&origin.protocol==='http:'))&&req.headers.get('sec-fetch-site')!=='cross-site';
  }catch{return false;}
}
export async function GET(req:NextRequest){
  if(siteKind(req.headers.get('host'))!=='staff')return json({error:'Not found'},404);
  const actor=await publisher();if(!actor)return json({error:'A staff publisher must sign in.'},403);
  return json({...releaseConfiguration(),live:await publicSiteIsLive()});
}
export async function POST(req:NextRequest){
  if(siteKind(req.headers.get('host'))!=='staff')return json({error:'Not found'},404);
  const actor=await publisher();if(!actor)return json({error:'A staff publisher must sign in.'},403);
  if(!originAllowed(req))return json({error:'Invalid request origin.'},403);
  if(Number(req.headers.get('content-length')??0)>1024)return json({error:'Invalid request.'},400);
  let body:unknown;
  try{const raw=await req.text();if(raw.length>1024)return json({error:'Invalid request.'},400);body=JSON.parse(raw);}catch{return json({error:'Invalid request.'},400);}
  if(!body||typeof body!=='object'||!('live' in body)||typeof body.live!=='boolean'||!('confirmation' in body)||body.confirmation!==(body.live?'PUBLISH PUBLIC WEBSITE':'RETURN TO HOLDING PAGE'))return json({error:'Confirm the exact public release action first.'},400);
  const status=releaseConfiguration();
  if(!status.ready)return json({error:'Public release is not ready. The operator must complete the backup/restore and domain preflight first.'},409);
  try{
    if(body.live){
      const p=await getPayload({config});
      const settings=await p.findGlobal({slug:'website-settings',draft:false,depth:0,overrideAccess:true});
      if(!settings.contentInitialized||settings._status!=='published')return json({error:'The published site has not been initialized.'},409);
    }
    await changePublicLaunch(body.live,String(actor.id));
    return json({...status,live:body.live});
  }catch{return json({error:'The public release could not be confirmed. Reload status before retrying.'},500);}
}
