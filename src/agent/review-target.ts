/** Canonical route for the exact saved content revision that must be reviewed.
 * Separate from the visible navigation path, which may change inside the iframe. */
type PreviewTarget={collection:string;locale?:'en'|'am'};
type PreviewResult={draftTarget?:PreviewTarget;draft?:{slug?:unknown};textEdit?:{key?:unknown}};
const sectionRoutes:Record<string,string>={spaces:'/spaces',artists:'/artists',calendar:'/whats-on',stories:'/news',about:'/about',visit:'/visit',programs:'/programs',library:'/library',shop:'/shop',contact:'/contact',support:'/support'};
export function contentReviewPath(result?:PreviewResult):string|null{
 const target=result?.draftTarget;if(!target)return null;
 const root=target.locale==='am'?'/am':'/en';
 const slug=result?.draft?.slug;
 const key=result?.textEdit?.key;
 const detail=typeof slug==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(slug)?'/'+slug:null;
 if(target.collection==='events'||target.collection==='stories')return detail?root+(target.collection==='events'?'/whats-on':'/news')+detail:null;
 if(target.collection==='site-copy')return typeof key==='string'?root+(sectionRoutes[key.split('.')[0]??'']??''):null;
 if(target.collection==='website-settings')return root;
 return null;
}
export function normalizeReviewPath(value:string|null|undefined):string|null{
 if(value==='/coming-soon')return value;
 if(!value||!/^\/(en|am)(?:\/[a-z0-9][a-z0-9-]*){0,2}\/?$/.test(value))return null;
 return value.replace(/\/$/,'');
}
export function matchesReviewTarget(actual:string|null|undefined,expected:string|null|undefined,marker:string|null|undefined,jobId:string|null|undefined){
 const target=normalizeReviewPath(expected);
 return Boolean(jobId&&marker===jobId&&target&&normalizeReviewPath(actual)===target);
}
