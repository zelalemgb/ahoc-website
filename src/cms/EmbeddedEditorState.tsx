'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useDocumentInfo,useLocale,useTranslation,useFormBackgroundProcessing,useFormInitializing,useFormModified,useFormProcessing} from '@payloadcms/ui';

/** Native Payload save/permission/revision state is authoritative.
 * The marker exposes only route identity and UI state to the same-origin
 * section host; it never contains form values, credentials or API results. */
export function EmbeddedEditorState(){
 const modified=useFormModified();
 const processing=useFormProcessing();
 const initializing=useFormInitializing();
 const background=useFormBackgroundProcessing();
 const {id,data,collectionSlug,unpublishedVersionCount,versionCount,hasPublishedDoc,lastUpdateTime}=useDocumentInfo();
 const {code:locale}=useLocale();
 const {t}=useTranslation();
 const marker=useRef<HTMLSpanElement>(null);
 const [reverting,setReverting]=useState(false);
 const confirmedRevert=useRef(false);
 const [refreshing,setRefreshing]=useState(false);
 const createClick=useRef(false),sawProcessing=useRef(false);
 const dataId=data?.id;
 const validId=(value:unknown)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>0||typeof value==='string'&&/^[1-9][0-9]*$/.test(value);
 const createdId=validId(dataId)?String(dataId):null;
 const canonicalId=validId(id)?String(id):null;
 const createPath=collectionSlug?'/cms/collections/'+encodeURIComponent(collectionSlug)+'/create':null;
 const createSucceeded=!!(createPath&&!canonicalId&&createdId);
 const state=processing||background||reverting||refreshing||createSucceeded?'saving':initializing?'loading':modified?'dirty':'clean';

 // Native onSave sets document data only on success. If the create form is
 // still mounted, move to that exact saved record (not another blank create
 // form). A full navigation also clears any stale native create state.
 useLayoutEffect(()=>{
  if(!createSucceeded||!collectionSlug||!createdId||window.location.pathname!==createPath)return;
  window.location.replace('/cms/collections/'+encodeURIComponent(collectionSlug)+'/'+createdId+'?locale='+encodeURIComponent(locale));
 },[createSucceeded,createdId,collectionSlug,createPath,locale]);

 // Revert is native: Payload's status control completes a server write then
 // fires resetForm asynchronously. Refresh only after confirmed native
 // success (unpublished versions reduced to zero), never on cancel or error.
 useLayoutEffect(()=>{
  if(!confirmedRevert.current||!hasPublishedDoc||unpublishedVersionCount!==0)return;
  setRefreshing(true);
  window.location.reload();
 },[hasPublishedDoc,unpublishedVersionCount]);

 // Synchronously guard a repeated native Save Draft click (including the
 // keyboard shortcut, which clicks the same button) during create. A failed
 // request may be retried after native processing actually finishes.
 useLayoutEffect(()=>{
  if(processing)sawProcessing.current=true;
  else if(sawProcessing.current&&!createSucceeded){
   createClick.current=false;sawProcessing.current=false;
  }
 },[processing,createSucceeded]);
 useEffect(()=>{
  let check:ReturnType<typeof setTimeout>|undefined;
  const onClick=(e:MouseEvent)=>{
   const target=e.target instanceof Element?e.target:null;
   if(!target)return;
   const save=target.closest<HTMLButtonElement>('#action-save-draft');
   if(save&&createPath===window.location.pathname&&!save.disabled){
    if(createClick.current||createSucceeded){e.preventDefault();e.stopImmediatePropagation();return;}
    createClick.current=true;
   }
   const confirm=target.closest('#confirm-action');
   const heading=confirm?.closest('.confirmation-modal')?.querySelector('h1')?.textContent?.trim();
   if(confirm&&heading===t('version:confirmRevertToSaved')&&hasPublishedDoc&&unpublishedVersionCount>0){
    confirmedRevert.current=true;
    setReverting(true);
    // Native modal revert uses its own request, not useFormProcessing.
    if(marker.current)marker.current.dataset.ahocEditorState='saving';
   }
  };
  const observer=new MutationObserver(()=>{
   if(!confirmedRevert.current||document.querySelector('.confirmation-modal'))return;
   if(check)clearTimeout(check);
   // Allow the native state updates (success) to commit before handling
   // a dismissed/error modal. The success effect above navigates first.
   check=setTimeout(()=>{
    if(confirmedRevert.current&&!document.querySelector('.confirmation-modal')){
     confirmedRevert.current=false;setReverting(false);
    }
   },100);
  });
  document.addEventListener('click',onClick,true);
  observer.observe(document.body,{childList:true,subtree:true});
  return()=>{document.removeEventListener('click',onClick,true);observer.disconnect();if(check)clearTimeout(check)};
 },[createPath,createSucceeded,hasPublishedDoc,unpublishedVersionCount,t]);

 return <span ref={marker} hidden data-ahoc-editor-state={state} data-ahoc-editor-record-id={canonicalId??undefined} data-ahoc-editor-collection={collectionSlug??undefined} data-ahoc-editor-locale={locale} data-ahoc-editor-revision={String(versionCount)+':'+String(lastUpdateTime??'')} aria-hidden="true"/>;
}
