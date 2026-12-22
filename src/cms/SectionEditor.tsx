'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {contentSections,contentLabel,matchesCopy,editorUrl,type ContentCollection,type ContentLocale} from './section-map';
import './section-editor.css';

type Doc = {id:number;key?:string;title?:string;slug?:string;value?:string;_status?:string;updatedAt?:string;[key:string]:unknown};
type Item = {collection:ContentCollection;doc:Doc;published?:Doc};
type Data = {items:Item[];settings?:Doc;publishedSettings?:Doc};
const api='/api/cms';
async function read<T>(path:string,signal:AbortSignal):Promise<T>{
 const response=await fetch(api+path,{credentials:'same-origin',cache:'no-store',signal});
 if(!response.ok)throw Error('Content could not be loaded. Check your session and retry.');
 return response.json();
}
async function list(collection:ContentCollection,locale:ContentLocale,draft:boolean,signal:AbortSignal):Promise<Doc[]>{
 const result:Doc[]=[];
 for(let page=1;;page++){
  const response=await read<{docs:Doc[];hasNextPage:boolean}>(`/${collection}?locale=${locale}&fallback-locale=none&draft=${draft}&depth=1&limit=100&page=${page}&sort=id`,signal);
  result.push(...response.docs);
  if(!response.hasNextPage)break;
 }
 return result;
}
function imageFor(value:unknown):string|null {
 if(!value||typeof value!=='object')return null;
 const url=(value as {url?:string}).url;
 if(typeof url!=='string')return null;
 try{const parsed=new URL(url,window.location.origin);return parsed.origin===window.location.origin?parsed.pathname+parsed.search:null}catch{return null}
}
function imageField(doc:Doc){return doc.heroImage??doc.coverImage??doc.portrait??doc.image??doc}
function displayValue(value:unknown){
 if(value===null||value===undefined||value==='')return 'Not set';
 if(typeof value==='boolean')return value?'On':'Off';
 if(typeof value==='object')return String((value as {alt?:string;filename?:string}).alt??(value as {filename?:string}).filename??'Selected image');
 return String(value);
}
function status(item:Item){
 if(item.collection==='media')return 'Saved';
 if(item.doc._status==='draft')return item.published?'Draft · published version exists':'Unpublished draft';
 return 'Published';
}
function title(item:Item){return item.collection==='site-copy'?contentLabel(item.doc.key??''):String(item.doc.title??item.doc.alt??item.doc.filename??item.doc.slug??'Untitled')}
function summary(item:Item){return item.collection==='site-copy'?item.doc.value??'':String(item.doc.summary??item.doc.excerpt??item.doc.description??item.doc.eyebrow??'')}

