import { NextRequest, NextResponse } from 'next/server';
import { getPayload } from 'payload';
import config from '@payload-config';
import { cmsUser } from '@/cms/content';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { balance, reserve, attachSession, job, settle, markUncertain, claimDraft, finishDraft, recentJob, CONTENT_RESERVE, CODE_RESERVE } from '@/agent/ledger';
import { enabled, editorial, prepareCodeFiles, startCode, inspectCode, cleanupCode, contentShape, ProviderError } from '@/agent/provider';
export const dynamic='force-dynamic';
export const runtime='nodejs';

const noCache={'Cache-Control':'private, no-store'};
function json(body:unknown,status=200){return NextResponse.json(body,{status,headers:noCache});}
const idSchema=z.string().uuid();
const inputSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('chat'),mode:z.enum(['content','code']),prompt:z.string().trim().min(1).max(4000),history:z.string().max(6000).optional()}),
 z.object({action:z.literal('poll'),id:idSchema}),
 z.object({action:z.literal('apply'),id:idSchema}),
]);
async function auth(){const u=await cmsUser();return u&&['owner','publisher','editor'].includes(u.role)?u:null;}
function sameOrigin(req:NextRequest){
 const origin=req.headers.get('origin');
 if(!origin)return false;
 try {const x=new URL(origin);const host=req.headers.get('host')??new URL(req.url).host;
   return x.host===host&&(x.protocol==='https:'||x.host.startsWith('127.0.0.1:')||x.host.startsWith('localhost:'))&&req.headers.get('sec-fetch-site')!=='cross-site';
 }catch{return false;}
}
function lexical(text:string|undefined|null){
 if(!text)return undefined;
 return {root:{type:'root',direction:null,format:'' as const,indent:0,version:1,children:text.split(/\n+/).map(line=>({
 type:'paragraph',direction:null,format:'',indent:0,version:1,children:[{type:'text',format:0,detail:0,mode:'normal',style:'',text:line,version:1}]
 }))}};
}
export async function GET(){
 const u=await auth();if(!u)return json({error:'Sign in first.'},401);
 return json({enabled:enabled(),balanceCents:await balance(String(u.id)),contentReserve:CONTENT_RESERVE,codeReserve:CODE_RESERVE,recent:await recentJob(String(u.id))});
}
export async function POST(req:NextRequest){
 const u=await auth();if(!u)return json({error:'Sign in first.'},401);
 if(!sameOrigin(req))return json({error:'Invalid request origin.'},403);
 const user=String(u.id);
 const size=Number(req.headers.get('content-length')??0);
 if(size>25000)return json({error:'Request is too large.'},413);
 let data;
 try{const raw=await req.text();if(raw.length>25000)return json({error:'Request is too large.'},413);data=inputSchema.parse(JSON.parse(raw));}catch{return json({error:'Invalid request.'},400);}
 try{
   if(data.action==='apply'){
     const old=await job(user,data.id);if(!old||old.mode!=='content')return json({error:'Draft proposal not found.'},404);
     if(old.state==='applied')return json({draftUrl:old.result?.draftUrl,balanceCents:await balance(user)});
     const proposal=await claimDraft(user,data.id);
     if(!proposal)return json({error:'This proposal cannot be applied again.'},409);
     try {
       const d=contentShape.parse(proposal).draft;
       if(!d)throw new Error('No proposal');
       const p=await getPayload({config});
       let doc;
       if(d.collection==='events'){
         if(!d.category||!d.startDate||!d.endDate||Date.parse(d.endDate)<=Date.parse(d.startDate))throw new Error('Event dates or category missing.');
         doc=await p.create({collection:'events',user:u,overrideAccess:false,draft:true,locale:d.locale,data:{title:d.title,slug:d.slug,category:d.category,startDate:d.startDate,endDate:d.endDate,venue:d.venue??undefined,summary:d.summary??undefined,body:lexical(d.body),_status:'draft'}});
       }else{
         if(!d.publishedAt)throw new Error('Publication date missing.');
         doc=await p.create({collection:'stories',user:u,overrideAccess:false,draft:true,locale:d.locale,data:{title:d.title,slug:d.slug,publishedAt:d.publishedAt,excerpt:d.summary??undefined,body:lexical(d.body),_status:'draft'}});
       }
       const url='/cms/collections/'+d.collection+'/'+doc.id;
       await finishDraft(user,data.id,url);
       return json({draftUrl:url,balanceCents:await balance(user)});
     }catch{await finishDraft(user,data.id,null);return json({error:'Draft could not be saved. Check required fields or use the CMS directly.'},422);}
   }
   if(!enabled()) return json({error:'Agent requests are paused; regular CMS editing still works.',balanceCents:await balance(user)},503);
   if(data.action==='poll'){
     const record=await job(user,data.id);
     if(!record)return json({error:'Agent task not found.'},404);
     if(['complete','failed','applied'].includes(record.state))return json({id:data.id,state:record.state,result:record.result,balanceCents:await balance(user),chargedCents:record.charged_cents});
     if(record.state==='uncertain')return json({id:data.id,state:'uncertain',error:'The provider result is uncertain. The credit hold must be reconciled before sending another request.',balanceCents:await balance(user)});
     if(record.state!=='running'||!record.provider_session)return json({id:data.id,state:record.state,balanceCents:await balance(user)});
     const out=await inspectCode(String(record.provider_session));
     if(!out.done)return json({id:data.id,state:'running',status:out.status,balanceCents:await balance(user)});
     // Session charges are best-effort and lag, so retain a conservative reservation
     // even when the recorded usage is below the held amount. No auto-refund.
     const charge=typeof out.consumed==='number'?Math.max(CODE_RESERVE,out.consumed+1):null;
     const result={reply:out.reply,patch:out.patch,usage:out.usage,recordedProviderCents:out.consumed,chargeNote:'Coding task allowance reserved conservatively; provider accounting is best effort.'};
     await settle(user,data.id,out.status,charge,result);
     await cleanupCode(String(record.provider_session));
     return json({id:data.id,state:out.status,result,balanceCents:await balance(user),chargedCents:charge??CODE_RESERVE});
   }
   const id=randomUUID();
   // Check selected source files before taking a paid reservation.
   const files=data.mode==='code'?await prepareCodeFiles():null;
   const hold=data.mode==='content'?CONTENT_RESERVE:CODE_RESERVE;
   if(!await reserve(user,id,data.mode,hold))return json({error:'Not enough agent credit. Ask an owner to assign additional allowance.',balanceCents:await balance(user)},402);
   try{
     if(data.mode==='content'){
       const r=await editorial(data.prompt,data.history??'');
       const result={...r.result,usage:r.usage};
       await settle(user,id,'complete',r.charge,result);
       return json({id,state:'complete',result,balanceCents:await balance(user),chargedCents:r.charge??hold});
     }
     const sid=await startCode(data.prompt,id,files!);
     await attachSession(user,id,sid);
     return json({id,state:'running',balanceCents:await balance(user)});
   }catch(err){
     const definite=err instanceof ProviderError&&err.definite;
     if(definite)await settle(user,id,'failed',0,{reply:'The request was rejected before work started. No credit was charged.'});
     else await markUncertain(user,id);
     const msg=err instanceof ProviderError&&err.status===429?'The API account has a quota, rate or spending limit.':err instanceof ProviderError&&err.status===401?'The API provider rejected the configured key.':'The agent provider could not complete this request.';
     return json({id,state:definite?'failed':'uncertain',error:msg+(definite?'':' The allowance is held pending reconciliation.'),balanceCents:await balance(user)},502);
   }
 }catch(err){if(err instanceof Error&&err.message.includes('previous agent request'))return json({error:err.message,balanceCents:await balance(user)},409);
   return json({error:'Agent request could not be completed. Regular CMS editing remains available.'},500);}
}
