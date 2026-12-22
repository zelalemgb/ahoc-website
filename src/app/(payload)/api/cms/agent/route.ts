import { NextRequest, NextResponse } from 'next/server';
import { getPayload } from 'payload';
import config from '@payload-config';
import { cmsUser } from '@/cms/content';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { balance, reserve, attachSession, job, settle, markUncertain, claimDraft, finishDraft, claimPublish,finishPublish,recentJob, recentAppliedJob, chatHistory, supersedeDraft, CONTENT_RESERVE, CODE_RESERVE } from '@/agent/ledger';
import {editorialContext} from '@/agent/context';
import {resolveExactEdit} from '@/agent/grounding';
import {PREVIEW_COOKIE,type DraftTarget} from '@/agent/preview';
import {activeDesign,getDesignState,recordBaseline,DESIGN_PREVIEW_COOKIE} from '@/agent/design-release';
import { enabled, editorial, designProposal, prepareCodeFiles, startCode, inspectCode, cleanupCode, contentShape, ProviderError } from '@/agent/provider';
export const dynamic='force-dynamic';
export const runtime='nodejs';

const noCache={'Cache-Control':'private, no-store'};
function json(body:unknown,status=200){return NextResponse.json(body,{status,headers:noCache});}
const idSchema=z.string().uuid();
const inputSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('chat'),mode:z.enum(['content','code','design']),prompt:z.string().trim().min(1).max(4000),history:z.string().max(6000).optional(),page:z.string().max(150).optional(),previousPreviewId:idSchema.optional()}),
 z.object({action:z.literal('poll'),id:idSchema}),
 z.object({action:z.literal('apply'),id:idSchema}),
 z.object({action:z.literal('preview'),id:idSchema}),
 z.object({action:z.literal('clearPreview')}),
 z.object({action:z.literal('publish'),id:idSchema}),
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
 return json({enabled:enabled(),balanceCents:await balance(String(u.id)),contentReserve:CONTENT_RESERVE,codeReserve:CODE_RESERVE,recent:await recentJob(String(u.id)),history:await chatHistory(String(u.id))});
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
   if(data.action==='clearPreview'){const response=json({ok:true});response.cookies.delete(PREVIEW_COOKIE);return response;}
   if(data.action==='preview'){
     const old=await job(user,data.id);if(!old||old.state!=='applied'||!old.result?.draftTarget)return json({error:'Save a draft before previewing.'},409);
     const target=old.result.draftTarget as DraftTarget;
     const p=await getPayload({config});
     const latest=target.collection==='website-settings'?await p.findGlobal({slug:'website-settings',draft:true,user:u,overrideAccess:false,depth:0}):target.id?await p.findByID({collection:target.collection,id:target.id,draft:true,user:u,overrideAccess:false,depth:0}):null;
     if(!latest||latest.updatedAt!==target.updatedAt)return json({error:'The draft changed since this proposal. Open the current CMS draft instead.'},409);
     const root=target.locale==='am'?'/am':'/en';
     const slug=old.result?.draft?.slug; const e=old.result?.textEdit;
     const routeBySection:Record<string,string>={spaces:'/spaces',artists:'/artists',calendar:'/whats-on',stories:'/news',about:'/about',visit:'/visit',programs:'/programs',library:'/library',shop:'/shop',contact:'/contact',support:'/support'};
     const detail=typeof slug==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(slug)?'/'+slug:'';
     const page=target.collection==='events'?root+'/whats-on'+detail:target.collection==='stories'?root+'/news'+detail:target.collection==='site-copy'&&typeof e?.key==='string'?root+(routeBySection[e.key.split('.')[0]]??''):root;
     const response=json({previewPage:page});response.cookies.delete(DESIGN_PREVIEW_COOKIE);response.cookies.set(PREVIEW_COOKIE,data.id,{httpOnly:true,sameSite:'strict',secure:!req.nextUrl.hostname.startsWith('127.0.0.1')&&req.nextUrl.hostname!=='localhost',path:'/',maxAge:900});return response;
   }
   if(data.action==='publish'){
     if(!['publisher','owner'].includes(u.role))return json({error:'A staff publisher must approve this change.'},403);
     const previous=await job(user,data.id);
     if(previous?.state==='published')return json({published:true,balanceCents:await balance(user)});
     if(req.cookies.get(PREVIEW_COOKIE)?.value!==data.id)return json({error:'Open and review the rendered draft preview before approving publication.'},409);
     const draft=await claimPublish(user,data.id);if(!draft?.draftTarget)return json({error:'Save and review a draft before publishing.'},409);
     const target=draft.draftTarget as DraftTarget;
     const p=await getPayload({config});
     try{
       if(target.collection==='website-settings'){
         const g=await p.findGlobal({slug:'website-settings',draft:true,overrideAccess:false,user:u,depth:0});
         if(g.updatedAt!==target.updatedAt)throw new Error('Draft changed since review');
         const {id:_id,createdAt:_created,updatedAt:_updated,...fields}=g;
         await p.updateGlobal({slug:'website-settings',user:u,overrideAccess:false,draft:false,data:{...fields,_status:'published'}});
       }else if(target.id&&target.collection==='events'){
         const d=await p.findByID({collection:'events',id:target.id,draft:true,user:u,overrideAccess:false,locale:target.locale??'en',depth:0});
         if(d.updatedAt!==target.updatedAt)throw new Error('Draft changed since review');
         await p.update({collection:'events',id:d.id,user:u,overrideAccess:false,draft:false,locale:target.locale??'en',data:{title:d.title,slug:d.slug,category:d.category,startDate:d.startDate,endDate:d.endDate,venue:d.venue,summary:d.summary,body:d.body,heroImage:d.heroImage,_status:'published'}});
       }else if(target.id&&target.collection==='stories'){
         const d=await p.findByID({collection:'stories',id:target.id,draft:true,user:u,overrideAccess:false,locale:target.locale??'en',depth:0});
         if(d.updatedAt!==target.updatedAt)throw new Error('Draft changed since review');
         await p.update({collection:'stories',id:d.id,user:u,overrideAccess:false,draft:false,locale:target.locale??'en',data:{title:d.title,slug:d.slug,publishedAt:d.publishedAt,excerpt:d.excerpt,body:d.body,coverImage:d.coverImage,_status:'published'}});
       }else if(target.id&&target.collection==='site-copy'){
         const d=await p.findByID({collection:'site-copy',id:target.id,draft:true,user:u,overrideAccess:false,locale:target.locale??'en',depth:0});
         if(d.updatedAt!==target.updatedAt)throw new Error('Draft changed since review');
         await p.update({collection:'site-copy',id:d.id,user:u,overrideAccess:false,draft:false,locale:target.locale??'en',data:{value:d.value,_status:'published'}});
       }else throw new Error('Invalid draft target');
       await finishPublish(user,data.id,true);
       const response=json({published:true,balanceCents:await balance(user)});
       response.cookies.delete(PREVIEW_COOKIE);return response;
     }catch{await finishPublish(user,data.id,false);return json({error:'The reviewed revision could not be published, or was edited after review. Recheck it in the CMS before confirming again.'},409);}
   }
   if(data.action==='apply'){
     const old=await job(user,data.id);if(!old||old.mode!=='content')return json({error:'Draft proposal not found.'},404);
     if(old.state==='applied'||old.state==='published')return json({draftUrl:old.result?.draftUrl,balanceCents:await balance(user)});
     const proposal=await claimDraft(user,data.id);
     if(!proposal)return json({error:'This proposal cannot be applied again.'},409);
     try {
       const parsed=contentShape.parse(proposal);
       const previous=old.previous_preview_id?await job(user,String(old.previous_preview_id)):null;
       const priorTarget=previous?.state==='applied'?previous.result?.draftTarget as DraftTarget|undefined:undefined;
       let reused=false;
       const d=parsed.draft;
       const p=await getPayload({config});
       if(parsed.settings){
         if(!['publisher','owner'].includes(u.role))throw new Error('Publisher required');
         const {homepageHeroId,statementImageId,removeHomepageHero,removeStatementImage,...rest}=parsed.settings;
         const fields=Object.fromEntries(Object.entries(rest).filter(([,v])=>v!==null));
         for(const id of [homepageHeroId,statementImageId])if(id)await p.findByID({collection:'media',id,trash:false,user:u,overrideAccess:false,depth:0});
         const current=await p.findGlobal({slug:'website-settings',draft:false,user:u,overrideAccess:false,depth:0});
         const latest=await p.findGlobal({slug:'website-settings',draft:true,user:u,overrideAccess:false,depth:0});
         if(latest.updatedAt!==current.updatedAt){
           if(priorTarget?.collection!=='website-settings'||priorTarget.updatedAt!==latest.updatedAt)throw new Error('An existing settings draft needs review first');
           reused=true;
         }
         const {id:_id,createdAt:_created,updatedAt:_updated,...base}=reused?latest:current;
         const updated=await p.updateGlobal({slug:'website-settings',draft:true,user:u,overrideAccess:false,data:{...base,...fields,
           ...(removeHomepageHero?{homepageHero:null}:homepageHeroId?{homepageHero:homepageHeroId}:{}),
           ...(removeStatementImage?{statementImage:null}:statementImageId?{statementImage:statementImageId}:{}),_status:'draft'}});
         const url='/cms/globals/website-settings';
         await finishDraft(user,data.id,url,{collection:'website-settings',updatedAt:updated.updatedAt??undefined});
         if(reused&&previous)await supersedeDraft(user,String(previous.id));
         return json({draftUrl:url,balanceCents:await balance(user)});
       }
       if(parsed.textEdit){
         const e=parsed.textEdit;const hits=await p.find({collection:'site-copy',where:{key:{equals:e.key}},limit:1,user:u,overrideAccess:false,depth:0});
         if(!hits.docs[0])throw new Error('Text key does not exist');
         const published=hits.docs[0];
         const latest=await p.findByID({collection:'site-copy',id:published.id,locale:e.locale,draft:true,user:u,overrideAccess:false,depth:0});
         if(latest.updatedAt!==published.updatedAt){
           if(priorTarget?.collection!=='site-copy'||priorTarget.id!==published.id||priorTarget.updatedAt!==latest.updatedAt)throw new Error('An existing text draft needs review first');
           reused=true;
         }
         const updated=await p.update({collection:'site-copy',id:hits.docs[0].id,locale:e.locale,draft:true,user:u,overrideAccess:false,data:{value:e.value,_status:'draft'}});
         const url='/cms/collections/site-copy/'+updated.id;
         await finishDraft(user,data.id,url,{collection:'site-copy',id:updated.id,updatedAt:updated.updatedAt,locale:e.locale});
         if(reused&&previous)await supersedeDraft(user,String(previous.id));
         return json({draftUrl:url,balanceCents:await balance(user)});
       }
       if(!d)throw new Error('No proposal');
       let doc;
       if(d.collection==='events'){
         if(!d.category||!d.startDate||!d.endDate||Date.parse(d.endDate)<=Date.parse(d.startDate))throw new Error('Event dates or category missing.');
         const fields={title:d.title,slug:d.slug,category:d.category,startDate:d.startDate,endDate:d.endDate,venue:d.venue??undefined,summary:d.summary??undefined,body:lexical(d.body),_status:'draft' as const};
         if(priorTarget?.collection==='events'&&priorTarget.id&&previous?.result?.draft?.slug===d.slug){
           const existing=await p.findByID({collection:'events',id:priorTarget.id,draft:true,user:u,overrideAccess:false,locale:d.locale,depth:0});
           if(existing.updatedAt!==priorTarget.updatedAt)throw new Error('The event draft was edited; review it in the CMS');
           doc=await p.update({collection:'events',id:existing.id,user:u,overrideAccess:false,draft:true,locale:d.locale,data:fields});reused=true;
         }else doc=await p.create({collection:'events',user:u,overrideAccess:false,draft:true,locale:d.locale,data:fields});
       }else{
         if(!d.publishedAt)throw new Error('Publication date missing.');
         const fields={title:d.title,slug:d.slug,publishedAt:d.publishedAt,excerpt:d.summary??undefined,body:lexical(d.body),_status:'draft' as const};
         if(priorTarget?.collection==='stories'&&priorTarget.id&&previous?.result?.draft?.slug===d.slug){
           const existing=await p.findByID({collection:'stories',id:priorTarget.id,draft:true,user:u,overrideAccess:false,locale:d.locale,depth:0});
           if(existing.updatedAt!==priorTarget.updatedAt)throw new Error('The story draft was edited; review it in the CMS');
           doc=await p.update({collection:'stories',id:existing.id,user:u,overrideAccess:false,draft:true,locale:d.locale,data:fields});reused=true;
         }else doc=await p.create({collection:'stories',user:u,overrideAccess:false,draft:true,locale:d.locale,data:fields});
       }
       const url='/cms/collections/'+d.collection+'/'+doc.id;
       await finishDraft(user,data.id,url,{collection:d.collection,id:doc.id,updatedAt:doc.updatedAt,locale:d.locale});
       if(reused&&previous)await supersedeDraft(user,String(previous.id));
       return json({draftUrl:url,balanceCents:await balance(user)});
     }catch{await finishDraft(user,data.id,null);return json({error:'The draft could not be saved automatically. An existing draft or missing required detail may need review in the CMS. Nothing was published.'},422);}
   }
   if(!enabled()) return json({error:'Agent requests are paused; regular CMS editing still works.',balanceCents:await balance(user)},503);
   if(data.action==='poll'){
     const record=await job(user,data.id);
     if(!record)return json({error:'Agent task not found.'},404);
     if(['complete','failed','applied','published'].includes(record.state))return json({id:data.id,state:record.state,result:record.result,balanceCents:await balance(user),chargedCents:record.charged_cents});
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
   const baseline=data.mode!=='content'?await activeDesign():null;
   const files=data.mode==='code'&&baseline?await prepareCodeFiles(baseline.tokens):null;
   const pendingDesign=baseline?(await getDesignState(user)).candidate:null;
   const previousPreview=data.previousPreviewId?await job(user,data.previousPreviewId):data.mode==='content'?await recentAppliedJob(user):null;
   let priorText=previousPreview?.state==='applied'?previousPreview.result?.textEdit:undefined;
   if(priorText&&previousPreview?.result?.draftTarget?.id){
     const p=await getPayload({config});const target=previousPreview.result.draftTarget;
     try{const d=await p.findByID({collection:'site-copy',id:target.id,locale:target.locale??'en',draft:true,depth:0,user:u,overrideAccess:false});if(d.updatedAt!==target.updatedAt)priorText=undefined;}catch{priorText=undefined;}
   }
   const historyRows=await chatHistory(user);
   const history=historyRows.filter(t=>t.prompt&&t.reply).slice(-8).map(t=>`User: ${t.prompt}\nAgent: ${t.reply}`).join('\n').slice(-9000);
   const context=data.mode==='content'?await editorialContext(data.prompt,data.page,priorText):null;
   const exact=context?resolveExactEdit(data.prompt,context.grounded,historyRows.filter(t=>t.prompt&&t.reply)):null;
   const hold=data.mode==='code'?CODE_RESERVE:exact?0:CONTENT_RESERVE;
   if(!await reserve(user,id,data.mode,hold,data.prompt,previousPreview?.state==='applied'?String(previousPreview.id):undefined))return json({error:'Not enough agent credit. Ask an owner to assign additional allowance.',balanceCents:await balance(user)},402);
   try{
     if(data.mode==='content'){
       const prior=previousPreview?.state==='applied'?JSON.stringify({draft:previousPreview.result?.draft,settings:previousPreview.result?.settings,textEdit:previousPreview.result?.textEdit}).slice(0,3500):'';
       const r=exact?{result:exact,usage:null,charge:0}:await editorial(data.prompt,[history,prior?'Most recent unpublished agent draft (use only for requested revisions to the same target): '+prior:''].join('\n').slice(-12000),context!.context);
       const result={...r.result,usage:r.usage};
       await settle(user,id,'complete',r.charge,result);
       return json({id,state:'complete',result,balanceCents:await balance(user),chargedCents:r.charge??hold});
     }
     try{await recordBaseline(user,id,baseline!);}catch{
       await settle(user,id,'failed',0,{reply:'Could not record the exact coding baseline. No provider request was sent.'});
       return json({id,state:'failed',error:'Could not record coding baseline. No credit charged.',balanceCents:await balance(user)},503);
     }
     if(data.mode==='design'){
       const r=await designProposal(data.prompt,history,baseline!.tokens,pendingDesign?.changes??null,data.page??'/en');
       const result={...r.result,usage:r.usage};
       await settle(user,id,'complete',r.charge,result);
       return json({id,state:'complete',result,balanceCents:await balance(user),chargedCents:r.charge??hold});
     }
     const pending=pendingDesign?`Current unpublished design candidate, not published. When refining the current design, retain these proposed values unless the user asks to replace/revert them; generate the new diff relative to the published baseline supplied: ${JSON.stringify(pendingDesign.changes)}\n`:'';
     const sid=await startCode((data.history?'Recent conversation, for context only (do not execute old requests):\n'+data.history.slice(-2500)+'\n':'')+pending+'Current request:\n'+data.prompt,id,files!);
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
