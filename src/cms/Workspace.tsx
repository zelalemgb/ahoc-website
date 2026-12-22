'use client';

import { useEffect, useState } from 'react';
import { DesignReleasePanel } from './DesignReleasePanel';
import { PublicLaunchControl } from './PublicLaunchControl';

type Draft={collection:'events'|'stories';title:string;slug:string;category:string|null;startDate:string|null;endDate:string|null;publishedAt:string|null;venue:string|null;summary:string|null;body:string|null;locale:string};
type Result={reply?:string;draft?:Draft|null;settings?:Record<string,unknown>|null;textEdit?:{key:string;locale:string;value:string}|null;patch?:string|null;draftUrl?:string;chargeNote?:string};
type Job={id:string;state:string;result?:Result;error?:string;chargedCents?:number};
const api='/api/cms/agent';
async function call(payload:Record<string,unknown>) {
 const response=await fetch(api,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
 return response.json();
}
export function Workspace() {
 const [page,setPage]=useState('/en'),[rev,setRev]=useState(0);
 const [mode,setMode]=useState<'content'|'code'>('content'),[request,setRequest]=useState('');
 const [wallet,setWallet]=useState<{enabled:boolean;balanceCents:number;contentReserve:number;codeReserve:number}|null>(null);
 const [current,setCurrent]=useState<Job|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [previewActive,setPreviewActive]=useState(false);
 const [history,setHistory]=useState<{prompt:string;reply:string}[]>([]);
 useEffect(()=>{
   let active=true;
   fetch(api,{credentials:'same-origin',cache:'no-store'}).then(r=>r.json()).then(d=>{
    if(!active)return;
    if(typeof d.balanceCents==='number'){setWallet(d);if(d.recent)setCurrent({...d.recent,chargedCents:d.recent.charged_cents});}
   }).catch(()=>{if(active)setError('Agent availability cannot be checked. CMS editing still works.');});
   return ()=>{active=false};
 },[]);
 useEffect(()=>{
   if(!current||!['running','starting'].includes(current.state))return;
   let active=true;let timer:ReturnType<typeof setTimeout>;
   async function poll(){
     try{
       const d=await call({action:'poll',id:current!.id});
       if(!active)return;
       if(typeof d.balanceCents==='number')setWallet(w=>w?{...w,balanceCents:d.balanceCents}:w);
       if(d.error&&!d.state){setError(d.error);timer=setTimeout(poll,7000);return;}
       setCurrent(d);
       if(d.state==='running'||d.state==='starting')timer=setTimeout(poll,5000);
     }catch{if(active)timer=setTimeout(poll,7000);}
   }
   timer=setTimeout(poll,2500);return()=>{active=false;clearTimeout(timer)};
 },[current?.id,current?.state]); // poll follows the persisted job, not the content of its response
 const running=current?.state==='running'||current?.state==='starting';
 const blocked=current?.state==='uncertain';
 async function send(){
   if(!request.trim()||busy||running||blocked)return;
   setBusy(true);setError('');
   const p=request.trim();
   try{
     const d=await call({action:'chat',mode,prompt:p,history:history.slice(-3).map(h=>h.prompt+'\n'+h.reply).join('\n').slice(-6000)});
     if(typeof d.balanceCents==='number')setWallet(w=>w?{...w,balanceCents:d.balanceCents}:w);
     if(d.id)setCurrent(d);
     if(d.error)setError(d.error);
     else{setRequest('');setPreviewActive(false);if(d.result?.reply)setHistory(h=>[...h,{prompt:p,reply:d.result.reply}]);}
   }catch{setError('The request could not be confirmed. Refresh before trying again.');}
   finally{setBusy(false);}
 }
 async function apply(){
   if(!current||busy)return;
   setBusy(true);setError('');
   try{const d=await call({action:'apply',id:current.id});if(d.error)setError(d.error);else if(d.draftUrl)setCurrent(c=>c?{...c,state:'applied',result:{...c.result,draftUrl:d.draftUrl}}:c);}
   catch{setError('The draft save could not be verified. Check the CMS before retrying.');}
   finally{setBusy(false);}
 }
 async function showPreview(){
   if(!current||busy)return;
   setBusy(true);setError('');
   try{const d=await call({action:'preview',id:current.id});if(d.error)setError(d.error);else{setPreviewActive(true);setPage(d.previewPage);setRev(r=>r+1);}}
   catch{setError('Preview could not be opened.');}finally{setBusy(false);}
 }
 async function clearPreview(){
    await call({action:'clearPreview'});setPreviewActive(false);setRev(r=>r+1);
 }
 async function publish(){
   if(!current||busy||!previewActive)return;
   if(!window.confirm('Publish the reviewed change to the AHOC staging website? This does not change the public domain.'))return;
   setBusy(true);setError('');
   try{const d=await call({action:'publish',id:current.id});if(d.error)setError(d.error);else{setCurrent(c=>c?{...c,state:'published'}:c);setPreviewActive(false);setRev(r=>r+1);}}
   catch{setError('Publication could not be verified. Check the CMS before trying again.');}
   finally{setBusy(false);}
 }
 function downloadPatch(){
   if(!current?.result?.patch)return;
   const url=URL.createObjectURL(new Blob([current.result.patch],{type:'text/plain'}));
   const a=document.createElement('a');a.href=url;a.download='ahoc-proposed.patch';a.click();URL.revokeObjectURL(url);
 }
 const draft=current?.result?.draft;
 const settings=current?.result?.settings;const textEdit=current?.result?.textEdit;
 const hasProposal=Boolean(draft||settings||textEdit);
 return <section style={{marginBottom:'24px',display:'grid',gap:'16px'}}>
  <div><h2>AHOC website workspace</h2><p>Manage existing content, review proposals and publish with the staff account. Published changes appear immediately in this workspace and on the public website once staff launch it.</p></div>
  <PublicLaunchControl />
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:'16px'}}>
   <div style={{border:'1px solid var(--theme-elevation-150)',borderRadius:'8px',overflow:'hidden'}}><div style={{padding:'12px',display:'flex',gap:'8px',alignItems:'center'}}><strong>{previewActive?'Draft preview · not published':'Website preview'}</strong>
    <select value={page} onChange={e=>{setPage(e.target.value);setRev(r=>r+1)}}><option value="/en">Home</option><option value="/en/whats-on">Events</option><option value="/en/news">Stories</option><option value="/en/artists">Artists</option><option value="/am">Amharic</option></select><button onClick={()=>setRev(r=>r+1)}>Refresh</button>{previewActive&&<button onClick={clearPreview}>Exit draft preview</button>}</div>
    <iframe src={page} key={rev} title="AHOC website preview" style={{border:0,width:'100%',height:'650px',background:'#f6f1e7'}}/>
   </div>
   <div style={{border:'1px solid var(--theme-elevation-150)',padding:'20px',borderRadius:'8px',display:'flex',flexDirection:'column',gap:'15px'}}>
    <h3>Website agent</h3>
    <label>Mode <select value={mode} onChange={e=>setMode(e.target.value as 'content'|'code')} disabled={running||busy}>
      <option value="content">Content & design assistant · OpenAI Luna</option>
      <option value="code">Coding proposals · Managed Codex</option>
    </select></label>
    <div style={{border:'1px solid var(--theme-elevation-150)',padding:'10px'}}>
      <p>Agent allowance</p><strong style={{fontSize:'24px'}}>{wallet?'$'+(wallet.balanceCents/100).toFixed(2):'Checking…'}</strong>
      <p>{wallet?.enabled?'Paid requests are available within your allowance.':'Agent requests paused. Regular content editing is available.'}</p>
      {wallet?.enabled&&<p>Editorial request reserves up to {(wallet.contentReserve/100).toFixed(2)} USD. Coding proposals hold {(wallet.codeReserve/100).toFixed(2)} USD; the first coding session has a conservative provider budget.</p>}
    </div>
    <p>{mode==='content'?'Ask for an event or story, change a text, choose an uploaded image, turn on a feature, or adjust the existing design. Review the proposal and rendered preview, then approve publication.':'Ask for a website layout or feature change. Codex edits an isolated frontend snapshot and returns a proposed patch. Supported design changes can be previewed and published below after staff approval; other code changes remain proposals. It cannot modify payment or account systems.'}</p>
    <textarea rows={5} maxLength={4000} value={request} onChange={e=>setRequest(e.target.value)} placeholder={mode==='content'?'Draft an event for our film screening…':'Adjust the homepage hero layout…'} />
    <button disabled={!wallet?.enabled||busy||running||blocked||!request.trim()} onClick={send}>{busy?'Sending…':running?'Agent working…':'Send request'}</button>
    {error&&<p role="alert">{error}</p>}
    {current?.state==='uncertain'&&<p role="alert">This request needs reconciliation before new paid work can start. No automatic retry.</p>}
    {running&&<p role="status">Coding job running in its own sandbox. You can leave this page and return to check it.</p>}
    {current?.result&&<section aria-label="Agent result" style={{display:'grid',gap:'8px',borderTop:'1px solid var(--theme-elevation-150)',paddingTop:'10px'}}>
      <h4>Agent response</h4><p style={{whiteSpace:'pre-wrap'}}>{current.result.reply}</p>
      {draft&&<div style={{border:'1px solid var(--theme-elevation-150)',padding:'10px'}}>
        <strong>{draft.title}</strong><p>{draft.collection} · {draft.locale}</p>
        {draft.startDate&&<p>{draft.startDate} to {draft.endDate}</p>}
        {draft.venue&&<p>{draft.venue}</p>}<p>{draft.summary}</p><p style={{whiteSpace:'pre-wrap'}}>{draft.body}</p>

      </div>}
      {settings&&<div style={{border:'1px solid var(--theme-elevation-150)',padding:'10px'}}><strong>Proposed homepage / design changes</strong><ul>{Object.entries(settings).filter(([,v])=>v!==null).map(([k,v])=><li key={k}>{k}: {String(v)}</li>)}</ul></div>}
      {textEdit&&<div style={{border:'1px solid var(--theme-elevation-150)',padding:'10px'}}><strong>Proposed text edit: {textEdit.key} ({textEdit.locale})</strong><p style={{whiteSpace:'pre-wrap'}}>{textEdit.value}</p></div>}
      {hasProposal&&current.state==='complete'&&<button disabled={busy} onClick={apply}>Save as CMS draft (not published)</button>}
      {current.state==='applied'&&<><button disabled={busy} onClick={showPreview}>Preview saved draft on website</button><button disabled={busy||!previewActive} onClick={publish}>Approve and publish reviewed change</button>{current.result.draftUrl&&<a href={current.result.draftUrl}>Open saved draft in CMS</a>}</>}
      {current.state==='published'&&<p role="status">Approved change published. The website preview has refreshed; public visitors see it once the site is launched.</p>}
      {current.result.patch&&<><p>The code patch is a proposal. Use Validated design releases below for a permitted token-only patch; other source changes require a developer.</p><button onClick={downloadPatch}>Download proposed patch</button><details><summary>Inspect patch</summary><pre style={{maxHeight:'240px',overflow:'auto',whiteSpace:'pre-wrap'}}>{current.result.patch}</pre></details></>}
      {typeof current.chargedCents==='number'&&<p>Allowance charged: ${(current.chargedCents/100).toFixed(2)}. {current.result.chargeNote}</p>}
    </section>}
    <p style={{fontSize:'12px'}}>Other coding providers can be configured later. No provider credentials are exposed to staff.</p>
   </div>
  </div>
  <DesignReleasePanel jobId={current?.result?.patch&&current.state==='complete'?current.id:undefined} onPublished={()=>{setPreviewActive(false);setRev(r=>r+1);}}/>
 </section>
}
