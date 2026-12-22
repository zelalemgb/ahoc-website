import type { GeneratePreviewURL } from 'payload';
export type PreviewCollection='events'|'stories'|'website-settings'|'site-copy'|'artists'|'spaces'|'pages';
export const MANUAL_PREVIEW_HEADER='x-ahoc-manual-preview';
export const MANUAL_PREVIEW_PARAM='ahocDraft';
export const previewCollections=['events','stories','website-settings','site-copy','artists','spaces','pages'] as const;
export function parseManualPreview(value:string|null){
 const match=value?.match(/^(events|stories|website-settings|site-copy|artists|spaces|pages):(\d+):(en|am)$/);
 if(!match)return null;
 const collection=match[1] as PreviewCollection,id=Number(match[2]),locale=match[3] as 'en'|'am';
 if(!Number.isSafeInteger(id)|| (collection==='website-settings'?id!==0:id<1))return null;
 return {collection,id,locale};
}
const routeForSection:Record<string,string>={calendar:'whats-on',stories:'news',news:'news',artists:'artists',spaces:'spaces',about:'about',visit:'visit',contact:'contact',support:'support',programs:'programs',library:'library',shop:'shop',search:'search'};
export const manualPreview=(collection:PreviewCollection):GeneratePreviewURL=>(doc,{locale})=>{
 const lang=locale==='am'?'am':'en';
 const id=collection==='website-settings'?0:Number(doc.id);
 if(!Number.isSafeInteger(id)||(collection!=='website-settings'&&id<1))return null;
 const slug=typeof doc.slug==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(doc.slug)?doc.slug:'';
 let page='';
 if(collection==='events')page='whats-on'+(slug?'/'+slug:'');
 if(collection==='stories')page='news'+(slug?'/'+slug:'');
 if(collection==='artists'||collection==='spaces')page=collection;
 if(collection==='pages')page=['about','contact','library','programs','shop','support','visit'].includes(slug)?slug:slug?'p/'+slug:'';
 if(collection==='site-copy')page=routeForSection[String(doc.key??'').split('.')[0]??'']??'';
 return '/'+lang+(page?'/'+page:'')+'?'+MANUAL_PREVIEW_PARAM+'='+encodeURIComponent(collection+':'+id+':'+lang);
};
