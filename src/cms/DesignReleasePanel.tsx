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
export function DesignReleasePanel({jobId,onPublished}:{jobId?:string;onPublished:()=>void}){
 const [data,setData]=useState<ReleaseState|null>(null),[candidate,setCandidate]=useState<Candidate|null>(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[announced,setAnnounced]=useState('');
 const [started,setStarted]=useState(false),[view,setView]=useState<View>('en-desktop'),[epoch,setEpoch]=useState(0);
 const [loaded,setLoaded]=useState(false),[reviewed,setReviewed]=useState<View[]>([]);
 const [rollbackId,setRollbackId]=useState('initial-v1');
 const iframe=useRef<HTMLIFrameElement>(null);
 const refresh=useCallback(async()=>{
   const r=await fetch(endpoint,{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;
   const d:ReleaseState=await r.json();setData(d);setCandidate(d.candidate);
 },[]);
 useEffect(()=>{void refresh().catch(()=>setError('Could not check the design release ledger.'));},[refresh]);
 function resetPreview(){setStarted(false);setReviewed([]);setLoaded(false);}
 async function perform(body:Record<string,unknown>){
   if(busy)return;
   setBusy(true);setError('');setAnnounced('');
   try{
      const d=await post(body);
      if(d.error){setError(d.error);return;}
      if(body.action==='prepare'||body.action==='rollback'){
        resetPreview();setCandidate(d.candidate);setAnnounced(d.candidate.state==='published'?'This candidate was already released.':'Validated design candidate saved. It is not published.');
      }else if(body.action==='preview'){
        setReviewed([]);setLoaded(false);setView('en-desktop');setEpoch(n=>n+1);setStarted(true);
      }else if(body.action==='clear'){resetPreview();setAnnounced('Candidate preview closed.');onPublished();}
      else if(body.action==='publish'){
        resetPreview();await refresh();onPublished();setAnnounced('Reviewed design revision published. Previous revision can be restored by a new reviewed release.');
      }
   }catch{setError('The action could not be confirmed. Refresh before attempting again.');}
   finally{setBusy(false);}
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
     setLoaded(valid);if(!valid)setError('The exact candidate preview did not load. Open a fresh preview; no change is published.');
   }catch{setLoaded(false);setError('Could not verify candidate preview.');}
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
   if(!window.confirm('Publish this exact reviewed website design? It replaces the current active visual settings, including the public website when public launch is enabled. No source code or infrastructure is deployed.'))return;
   await perform({action:'publish',id:candidate.id,digest:candidate.digest,reviewed});
 }
 if(!data&&!error)return null;
 return <section aria-label="Validated coding releases" style={{gridColumn:'1 / -1',border:'1px solid var(--theme-elevation-150)',borderRadius:8,padding:16,display:'grid',gap:12}}>
  <h3>Validated design releases</h3>
  <p>Codex can directly release a narrowly constrained stylesheet patch for layout, spacing and type size. The system validates the exact published baseline and permitted numeric values, then renders the real website. All other code proposals remain downloadable for developer review; arbitrary application or infrastructure code is never executed here.</p>
  {jobId&&<div><button disabled={busy} onClick={()=>perform({action:'prepare',jobId})}>Validate latest code patch for a design release</button></div>}
  {error&&<p role="alert">{error}</p>}{announced&&<p role="status">{announced}</p>}
  {candidate&&candidate.state==='pending'&&<>
    <p><strong>{candidate.source}</strong> · Review candidate {candidate.digest.slice(0,12)}</p>
    <ul>{candidate.changes.map(x=><li key={x.token}>{x.token.replace(/-/g,' ')}: {x.before}px → {x.after}px</li>)}</ul>
    {!started?<div><button disabled={busy} onClick={()=>perform({action:'preview',id:candidate.id,digest:candidate.digest})}>Open exact design preview</button></div>:<>
      <p role="status">Unpublished candidate · {reviewed.length}/4 views reviewed. Review the actual site at each viewport and language. Preview expires after 15 minutes.</p>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{views.map(v=><button type="button" key={v} aria-pressed={v===view} disabled={busy} onClick={()=>changeView(v)}>{labels[v]}{reviewed.includes(v)?' · reviewed':''}</button>)}</div>
      <div style={{width:'100%',overflow:'auto',border:'1px solid var(--theme-elevation-150)',background:'#eee'}}>
        <iframe key={epoch+'-'+view} ref={iframe} onLoad={onLoad} title={'Unpublished candidate: '+labels[view]}
          src={'/'+view.slice(0,2)+'/design-review?viewport='+view.split('-')[1]+'&revision='+candidate.id+'-'+epoch}
          style={{border:0,width:view.endsWith('mobile')?390:1200,maxWidth:'none',height:650,display:'block',background:'#f6f1e7'}}/>
      </div>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
        <button disabled={!loaded||busy} onClick={markReviewed}>{reviewed.includes(view)?'Reviewed current view':'I reviewed this exact view'}</button>
        <button disabled={!loaded||reviewed.length!==4||busy} onClick={publish}>Approve and publish exact design revision</button>
        <button disabled={busy} onClick={()=>perform({action:'clear'})}>Close preview without publishing</button>
      </div>
    </>}
  </>}
  {data&&<details><summary>Published design history and rollback</summary>
    <p>Current design: {data.active.digest.slice(0,12)}. Restoring an earlier revision creates a new candidate that must also be previewed and approved.</p>
    <label>Restore revision <select value={rollbackId} onChange={e=>setRollbackId(e.target.value)}>{data.revisions.filter(r=>r.id!==data.active.id).map(r=><option key={r.id} value={r.id}>{r.source} · {r.digest.slice(0,8)} {r.publishedAt?new Date(r.publishedAt).toLocaleString():''}</option>)}</select></label>
    <button disabled={busy||!data.revisions.some(r=>r.id===rollbackId&&r.id!==data.active.id)} onClick={()=>perform({action:'rollback',revisionId:rollbackId})}>Create rollback candidate</button>
  </details>}
 </section>;
}
