'use client';
import { useState } from 'react';
export function Workspace() {
 const [page,setPage]=useState('/en');const [rev,setRev]=useState(0);const [provider,setProvider]=useState('codex');const [request,setRequest]=useState('');
 return <section style={{marginBottom:'24px',display:'grid',gap:'16px'}}>
  <div><h2>AHOC website workspace</h2><p>Manage events, stories, artists, images and homepage features with the CMS navigation. Published staging updates appear automatically in the website preview.</p></div>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:'16px'}}>
   <div style={{border:'1px solid var(--theme-elevation-150)',borderRadius:'8px',overflow:'hidden'}}><div style={{padding:'12px',display:'flex',gap:'8px',alignItems:'center'}}><strong>Website preview</strong>
    <select value={page} onChange={e=>{setPage(e.target.value);setRev(r=>r+1)}}><option value="/en">Home</option><option value="/en/whats-on">Events</option><option value="/en/news">Stories</option><option value="/en/artists">Artists</option><option value="/am">Amharic</option></select><button onClick={()=>setRev(r=>r+1)}>Refresh</button></div>
    <iframe src={page} key={rev} title="AHOC website preview" style={{border:0,width:'100%',height:'650px',background:'#f6f1e7'}}/>
   </div>
   <div style={{border:'1px solid var(--theme-elevation-150)',padding:'20px',borderRadius:'8px',display:'flex',flexDirection:'column',gap:'15px'}}>
    <h3>Coding agent</h3><label>Provider <select value={provider} onChange={e=>setProvider(e.target.value)}><option value="codex">Codex</option><option value="claude">Claude</option></select></label>
    <div style={{border:'1px solid var(--theme-elevation-150)',padding:'10px'}}><p>Starting credit (planned)</p><strong style={{fontSize:'24px'}}>$10.00</strong><p>No credit allocated yet. Paid requests disabled.</p></div>
    <p>Use the CMS for everyday editing, or describe layout and feature changes here once the isolated coding agent is connected.</p>
    <textarea rows={6} value={request} onChange={e=>setRequest(e.target.value)} placeholder="Describe a design or feature change…"/>
    <button disabled>Send — awaiting agent service</button>
   </div>
  </div>
 </section>
}
