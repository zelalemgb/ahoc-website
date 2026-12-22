import 'server-only';
import { getPayload } from 'payload';
import config from '@payload-config';
import {pageContext,targetLabels,type VisibleText,type Grounding} from './grounding';

/** Actual published page content, semantic labels and active draft context. */
export async function editorialContext(prompt:string,activePage?:string,previousText?:{key:string;locale:'en'|'am';value:string}){
 const p=await getPayload({config});
 const page=pageContext(activePage);
 const settings=await p.findGlobal({slug:'website-settings',draft:false,depth:0,overrideAccess:true});
 const now=new Date().toISOString();
 const onView=await p.find({collection:'events',locale:'all',draft:false,where:{and:[{_status:{equals:'published'}},{startDate:{less_than_equal:now}},{endDate:{greater_than_equal:now}}]},sort:'startDate',limit:1,depth:0,overrideAccess:true,trash:false});
 const upcoming=onView.docs.length?null:await p.find({collection:'events',locale:'all',draft:false,where:{and:[{_status:{equals:'published'}},{startDate:{greater_than:now}}]},sort:'startDate',limit:1,depth:0,overrideAccess:true,trash:false});
 const event=onView.docs[0]??upcoming?.docs[0];
 const featuredEvent=event?{id:event.id,title:event.title,slug:event.slug,summary:event.summary}:null;
 const copies=await p.find({collection:'site-copy',locale:'all',draft:false,where:{_status:{equals:'published'}},limit:500,depth:0,overrideAccess:true});
 const words=prompt.toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>2&&!['change','replace','update','the','text','please','make','with','this','that'].includes(w)).slice(0,16);
 const records:VisibleText[]=copies.docs.map(d=>{
   const value=(typeof d.value==='string'?{en:d.value}:d.value??{}) as VisibleText['value'];
   const key=d.key;
   if(previousText?.key===key)value[previousText.locale]=previousText.value;
   const label=targetLabels[key]??key.split('.').slice(1).join(' / ').replace(/([a-z])([A-Z])/g,'$1 $2');
   const visible=!(key.startsWith('home.featured.empty')&&featuredEvent)&&!(key.startsWith('home.featured')&&settings.showHero===false);
   return {key,label,value,visible};
 });
 const heroRequested=/\b(hero|headline|home\s*page)\b/i.test(prompt);
 const ranked=records.map(r=>({r,score:(r.key.startsWith(page.section+'.')?10:0)+(heroRequested&&r.key.startsWith('home.featured')?100:0)+(previousText?.key===r.key?150:0)+words.reduce((n,w)=>n+(r.label.toLowerCase().includes(w)?8:0)+(r.key.toLowerCase().includes(w)?5:0)+(JSON.stringify(r.value).toLowerCase().includes(w)?4:0),0)})).sort((a,b)=>b.score-a.score);
 // Ensure each visible section on the selected page is represented, along with relevant matches.
 const selected=ranked.slice(0,36).map(a=>a.r);
 const media=/(image|hero|photo|picture|poster|portrait|ገጽ|ምስል)/i.test(prompt)?(await p.find({collection:'media',locale:'en',limit:30,depth:0,trash:false,overrideAccess:true})).docs.map(m=>({id:m.id,name:m.filename,alt:m.alt})):undefined;
 const grounded:Grounding={page,featuredEvent,visibleText:records,settings:{showHero:settings.showHero,showHomeEvents:settings.showHomeEvents,showStatement:settings.showStatement,showHomeSpaces:settings.showHomeSpaces,showVisit:settings.showVisit,showEventsNav:settings.showEventsNav,showSpacesNav:settings.showSpacesNav,showArtistsNav:settings.showArtistsNav,showAboutNav:settings.showAboutNav,showStoriesNavigation:settings.showStoriesNavigation,heroHeight:settings.heroHeight,heroCardPosition:settings.heroCardPosition,heroImageFit:settings.heroImageFit,homeSectionOrder:settings.homeSectionOrder,homepageHeroId:settings.homepageHero,statementImageId:settings.statementImage}};
 const compact=JSON.stringify({...grounded,visibleText:selected.map(r=>({...r,value:{en:r.value.en?.slice(0,500),am:r.value.am?.slice(0,500)}})),media});
 return {grounded,context:compact};
}