export function SectionEditor({active,onClose,returnButtonRef}:{active:boolean;onClose:()=>void;returnButtonRef:RefObject<HTMLButtonElement|null>}){
 const [sectionId,setSectionId]=useState('hero');
 const [locale,setLocale]=useState<ContentLocale>('en');
 const [data,setData]=useState<Data|null>(null);
 const [error,setError]=useState('');
 const [refresh,setRefresh]=useState(0);
 const [selected,setSelected]=useState<{url:string;label:string}|null>(null);
 const editorFrame=useRef<HTMLIFrameElement>(null);
 const section=contentSections.find(s=>s.id===sectionId)!;
 const reload=useCallback(()=>setRefresh(n=>n+1),[]);
 // The dashboard only reads; all edits go through Payload's original forms,
 // permission checks, revision history, locale controls and publish actions.
 useEffect(()=>{
  if(!active)return;
  const controller=new AbortController();const signal=controller.signal;
  setData(null);setError('');
  async function load(){
    const collections:ContentCollection[]=[...(section.prefixes?['site-copy' as const]:[]),...(section.collection?[section.collection]:[])];
    const rows=await Promise.all(collections.map(async collection=>{
      const [draft,published]=await Promise.all([list(collection,locale,true,signal),collection==='media'?Promise.resolve([]):list(collection,locale,false,signal)]);
      const publishedById=new Map(published.filter(d=>d._status==='published').map(d=>[d.id,d]));
      const all=new Map([...published.filter(d=>d._status==='published'),...draft].map(d=>[d.id,d]));
      return [...all.values()].filter(d=>collection==='site-copy'?matchesCopy(section,d.key??''):section.pageSlug?d.slug===section.pageSlug:true).map(doc=>({collection,doc,published:publishedById.get(doc.id)}));
    }));
    const [settings,publishedSettings]=section.settings?await Promise.all([read<Doc>(`/globals/website-settings?locale=${locale}&draft=true&depth=1`,signal),read<Doc>(`/globals/website-settings?locale=${locale}&draft=false&depth=1`,signal)]):[undefined,undefined];
    if(!signal.aborted)setData({items:rows.flat(),settings,publishedSettings});
  }
  load().catch(e=>{if(!signal.aborted)setError(e instanceof Error?e.message:'Content could not be loaded.')});
  return()=>controller.abort();
 },[active,locale,section,refresh]);
 function mayLeave(){
  if(!selected)return true;
  // Read the native, same-origin form marker synchronously. Do not guess
  // from whether a document is Draft; a saved draft is not an unsaved edit.
  let state:string|null=null;
  try{state=editorFrame.current?.contentDocument?.querySelector('[data-ahoc-editor-state]')?.getAttribute('data-ahoc-editor-state')??null}catch{/* fail safely */}
  if(state==='clean')return true;
  if(state==='dirty')return window.confirm('Leave this editor? Your unsaved changes will be lost. Save Draft first to keep them.');
  if(state==='saving'){window.alert('The editor is saving. Wait for it to finish before leaving.');return false;}
  return window.confirm('The editor is still loading or its edit status is unavailable. Leave anyway?');
 }
 function chooseSection(id:string){if(id===sectionId||!mayLeave())return;setSelected(null);setSectionId(id)}
 function chooseLocale(value:ContentLocale){if(value===locale||!mayLeave())return;setSelected(null);setLocale(value)}
 function edit(collection:ContentCollection,id:number|'create',label:string){
   const url=editorUrl(collection,id,locale);
   if(selected?.url===url)return;
   if(!mayLeave())return;
   setSelected({url,label});
 }
 return <section className="ahoc-content-manager" hidden={!active} aria-label="Content manager">
  <header className="ahoc-content-heading"><div><h2>Manage website content</h2><p>Choose a section to see existing content and edit the original records.</p></div><div><label>Content language <select aria-label="Content language" value={locale} onChange={e=>chooseLocale(e.target.value as ContentLocale)}><option value="en">English</option><option value="am">Amharic</option></select></label><button onClick={reload}>Refresh content</button><button ref={returnButtonRef} onClick={()=>{if(mayLeave()){setSelected(null);onClose()}}}>Back to studio</button></div></header>
  <div className="ahoc-content-grid">
   <nav aria-label="Content sections">{contentSections.map(s=><button key={s.id} aria-pressed={s.id===sectionId} onClick={()=>chooseSection(s.id)}>{s.label}</button>)}</nav>
   <div className="ahoc-content-list">
    <h3>{section.label}</h3><p>{section.description}</p>
    {section.collection&&['events','stories','spaces','artists','pages','media'].includes(section.collection)&&!section.pageSlug&&<button onClick={()=>edit(section.collection!,'create','Create '+section.label.toLowerCase())}>Create new</button>}
    {error&&<p role="alert">{error} <button onClick={reload}>Retry</button></p>}
    {!data&&!error&&<p role="status">Loading existing content…</p>}
    {data?.settings&&<div className="ahoc-content-card"><h4>Section settings & images</h4>{section.settings?.map(key=>{
       const val=data.settings![key];const image=imageFor(val);
       return <div className="ahoc-content-setting" key={key}>{image&&<img src={image} alt={contentLabel(key)}/>}<div><strong>{contentLabel(key)}</strong><p>{displayValue(val)}</p>{JSON.stringify(val)!==JSON.stringify(data.publishedSettings?.[key])&&<small>Published: {displayValue(data.publishedSettings?.[key])}</small>}</div></div>
    })}<button onClick={()=>edit('website-settings',0,'Homepage and features')}>Edit settings & images</button></div>}
    {data?.items.length===0&&<p>No existing records in this section.</p>}
    {data?.items.map(item=>{
      const image=imageFor(imageField(item.doc));
      return <article className="ahoc-content-card" key={item.collection+item.doc.id}>
       <div className="ahoc-content-card-top"><h4>{title(item)}</h4><span className="ahoc-content-status">{status(item)}</span></div>
       {image&&<img className="ahoc-content-thumbnail" src={image} alt={title(item)}/>}
       {item.doc.key&&<small>{item.doc.key}</small>}
       {item.doc.slug&&<small>{item.doc.slug}</small>}
       {summary(item)&&<p className="ahoc-content-value">{summary(item)}</p>}
       {item.collection==='site-copy'&&item.published&&item.published.value!==item.doc.value&&<p className="ahoc-content-published"><strong>Published text:</strong> {item.published.value??'Not set'}</p>}
       {item.collection==='events'&&<p>{displayValue(item.doc.startDate)} · {displayValue(item.doc.venue)}</p>}
       <button onClick={()=>edit(item.collection,item.doc.id,title(item))}>Edit {title(item)}</button>
      </article>
    })}
   </div>
   <div className="ahoc-content-edit">
    {selected?<><div className="ahoc-content-edit-heading"><strong>{selected.label}</strong><a href={selected.url} target="_blank" rel="noreferrer">Open full editor ↗</a><button onClick={()=>{if(mayLeave()){setSelected(null);reload()}}}>Close editor</button></div><p>Save Draft to keep changes private; Preview and Publish in the editor. Refresh content to update the list after saving.</p><iframe ref={editorFrame} key={selected.url} src={selected.url} title="Section record editor" /></>:<div className="ahoc-content-empty"><h3>Select a record to edit</h3><p>Your existing text, images, drafts and publishing controls are available here without the agent.</p></div>}
   </div>
  </div>
 </section>
}
