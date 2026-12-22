'use client';

import { useCallback,useEffect,useRef,useState } from 'react';
import {flushSync} from 'react-dom';
import { DesignReleasePanel } from './DesignReleasePanel';
import { PublicLaunchControl } from './PublicLaunchControl';
import { SectionEditor } from './SectionEditor';
import {matchesRenderedReview,normalizeReviewPath} from '@/agent/review-target';
import './workspace.css';

type Draft={collection:'events'|'stories';title:string;slug:string;category:string|null;startDate:string|null;endDate:string|null;publishedAt:string|null;venue:string|null;summary:string|null;body:string|null;locale:string};
type Result={reply?:string;draft?:Draft|null;settings?:Record<string,unknown>|null;textEdit?:{key:string;locale:string;value:string}|null;patch?:string|null;designValues?:Record<string,number>|null;designDecision?:string;draftUrl?:string;chargeNote?:string};
type Mode='content'|'code'|'design';
type Job={id:string;state:string;mode?:Mode;prompt?:string|null;result?:Result;error?:string;chargedCents?:number;created_at?:string};
type Turn={id:string;prompt?:string|null;mode?:Mode;state:string;reply?:string|null;draft_url?:string|null;created_at?:string;charged_cents?:number};
const api='/api/cms/agent';
const proposals=(r?:Result)=>Boolean(r?.draft||r?.settings||r?.textEdit);
const pages=[{path:'',label:'Home'},{path:'/whats-on',label:'Events'},{path:'/news',label:'Stories'},{path:'/artists',label:'Artists'},{path:'/spaces',label:'Spaces'},{path:'/about',label:'About'},{path:'/visit',label:'Visit'},{path:'/search',label:'Search'}];
const languageOf=(value:string)=>value.startsWith('/am')?'Amharic':'English';
const pathWithoutLocale=(value:string)=>value.replace(/^\/(en|am)(?=\/|$)/,'');
const nameOfPage=(value:string)=>pages.find(p=>p.path===pathWithoutLocale(value))?.label??(pathWithoutLocale(value).split('/').filter(Boolean).join(' / ').replaceAll('-',' ')||'Home');
const pageAndLanguage=(value:string)=>nameOfPage(value)+' · '+languageOf(value);
type NavigationTransition={from:string|null;destination:string|null;document:Document|null};
const suggestions=[{label:'Change the homepage',prompt:'Help me redesign the homepage. Suggest a clear improvement using the existing images and sections.'},{label:'Create an event',prompt:'Help me create an upcoming exhibition event. Ask me for any missing details.'},{label:'Adjust the design',prompt:'Reduce the homepage hero card padding on mobile to 24px, keep desktop unchanged.'}];
async function call(payload:Record<string,unknown>) {
 const response=await fetch(api,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
 return response.json();
}
function route(prompt:string,choice:'auto'|Mode,activeMode?:Mode):Mode{
 if(choice!=='auto')return choice;
 if(/\b(two[- ]column|palette|colou?r|typography|font|spacing|padding|gap|css|pixel|px|animation|styling)\b/i.test(prompt))return 'design';
 if(/^(?:please\s+)?(?:change|replace|update|set|edit|rename)\b[^\n]{0,100}\b(?:text|headline|title|description|wording|copy|label|subtitle)\b[^\n]{0,30}\b(?:to|with)\s+/i.test(prompt))return 'content';
 if(/\b(padding|typography|font|spacing|gap|css|code|responsive|pixel|px|color|colour|animation|styling)\b/i.test(prompt))return 'design';
 if(/\b(mobile|desktop|layout|redesign)\b/i.test(prompt)&&!/\b(upload|image|photo|event|story|article|replace text|hide section|show section)\b/i.test(prompt))return 'design';
 if(/^(?:make it|try again|change it|instead|a little|more |less |can you make|now make)/i.test(prompt)&&activeMode)return activeMode;
 return 'content';
}
export function Workspace(){
 const [page,setPage]=useState('/en'),[viewPage,setViewPage]=useState('/en'),[rev,setRev]=useState(0),[viewport,setViewport]=useState<'desktop'|'mobile'>('desktop');
 const [choice,setChoice]=useState<'auto'|Mode>('auto'),[request,setRequest]=useState('');
 const [wallet,setWallet]=useState<{enabled:boolean;balanceCents:number;contentReserve:number;codeReserve:number}|null>(null);
 const [current,setCurrent]=useState<Job|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [turns,setTurns]=useState<Turn[]>([]),[pending,setPending]=useState<{prompt:string;mode:Mode}|null>(null);
 const [previewJob,setPreviewJob]=useState<Job|null>(null);
 const [suspendedDraftId,setSuspendedDraftId]=useState<string|null>(null);
 const [reviewPath,setReviewPath]=useState<string|null>(null);
 const [navigating,setNavigating]=useState(false),[navigationDestination,setNavigationDestination]=useState<string|null>(null);
 const [previewId,setPreviewId]=useState<string|null>(null),[previewLoaded,setPreviewLoaded]=useState(false),[previewStatus,setPreviewStatus]=useState('');
 const [autoCodeId,setAutoCodeId]=useState<string|undefined>(),[candidateActive,setCandidateActive]=useState(false),[mobileTab,setMobileTab]=useState<'chat'|'preview'>('chat');
 const [details,setDetails]=useState(false),[expanded,setExpanded]=useState(true),[toolsOpen,setToolsOpen]=useState(false),[chatWidth,setChatWidth]=useState(400);
 const transcript=useRef<HTMLDivElement>(null),iframe=useRef<HTMLIFrameElement>(null),composer=useRef<HTMLTextAreaElement>(null),frameBox=useRef<HTMLDivElement>(null),contentReturn=useRef<HTMLButtonElement>(null);
 const transitionRef=useRef<NavigationTransition|null>(null),committedPath=useRef<string|null>(null),detachFrameListeners=useRef<(()=>void)|null>(null),syncFrameRef=useRef<()=>void>(()=>{});
 const [frameFit,setFrameFit]=useState({scale:1,height:650});
 const seenAuto=useRef(new Set<string>()),polling=useRef(false),isMounted=useRef(true),latest=useRef<Job|null>(null),previewRef=useRef<string|null>(null),suspendedDraftRef=useRef<string|null>(null);
 const updateBalance=useCallback((d:{balanceCents?:number})=>{if(typeof d.balanceCents==='number')setWallet(w=>w?{...w,balanceCents:d.balanceCents!}:w)},[]);
 const record=useCallback((j:Job)=>{latest.current=j;setCurrent(j);setTurns(old=>{const item:Turn={id:j.id,prompt:j.prompt,mode:j.mode,state:j.state,reply:j.mode==='code'&&j.state==='complete'&&j.result?.patch?'The design proposal is ready for checking. A preview will open only if the requested change is supported.':j.result?.reply??j.error,draft_url:j.result?.draftUrl,created_at:j.created_at,charged_cents:j.chargedCents};const found=old.find(i=>i.id===j.id);return found?old.map(i=>i.id===j.id?{...i,...Object.fromEntries(Object.entries(item).filter(([,v])=>v!==undefined))}:i):[...old,item].slice(-30)})},[]);
 const beginNavigation=useCallback((destination:string|null,force=false,immediate=false)=>{
   const doc=iframe.current?.contentDocument??null;
   const from=committedPath.current??normalizeReviewPath(iframe.current?.contentWindow?.location.pathname);
   if(!force&&destination&&destination===from&&!transitionRef.current)return;
   if(!force&&transitionRef.current&&(!destination||transitionRef.current.destination===destination))return;
   transitionRef.current={from,destination,document:doc};
   const disarm=()=>{setNavigating(true);setNavigationDestination(destination);setPreviewLoaded(false);};
   // Native frame capture handlers run before the router handler. Flush the
   // parent control immediately, rather than waiting for a poll or paint.
   if(immediate)flushSync(disarm);else disarm();
 },[]);
 const reloadFrame=useCallback(()=>{beginNavigation(null,true);setRev(r=>r+1)},[beginNavigation]);
 const navigateToPage=useCallback((path:string)=>{beginNavigation(path,true);setPage(path);setRev(r=>r+1)},[beginNavigation]);
 const openDraft=useCallback(async(j:Job)=>{
   setPreviewStatus('Rendering your draft…');
   const d=await call({action:'preview',id:j.id});
   if(d.error)throw new Error(d.error);
   suspendedDraftRef.current=null;setSuspendedDraftId(null);previewRef.current=j.id;setPreviewId(j.id);setPreviewJob(j);setPreviewLoaded(false);setCandidateActive(false);setReviewPath(d.previewPage||null);navigateToPage(d.previewPage||'/en');setPreviewStatus('Draft ready · not published');setMobileTab('preview');
 },[navigateToPage]);
 const stage=useCallback(async(j:Job,force=false)=>{
   if(!proposals(j.result)||!['complete','applied'].includes(j.state))return;
   if(!force&&seenAuto.current.has(j.id))return;
   seenAuto.current.add(j.id);setBusy(true);setError('');
   try{
     let staged=j;
     if(j.state==='complete'){
       setPreviewStatus('Saving a private CMS draft…');const d=await call({action:'apply',id:j.id});updateBalance(d);if(d.error)throw new Error(d.error);
       staged={...j,state:'applied',result:{...j.result,draftUrl:d.draftUrl}};record(staged);
     }
     await openDraft(staged);
   }catch(e){setError(e instanceof Error?e.message:'Could not show the draft. Nothing was published.');setPreviewStatus('Draft needs attention');}
   finally{setBusy(false)}
 },[openDraft,record,updateBalance]);
 const onComplete=useCallback(async(j:Job)=>{
   record(j);
   if((j.result?.patch||j.result?.designValues)&&j.state==='complete'){
     setPreviewStatus('Checking your design before preview…');setToolsOpen(true);setAutoCodeId(j.id);setMobileTab('preview');return;
   }
   if(j.state==='complete'&&proposals(j.result))await stage(j);
 },[record,stage]);
 // Restore conversation; a prior saved draft can immediately reopen in the private preview.
 useEffect(()=>{
  isMounted.current=true;let active=true;
  fetch(api,{credentials:'same-origin',cache:'no-store'}).then(r=>r.json()).then(async d=>{
   if(!active)return;if(typeof d.balanceCents!=='number')throw Error('Agent status unavailable');setWallet(d);
   if(Array.isArray(d.history))setTurns(d.history);
   if(d.recent){const j:Job={...d.recent,chargedCents:d.recent.charged_cents};record(j);
      if(j.state==='applied'&&proposals(j.result))await stage(j);
      // A new-version request that completed during a reload gets the same automatic workflow.
      else if(j.state==='complete'&&j.prompt)await onComplete(j);
   }
  }).catch(()=>{if(active)setError('Agent availability cannot be checked. CMS editing still works.')});
  return()=>{active=false;isMounted.current=false};
 },[record,stage,onComplete]);
 useEffect(()=>{
   if(!current||!['running','starting'].includes(current.state))return;let active=true;let timer:ReturnType<typeof setTimeout>;
   const id=current.id;
   async function poll(){
    if(polling.current)return;polling.current=true;
    try{const d=await call({action:'poll',id});if(!active)return;updateBalance(d);
      if(d.error&&!d.state){setError(d.error);timer=setTimeout(poll,7000);return;}
      const j:Job={...latest.current,...d,id};
      if(j.state==='complete')await onComplete(j);else{record(j);if(j.error)setError(j.error);if(['running','starting'].includes(j.state))timer=setTimeout(poll,5000);}
    }catch{if(active)timer=setTimeout(poll,7000)}finally{polling.current=false}
   }
   timer=setTimeout(poll,2500);return()=>{active=false;clearTimeout(timer)};
 },[current?.id,current?.state,onComplete,record,updateBalance]);
 useEffect(()=>{transcript.current?.scrollTo({top:transcript.current.scrollHeight,behavior:'smooth'})},[turns,pending,busy,previewStatus]);
 useEffect(()=>{const el=frameBox.current;if(!el)return;const update=()=>{const width=viewport==='mobile'?390:1200;const scale=Math.max(.2,Math.min(1,(el.clientWidth-24)/width));setFrameFit({scale,height:Math.max(650,(el.clientHeight-24)/scale)});};update();const observer=new ResizeObserver(update);observer.observe(el);return()=>observer.disconnect()},[viewport,candidateActive,expanded]);
 useEffect(()=>{if(!expanded)return;const handler=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented&&!(e.target instanceof HTMLTextAreaElement))setExpanded(false)};document.addEventListener('keydown',handler);return()=>document.removeEventListener('keydown',handler)},[expanded]);
 const running=current?.state==='running'||current?.state==='starting';
 const blocked=current?.state==='uncertain';
 async function send(){
   const prompt=request.trim();if(!prompt||busy||running||blocked||transitionRef.current||!wallet?.enabled)return;
   const mode=route(prompt,choice,current?.mode);setBusy(true);setError('');setPending({prompt,mode});setRequest('');setDetails(false);setPreviewStatus(mode!=='content'?'Preparing your design…':'Working on your request…');
   try{
    const history=turns.filter(t=>t.prompt&&t.reply).slice(-4).map(t=>`User: ${t.prompt}\nAgent: ${t.reply}`).join('\n').slice(-6000);
    const d=await call({action:'chat',mode,prompt,history,page:viewPage,previousPreviewId:previewRef.current||undefined});updateBalance(d);
    if(d.id){const j:Job={...d,id:d.id,mode,prompt,created_at:new Date().toISOString()};setPending(null);await onComplete(j);if(d.error)setError(d.error)}
    else{setRequest(prompt);setPending(null);if(d.error)throw new Error(d.error);throw new Error('Request not confirmed. Refresh before retrying.');}
    if(!d.result?.draft&&!d.result?.settings&&!d.result?.textEdit&&!d.result?.patch&&!d.result?.designValues&&d.state==='complete')setPreviewStatus(d.result?.designDecision==='unsupported'?'No new design preview · published website unchanged':previewRef.current?'Existing draft · not published':'No website change requested or proposed.');
   }catch(e){setError(e instanceof Error?e.message:'Request could not be confirmed. Refresh before retrying.');setPending(null);setPreviewStatus('Nothing published');}
   finally{setBusy(false)}
 }
 async function closeDraft(){
   try{const d=await call({action:'clearPreview'});if(d.error)throw Error(d.error);previewRef.current=null;setPreviewId(null);setPreviewJob(null);setReviewPath(null);setPreviewStatus('Current published website');reloadFrame()}catch{setError('Could not close the preview. Refresh to retry.');}
 }
 async function publish(){
   const j=previewJob;if(!j||j.id!==previewId||busy||!previewLoaded||!reviewPath||!frameMatchesDraft())return;
   if(!window.confirm('Publish the reviewed content draft for '+targetLabel+'? This updates the staff website and the public site if it has been launched.'))return;
   setBusy(true);setError('');
   try{if(!frameMatchesDraft())throw Error('Return to the exact draft page and language to publish.');const d=await call({action:'publish',id:j.id,reviewPath});if(d.error)throw Error(d.error);if(latest.current?.id===j.id)record({...j,state:'published'});else setTurns(old=>old.map(t=>t.id===j.id?{...t,state:'published'}:t));previewRef.current=null;setPreviewId(null);setPreviewJob(null);setReviewPath(null);setPreviewStatus('Approved change published');reloadFrame();}
   catch(e){setError(e instanceof Error?e.message:'Publication could not be verified. Check the CMS before trying again.')}
   finally{setBusy(false)}
 }
 const reopenContent=useCallback(async(id:string)=>{
   setBusy(true);setError('');
   try{await openDraft({id,state:'applied',mode:'content'});}
   catch(e){setError(e instanceof Error?e.message:'Could not reopen the saved content draft. Nothing was changed.');setPreviewStatus('Saved content draft needs attention');}
   finally{setBusy(false)}
 },[openDraft]);
 const onCandidate=useCallback((active:boolean)=>{setCandidateActive(active);if(active){
   if(previewRef.current){suspendedDraftRef.current=previewRef.current;setSuspendedDraftId(previewRef.current);}
   transitionRef.current=null;setNavigating(false);setNavigationDestination(null);previewRef.current=null;setPreviewId(null);setPreviewJob(null);setReviewPath(null);setPreviewStatus('Private design preview · published content only');setMobileTab('preview');
 }else{reloadFrame()}},[reloadFrame]);
 const onDesignClosed=useCallback(()=>{if(suspendedDraftRef.current)void reopenContent(suspendedDraftRef.current)},[reopenContent]);
 const onDesignPublished=useCallback(()=>{setPreviewStatus('Approved design published');setPreviewId(null);setPreviewJob(null);setReviewPath(null);previewRef.current=null;reloadFrame()},[reloadFrame]);
 function frameMatchesDraft(){
  try{
   const frame=iframe.current,doc=frame?.contentDocument,rendered=doc?.querySelector('main [data-ahoc-rendered-path]')?.getAttribute('data-ahoc-rendered-path');
   return matchesRenderedReview(frame?.contentWindow?.location.pathname,rendered,reviewPath,doc?.body?.getAttribute('data-ahoc-preview-job'),previewId,Boolean(transitionRef.current));
  }catch{return false}
 }
 const syncPreviewFrame=useCallback(()=>{
   try{
    const frame=iframe.current,actual=normalizeReviewPath(frame?.contentWindow?.location.pathname),doc=frame?.contentDocument;
    const rendered=normalizeReviewPath(doc?.querySelector('main [data-ahoc-rendered-path]')?.getAttribute('data-ahoc-rendered-path'));
    if(!actual||actual!==rendered||!doc?.querySelector('main')){
      setPreviewLoaded(false);
      if(committedPath.current&&actual!==committedPath.current&&!transitionRef.current)beginNavigation(actual);
      return;
    }
    const pending=transitionRef.current;
    if(pending){
      // A link click may leave the old page visible for an arbitrary time.
      // Do not re-arm on that page, even if the old draft marker still exists.
      if((pending.destination&&actual!==pending.destination)||(actual===pending.from&&doc===pending.document)){setPreviewLoaded(false);return;}
      transitionRef.current=null;setNavigating(false);setNavigationDestination(null);
    }
    committedPath.current=actual;setViewPage(actual);
    setPreviewLoaded(!previewId||matchesRenderedReview(actual,rendered,reviewPath,doc.body?.getAttribute('data-ahoc-preview-job'),previewId,false));
   }catch{setPreviewLoaded(false)}
 },[previewId,reviewPath,beginNavigation]);
 syncFrameRef.current=syncPreviewFrame;
 function frameLoaded(){
   detachFrameListeners.current?.();detachFrameListeners.current=null;
   try{
    const frame=iframe.current,doc=frame?.contentDocument,win=frame?.contentWindow;if(!doc||!win)return;
    const destinationFor=(href:string)=>{try{const url=new URL(href,win.location.href);return url.origin===win.location.origin?normalizeReviewPath(url.pathname):null}catch{return null}};
    const click=(e:Event)=>{
     const event=e as MouseEvent;if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
     const element=event.target as Element|null;if(!element?.closest)return;
     const a=element.closest('a[href]') as HTMLAnchorElement|null;
     if(a&&(!a.target||a.target==='_self')&&!a.hasAttribute('download')){
       const destination=destinationFor(a.href);
       if(destination&&destination!==normalizeReviewPath(win.location.pathname))beginNavigation(destination,false,true);
       else if(!destination&&a.href!==win.location.href)beginNavigation(null,false,true);
       return;
     }
     const language=element.closest('button[lang]')?.getAttribute('lang');
     const current=normalizeReviewPath(win.location.pathname);
     if(current&&(language==='en'||language==='am')){
       const destination=current.replace(/^\/(en|am)(?=\/|$)/,'/'+language);
       if(destination!==current)beginNavigation(destination,false,true);
     }
    };
    const navigation=(win as Window&{navigation?:EventTarget}).navigation;
    const navigate=(e:Event)=>{
      const dest=(e as Event&{destination?:{url?:string}}).destination?.url;if(!dest)return;
      const target=destinationFor(dest);if(target!==committedPath.current)beginNavigation(target,false,true);
    };
    const pop=()=>{const actual=normalizeReviewPath(win.location.pathname);if(actual!==committedPath.current)beginNavigation(actual,false,true);};
    const hide=()=>beginNavigation(null,false,true);
    let lastSignature='';
    const notify=()=>{
      const signature=win.location.pathname+'|'+(doc.querySelector('main [data-ahoc-rendered-path]')?.getAttribute('data-ahoc-rendered-path')??'')+'|'+(doc.body?.getAttribute('data-ahoc-preview-job')??'');
      if(signature===lastSignature)return;lastSignature=signature;
      flushSync(()=>syncFrameRef.current());
    };
    const observer=new MutationObserver(notify);
    observer.observe(doc.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['data-ahoc-rendered-path','data-ahoc-preview-job']});
    doc.addEventListener('click',click,true);win.addEventListener('popstate',pop);win.addEventListener('pagehide',hide);navigation?.addEventListener('navigate',navigate);
    detachFrameListeners.current=()=>{observer.disconnect();doc.removeEventListener('click',click,true);win.removeEventListener('popstate',pop);win.removeEventListener('pagehide',hide);navigation?.removeEventListener('navigate',navigate);};
    syncPreviewFrame();
   }catch{setPreviewLoaded(false)}
 }
 useEffect(()=>()=>detachFrameListeners.current?.(),[]);
 useEffect(()=>{
  if(!expanded||candidateActive)return;
  const timer=setInterval(syncPreviewFrame,200);
  return()=>clearInterval(timer);
 },[expanded,candidateActive,syncPreviewFrame]);
 const pageLabel=nameOfPage(viewPage);
 const localeLabel=languageOf(viewPage);
 const localePrefix=viewPage.startsWith('/am')?'/am':'/en';
 const localePages=pages.map(p=>({value:localePrefix+p.path,label:p.label}));
 const savedContentDraft=turns.slice().reverse().find(t=>t.mode==='content'&&t.state==='applied');
 const reopenId=suspendedDraftId||savedContentDraft?.id;
 const isOnReviewPage=!!previewId&&reviewPath===viewPage;
 const canPublish=!navigating&&!candidateActive&&previewJob?.state==='applied'&&previewId===previewJob.id&&isOnReviewPage&&previewLoaded&&!busy;
 const targetLabel=reviewPath?pageAndLanguage(reviewPath):'';
 const samePageOtherLanguage=!!previewId&&!!reviewPath&&pathWithoutLocale(reviewPath)===pathWithoutLocale(viewPage)&&reviewPath!==viewPage;
 const displayedStatus=navigating?(navigationDestination?'Loading '+pageAndLanguage(navigationDestination)+'…':'Loading preview…')+(previewId?' · approval paused':''):previewId&&!isOnReviewPage?'Saved draft for '+targetLabel+' · viewing '+pageAndLanguage(viewPage):previewStatus||'Your existing website';

 const draft=current?.result?.draft;const settings=current?.result?.settings;const textEdit=current?.result?.textEdit;
 return <section className={'ahoc-workspace'+(expanded?' ahoc-workspace--expanded':'')} aria-label="AHOC website workspace">
  <header className="ahoc-workspace__top"><div className="ahoc-brand"><span className="ahoc-brand__symbol" aria-hidden="true">A</span><div><strong>Website studio</strong><small>Addis House of Culture</small></div></div><div className="ahoc-top-actions"><button className="ahoc-dashboard-btn" onClick={()=>{if(expanded)setExpanded(false);else contentReturn.current?.click()}}>{expanded?"Manage content":"Open studio"}</button><span className="ahoc-credit" title="Shared agent allowance">{wallet?'$'+(wallet.balanceCents/100).toFixed(2):'…'} <span>credit</span></span></div></header>
  <nav hidden={!expanded} className="ahoc-mobile-tabs" aria-label="Workspace panels"><button aria-pressed={mobileTab==='chat'} onClick={()=>setMobileTab('chat')}>Conversation</button><button aria-pressed={mobileTab==='preview'} onClick={()=>setMobileTab('preview')}>Website preview</button></nav>
  <div hidden={!expanded} className="ahoc-workspace__grid" style={{"--ahoc-chat-width":chatWidth+"px"} as React.CSSProperties} data-mobile-tab={mobileTab}>
   <section className="ahoc-chat" aria-label="Website agent conversation">
    <div className="ahoc-panel-title"><span>Website agent</span><span className="ahoc-muted"><i className="ahoc-ready-dot" />{busy||running?'Working':wallet?.enabled?'Ready':'Editing available'}</span></div>
    <div className="ahoc-transcript" ref={transcript} role="log" aria-live="polite">
     {!turns.length&&!pending&&<div className="ahoc-empty"><span className="ahoc-empty__mark" aria-hidden="true">✳</span><h3>What would you like to change?</h3><p>Write a request. I’ll show supported changes in the website preview before you publish.</p><div className="ahoc-suggestions">{suggestions.map(s=><button key={s.label} onClick={()=>{setRequest(s.prompt);composer.current?.focus()}}>{s.label}<span aria-hidden="true">↗</span></button>)}</div></div>}
     {turns.map(t=><div className="ahoc-turn" key={t.id}>
      {t.prompt?<div className="ahoc-message-user"><p>{t.prompt}</p></div>:<div className="ahoc-legacy-note">Earlier agent request</div>}
      <div className="ahoc-message-agent"><div className="ahoc-agent-avatar" aria-hidden="true">✳</div><div className="ahoc-message-body"><span className="ahoc-agent-name">{t.mode!=='content'?'Design assistant':'AHOC assistant'}</span><p>{t.reply||(['starting','running'].includes(t.state)?'Preparing your change…':t.state==='failed'?'The request failed before completion.':'Waiting for the response…')}</p>{t.state==='applied'&&<><span className="ahoc-message-tag">Draft saved</span>{t.mode==='content'&&<button className="ahoc-text-link" disabled={busy||running} onClick={()=>void reopenContent(t.id)}>Preview saved content</button>}</>}{t.state==='published'&&<span className="ahoc-message-tag ahoc-message-tag--published">Published</span>}{t.state==='superseded'&&<span className="ahoc-message-tag">Revised</span>}{t.draft_url&&t.id!==current?.id&&<a className="ahoc-text-link" href={t.draft_url}>Open in CMS</a>}</div></div>
     </div>)}
     {pending&&<div className="ahoc-turn"><div className="ahoc-message-user"><p>{pending.prompt}</p></div><div className="ahoc-message-agent"><div className="ahoc-agent-avatar" aria-hidden="true">✳</div><div className="ahoc-message-body"><span className="ahoc-agent-name">{pending.mode!=='content'?'Design assistant':'AHOC assistant'}</span><span className="ahoc-thinking">Working on your request<span>…</span></span></div></div></div>}
     {current?.result&&(draft||settings||textEdit)&&<div className="ahoc-artifact"><button className="ahoc-artifact-title" aria-expanded={details} onClick={()=>setDetails(v=>!v)}><span>{draft?`${draft.collection==='events'?'Event':'Story'} · ${draft.title}`:settings?'Homepage settings':'Website text change'}</span><span>{details?'⌃':'⌄'}</span></button>{details&&<div className="ahoc-artifact-body">{draft&&<><p>{draft.startDate||draft.publishedAt}</p><p>{draft.venue}</p><p>{draft.summary}</p><p>{draft.body}</p></>}{settings&&<ul>{Object.entries(settings).filter(([,v])=>v!==null).map(([k,v])=><li key={k}>{k}: {String(v)}</li>)}</ul>}{textEdit&&<><small>{textEdit.locale==='am'?'Amharic':'English'} copy · {textEdit.key.startsWith('home.featured')?'Homepage hero':'Website text'}</small><p>{textEdit.value}</p></>}</div>}{current.result.draftUrl&&<a className="ahoc-text-link" href={current.result.draftUrl}>Edit draft in CMS ↗</a>}{current.state==='complete'&&proposals(current.result)&&<button disabled={busy} onClick={()=>stage(current,true)}>Open draft preview</button>}</div>}
     {error&&<p role="alert" className="ahoc-error">{error}</p>}{blocked&&<p role="alert" className="ahoc-error">The previous request needs reconciliation before another paid request. No automatic retry.</p>}
    </div>
    <form className="ahoc-composer" onSubmit={e=>{e.preventDefault();void send()}}><div className="ahoc-composer-context"><span className="ahoc-context-pin" aria-hidden="true">◎</span><span>Context: <strong>{pageLabel || 'Home'} · {localeLabel}</strong></span>{previewId&&<span className="ahoc-context-draft">Draft</span>}</div><textarea ref={composer} rows={3} maxLength={4000} value={request} onChange={e=>setRequest(e.target.value)} placeholder="Describe a change to your website…" aria-label="Message the website agent" onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send()}}}/><div className="ahoc-composer__footer"><label className="ahoc-mode"><span className="ahoc-sr-only">Mode</span><select value={choice} onChange={e=>setChoice(e.target.value as 'auto'|Mode)} disabled={running||busy}><option value="auto">Auto · Website agent</option><option value="content">Content & design</option><option value="design">Design & layout</option></select></label><button type="submit" className="ahoc-send" aria-label="Send request" disabled={!wallet?.enabled||busy||running||blocked||navigating||!request.trim()}>{busy||running?<span aria-hidden="true">…</span>:<span aria-hidden="true">↑</span>}</button></div><div className="ahoc-composer-caption">{wallet?.enabled?'Drafts render automatically. You decide when to publish.':'AI paused. Manual editing remains available.'}</div></form>
   </section>
   <div className="ahoc-divider" role="separator" aria-label="Resize conversation and preview" aria-orientation="vertical" tabIndex={0} aria-valuemin={300} aria-valuemax={640} aria-valuenow={chatWidth} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setChatWidth(w=>Math.max(300,Math.min(640,w+(e.key==='ArrowLeft'?-24:24))))}}} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)){const left=e.currentTarget.parentElement?.getBoundingClientRect().left??0;setChatWidth(Math.max(300,Math.min(640,e.clientX-left)))}}} onPointerUp={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}} />
   <section className="ahoc-preview" aria-label="Website preview">
    <div className="ahoc-preview-toolbar"><div><div className="ahoc-preview-title">Website preview</div><span className={'ahoc-status'+(previewId||candidateActive?' ahoc-status--draft':'')}>{candidateActive?'Unpublished design · published content':navigating?'Navigating · approval paused':previewId?(isOnReviewPage?'Unpublished content draft':samePageOtherLanguage?'Saved draft · other language':'Saved draft · different page'):'Published workspace'}</span></div><div className="ahoc-preview-actions"><button aria-label="Desktop preview" aria-pressed={viewport==='desktop'} onClick={()=>setViewport('desktop')}>Desktop</button><button aria-label="Mobile preview" aria-pressed={viewport==='mobile'} onClick={()=>setViewport('mobile')}>Mobile</button><button aria-label="Refresh website preview" onClick={()=>navigateToPage(viewPage)}>↻</button></div></div>
    <div className="ahoc-preview-bar"><select aria-label="Website page" value={viewPage} disabled={navigating} onChange={e=>navigateToPage(e.target.value)}>{!localePages.some(p=>p.value===viewPage)&&<option value={viewPage}>{pageLabel}</option>}{localePages.map(p=><option value={p.value} key={p.value}>{p.label}</option>)}</select><span className="ahoc-muted" aria-label="Preview language">{localeLabel}</span><span role="status" className="ahoc-preview-status">{displayedStatus}</span>{previewJob?.state==='applied'&&previewId===previewJob.id&&isOnReviewPage&&!navigating&&<button className="ahoc-primary" disabled={!canPublish} onClick={()=>void publish()}>Publish reviewed change</button>}{previewId&&reviewPath&&(!isOnReviewPage||navigating)&&<button onClick={()=>navigateToPage(reviewPath)}>Return to draft page</button>}{previewId&&<button className="ahoc-text-link" onClick={()=>void closeDraft()}>Close draft</button>}{reopenId&&!previewId&&<button disabled={busy||running} onClick={()=>void reopenContent(reopenId)}>{candidateActive?'Return to saved content draft':'Reopen saved content draft'}</button>}</div>
    <div ref={frameBox} className={'ahoc-preview-frame ahoc-preview-frame--'+viewport} hidden={candidateActive}><div className="ahoc-preview-fit" style={{width:(viewport==='mobile'?390:1200)*frameFit.scale,height:frameFit.height*frameFit.scale}}><iframe src={page} key={rev} ref={iframe} title="AHOC website preview" onLoad={frameLoaded} style={{width:viewport==='mobile'?390:1200,height:frameFit.height,transform:`scale(${frameFit.scale})`,transformOrigin:'top left'}}/></div></div>
    <div className="ahoc-release-actions"><button aria-expanded={toolsOpen||candidateActive} className="ahoc-release-toggle" onClick={()=>setToolsOpen(v=>!v)}>Saved designs {toolsOpen||candidateActive?'⌃':'⌄'}</button><span>Website changes require staff approval</span></div><div className="ahoc-design-panel" hidden={!toolsOpen&&!candidateActive}><DesignReleasePanel jobId={(current?.result?.patch||current?.result?.designValues)&&current.state==='complete'?current.id:undefined} autoPreviewJobId={autoCodeId} resetKey={previewId} onCandidatePreview={onCandidate} onClosed={onDesignClosed} onStatus={setPreviewStatus} onPublished={onDesignPublished}/></div>
    <details className="ahoc-launch"><summary>Public website & release settings</summary><PublicLaunchControl/></details>
   </section>
  </div>
  <SectionEditor active={!expanded} returnButtonRef={contentReturn} onClose={()=>{setExpanded(true);reloadFrame()}}/>
 </section>
}
