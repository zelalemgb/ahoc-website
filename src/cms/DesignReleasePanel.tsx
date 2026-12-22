'use client';
import { useCallback,useEffect,useRef,useState } from 'react';

type Candidate={id:string;digest:string;state:string;source:string;changes:{token:string;before:number;after:number}[]};
type Revision={id:string;source:string;digest:string;publishedAt:string|null};
type ReleaseState={active:{id:string;digest:string};candidate:Candidate|null;revisions:Revision[]};
type View='en-desktop'|'en-mobile'|'am-desktop'|'am-mobile';
const views:View[]=['en-desktop','en-mobile','am-desktop','am-mobile'];
const labels:Record<View,string>={'en-desktop':'English · desktop','en-mobile':'English · mobile','am-desktop':'Amharic · desktop','am-mobile':'Amharic · mobile'};
const endpoint='/api/cms/design-release';
async function post(body:Record<string,unknown>){
 const r=await fetch(endpoint,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 return r.json();
}
export function DesignReleasePanel({jobId,autoPreviewJobId,onCandidatePreview,onPublished,onClosed,onStatus,resetKey}:{jobId?:string;autoPreviewJobId?:string;resetKey?:string|null;onCandidatePreview?:(active:boolean)=>void;onClosed?:()=>void;onStatus?:(label:string)=>void;onPublished:()=>void}){
 const [data,setData]=useState<ReleaseState|null>(null),[candidate,setCandidate]=useState<Candidate|null>(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[announced,setAnnounced]=useState(''),[retryable,setRetryable]=useState(false);
 const [started,setStarted]=useState(false),[view,setView]=useState<View>('en-desktop'),[epoch,setEpoch]=useState(0);
 const [loaded,setLoaded]=useState(false),[reviewed,setReviewed]=useState<View[]>([]);
 const [rollbackId,setRollbackId]=useState('initial-v1');
 const iframe=useRef<HTMLIFrameElement>(null),frameBox=useRef<HTMLDivElement>(null);
 const [scale,setScale]=useState(1);
 useEffect(()=>{if(!started||!frameBox.current)return;const el=frameBox.current;const update=()=>setScale(Math.max(.2,Math.min(1,(el.clientWidth-2)/(view.endsWith('mobile')?390:1200))));update();const observer=new ResizeObserver(update);observer.observe(el);return()=>observer.disconnect()},[started,view]);
 const inFlight=useRef(false), attempts=useRef(new Set<string>()),generation=useRef(0);
 const previewCallback=useRef(onCandidatePreview);
 previewCallback.current=onCandidatePreview;
 useEffect(()=>{previewCallback.current?.(started);return ()=>{previewCallback.current?.(false);};},[started]);
 const refresh=useCallback(async()=>{
   const readGeneration=generation.current;
   const r=await fetch(endpoint,{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;
   const d:ReleaseState=await r.json();setData(d);if(readGeneration===generation.current)setCandidate(d.candidate);
 },[]);
 useEffect(()=>{void refresh().catch(()=>setError('Could not check the design release ledger.'));},[refresh]);
 function resetPreview(){setStarted(false);setReviewed([]);setLoaded(false);}
 useEffect(()=>{if(resetKey){resetPreview();setAnnounced('Content draft preview opened. Design candidate stays saved but unpublished.');}},[resetKey]);
 function activatePreview(){setReviewed([]);setLoaded(false);setView('en-desktop');setEpoch(n=>n+1);setStarted(true);}
 // The caller passes a fresh completed coding result, not a hydrated history item.
 // Deduplicate strictly per job, even under StrictMode remounts or a tab reload.
 useEffect(()=>{
   if(!autoPreviewJobId||busy||inFlight.current||attempts.current.has(autoPreviewJobId))return;
   const key='ahoc-preview-attempt:'+autoPreviewJobId;
   try{if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1');}catch{/* memory guard still prevents rerender duplicates */}
   attempts.current.add(autoPreviewJobId);
   inFlight.current=true;generation.current++;resetPreview();setBusy(true);setError('');setRetryable(false);setAnnounced('Checking your requested design…');onStatus?.('Checking your design before preview…');
   void (async()=>{
     try{
       const d=await post({action:'prepare-preview',jobId:autoPreviewJobId});
       if(d.error){setError('I could not safely preview this design request. The published website and any earlier saved design are unchanged. Try a more specific change.');setAnnounced('');onStatus?.('Design not previewed · nothing published');return;}
       setCandidate(d.candidate);
       if(d.previewReady){activatePreview();setAnnounced('Design preview prepared. Checking the first rendered view…');onStatus?.('Loading unpublished design preview…');}
       else {resetPreview();setAnnounced('This design was already released.');onStatus?.('This design is already published');}
     }catch{setRetryable(true);setError('The preview could not be confirmed. Try opening this design again; this will not spend more agent credit.');setAnnounced('');onStatus?.('Preview could not be confirmed · nothing published');}
     finally{inFlight.current=false;setBusy(false);}
   })();
 },[autoPreviewJobId,busy]);
 async function perform(body:Record<string,unknown>){
   if(inFlight.current)return;
   inFlight.current=true;generation.current++;setBusy(true);setError('');setRetryable(false);setAnnounced('');
   try{
      const d=await post(body);
      if(d.error){setError('This action could not be completed safely. The published website has not been changed by this action. Refresh or start a new request.');onStatus?.('Design action could not be completed');return;}
      if(body.action==='prepare-preview'){setCandidate(d.candidate);if(d.previewReady){activatePreview();setAnnounced('Design preview prepared. Checking the first rendered view…');onStatus?.('Loading unpublished design preview…');}else{resetPreview();setAnnounced('This design was already published.');onStatus?.('Design already published');}}else if(body.action==='prepare'||body.action==='rollback'){
        resetPreview();setCandidate(d.candidate);setAnnounced(d.candidate.state==='published'?'This candidate was already released.':'Validated design candidate saved. It is not published.');
      }else if(body.action==='preview'){
        activatePreview();
      }else if(body.action==='clear'){resetPreview();setAnnounced('Preview closed. Your saved design remains unpublished.');onStatus?.('Published website · saved design available');onClosed?.();}
      else if(body.action==='publish'){
        resetPreview();await refresh();onPublished();setAnnounced('Reviewed design revision published. Previous revision can be restored by a new reviewed release.');
      }
   }catch{if(body.action==='prepare-preview')setRetryable(true);setError('The action could not be confirmed. Refresh before attempting again.');}
   finally{inFlight.current=false;setBusy(false);}
 }
 function onLoad(){
   const frame=iframe.current;
   if(!frame||!candidate)return;
   try{
     const doc=frame.contentDocument,style=doc?.getElementById('ahoc-design-candidate');
     // The frame must show actual website content and this exact unapproved
     // candidate, not a loading screen, login, expired candidate or active site.
     const expectedWidth=view.endsWith('mobile')?390:1200;
     const width=frame.contentWindow?.innerWidth??0;
     const valid=Boolean(doc&&doc.documentElement.lang===view.slice(0,2)&&doc.querySelector('main')
      &&style?.getAttribute('data-design-viewport')===view.split('-')[1]&&style?.getAttribute('data-design-candidate')==='true'&&style.getAttribute('data-design-revision')===candidate.id
      &&style.getAttribute('data-design-digest')===candidate.digest&&Math.abs(width-expectedWidth)<3);
     setLoaded(valid);if(valid){setError('');setAnnounced('Private design preview ready. Review all four views before publishing.');onStatus?.('Unpublished design preview ready · published content only');}else{setError('The preview did not load correctly. Open a fresh preview; nothing has been published.');onStatus?.('Preview failed to load · nothing published');}
   }catch{setLoaded(false);setError('Could not verify the preview. Nothing has been published.');onStatus?.('Preview could not be verified');}
 }
 function changeView(next:View){setView(next);setLoaded(false);setError('');}
 function markReviewed(){
   if(!loaded||!started)return;
   setReviewed(old=>old.includes(view)?old:[...old,view]);
   const next=views.find(v=>v!==view&&!reviewed.includes(v));
   if(next)changeView(next);
 }
 async function publish(){
   if(!candidate||reviewed.length!==4||!started||!loaded)return;
   if(!window.confirm('Publish this reviewed design only? Unpublished content drafts are not included. The current active visual settings will change, including on the public website if launched.'))return;
   await perform({action:'publish',id:candidate.id,digest:candidate.digest,reviewed});
 }
 if(!data&&!error&&!busy&&!candidate&&!announced)return null;
 return <section aria-label="Website design previews" style={{minWidth:0,display:'grid',gap:9,padding:started?0:12,borderTop:started?0:'1px solid var(--theme-elevation-150)'}}>
  <header style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8}}><h3 style={{margin:0,fontSize:16}}>{started?'Design preview':'Design releases'}</h3>{started&&<span style={{fontSize:12,borderRadius:12,padding:'4px 9px',background:'var(--theme-elevation-100)'}}>Unpublished</span>}</header>
  {!started&&<p style={{fontSize:13,margin:0}}>Your requested design is checked and previewed automatically. Some layouts and colours are not yet supported. Nothing changes on the published website until you approve.</p>}
  {jobId&&!started&&retryable&&<div><button disabled={busy} onClick={()=>perform({action:'prepare-preview',jobId})}>Try opening this design again</button></div>}
  {error&&<p role="alert">{error}</p>}{announced&&<p role="status">{announced}</p>}
  {candidate&&candidate.state==='pending'&&<>
    <p><strong>Saved design</strong> · Not published</p>
    <details><summary>{candidate.changes.length} design changes</summary><ul>{candidate.changes.map(x=><li key={x.token}>{x.token.replace(/-/g,' ').replace(/^hero /,'Homepage hero ')}: {x.before}px → {x.after}px</li>)}</ul></details>
    {!started?<div><button disabled={busy} onClick={()=>perform({action:'preview',id:candidate.id,digest:candidate.digest})}>Open saved design preview</button></div>:<>
      <p style={{fontSize:13,margin:0,padding:'8px 10px',border:'1px solid var(--theme-elevation-200)',borderRadius:8}}><strong>Design-only preview.</strong> This uses the published website content. Separate content drafts stay saved and are not included or approved with the design. Close the design preview or choose Return to saved content draft to continue editing content.</p>
      <p role="status" style={{fontSize:13,margin:0}}>{reviewed.length}/4 views reviewed · English and Amharic, desktop and mobile. Preview expires after 15 minutes.</p>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{views.map(v=><button type="button" key={v} aria-pressed={v===view} disabled={busy} onClick={()=>changeView(v)}>{labels[v]}{reviewed.includes(v)?' · reviewed':''}</button>)}</div>
      <div ref={frameBox} style={{width:'100%',overflow:'hidden',border:'1px solid var(--theme-elevation-150)',borderRadius:9,background:'#eee',display:'flex',justifyContent:'center'}}>
        <div style={{width:(view.endsWith('mobile')?390:1200)*scale,height:720*scale,overflow:'hidden',flexShrink:0}}>
          <iframe key={epoch+'-'+view} ref={iframe} onLoad={onLoad} title={'Unpublished candidate: '+labels[view]}
            src={'/'+view.slice(0,2)+'/design-review?viewport='+view.split('-')[1]+'&revision='+candidate.id+'-'+epoch}
            style={{border:0,width:view.endsWith('mobile')?390:1200,maxWidth:'none',height:720,display:'block',background:'#f6f1e7',transform:`scale(${scale})`,transformOrigin:'top left'}}/>
        </div>
      </div>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
        <button disabled={!loaded||busy} onClick={markReviewed}>{reviewed.includes(view)?'Reviewed current view':'I reviewed this exact view'}</button>
        <button disabled={!loaded||reviewed.length!==4||busy} onClick={publish}>Approve and publish exact design revision</button>
        {!loaded&&error&&<button disabled={busy} onClick={()=>perform({action:'preview',id:candidate.id,digest:candidate.digest})}>Open fresh preview</button>}
        <button disabled={busy} onClick={()=>perform({action:'clear'})}>Close preview without publishing</button>
      </div>
    </>}
  </>}
  {data&&<details><summary>Published design history and rollback</summary>
    <p>Current design: {data.active.digest.slice(0,12)}. Restoring an earlier revision creates a new candidate that must also be previewed and approved.</p>
    <label>Restore revision <select value={rollbackId} onChange={e=>setRollbackId(e.target.value)}>{data.revisions.filter(r=>r.id!==data.active.id).map(r=><option key={r.id} value={r.id}>{r.source} · {r.digest.slice(0,8)} {r.publishedAt?new Date(r.publishedAt).toLocaleString():''}</option>)}</select></label>
    <button disabled={busy||!data.revisions.some(r=>r.id===rollbackId&&r.id!==data.active.id)} onClick={()=>perform({action:'rollback',revisionId:rollbackId})}>Prepare earlier design for review</button>
  </details>}
 </section>;
}
