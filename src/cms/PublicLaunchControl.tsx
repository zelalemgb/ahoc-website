'use client';
import {useEffect,useState} from 'react';

type Status={configured:boolean;ready:boolean;live:boolean;publicUrl:string|null};
export function PublicLaunchControl(){
 const [status,setStatus]=useState<Status|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[typed,setTyped]=useState('');
 useEffect(()=>{
  let active=true;fetch('/api/cms/public-launch',{cache:'no-store',credentials:'same-origin'}).then(async r=>{if(r.ok&&active)setStatus(await r.json());}).catch(()=>{if(active)setError('Public release status is unavailable. CMS editing still works.');});return()=>{active=false;};
 },[]);
 if(!status)return error?<p role="status">{error}</p>:null;
 const action=status.live?'Return to holding page':'Launch public website';
 const phrase=status.live?'RETURN TO HOLDING PAGE':'PUBLISH PUBLIC WEBSITE';
 async function change(){
  if(!status||typed!==phrase||busy)return;
  setBusy(true);setError('');
  try{
   const r=await fetch('/api/cms/public-launch',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({live:!status.live,confirmation:typed})});
   const data=await r.json();if(!r.ok)throw new Error(data.error??'Release could not be confirmed.');
   setStatus(data);setConfirm(false);setTyped('');
  }catch(e){setError(e instanceof Error?e.message:'Could not verify release; refresh before retrying.');}
  finally{setBusy(false);}
 }
 return <section aria-label="Public site release" style={{border:'1px solid var(--theme-elevation-200)',borderRadius:8,padding:16,margin:'16px 0'}}>
   <h3 style={{margin:'0 0 8px'}}>Public site: {status.live?'Live':'Holding page'}</h3>
   {status.publicUrl&&<p><a href={status.publicUrl} target="_blank" rel="noopener noreferrer">Open public website ↗</a></p>}
   {status.live?<p>Staff-approved content changes now appear on the public site immediately. Saved drafts remain private.</p>:<p>Review the published website here before launch. Publishing content in the CMS does not remove the public holding page.</p>}
   {!status.ready?<p>Launch will become available after the one-time infrastructure and backup/restore preflight. You will control launch and future content publication.</p>:!confirm?<button type="button" onClick={()=>setConfirm(true)}>{action}</button>:<div>
     <p>{status.live?'Visitors will see the holding page again. Your content will not be deleted.':'Visitors will see the currently published site in both languages. Drafts, staff accounts and internal tools stay private.'}</p>
     <label htmlFor="ahoc-public-confirm">Type {phrase} to confirm</label><input id="ahoc-public-confirm" value={typed} onChange={e=>setTyped(e.target.value)} autoComplete="off" style={{display:'block',width:'100%',maxWidth:360,margin:'8px 0'}}/>
     <button type="button" disabled={typed!==phrase||busy} onClick={change}>{busy?'Checking…':action}</button>{' '}<button type="button" disabled={busy} onClick={()=>{setTyped('');setConfirm(false);}}>Cancel</button>
   </div>}
   {error&&<p role="alert">{error}</p>}
 </section>;
}
