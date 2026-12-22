import 'server-only';
import { getPayload } from 'payload';
import config from '@payload-config';

/** Small task-specific context from published editorial records only. */
export async function editorialContext(prompt:string){
 const p=await getPayload({config});
 const settings=await p.findGlobal({slug:'website-settings',draft:false,depth:0,overrideAccess:true});
 const keywords=prompt.toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>2).slice(0,12);
 const copies=await p.find({collection:'site-copy',locale:'all',draft:false,where:{_status:{equals:'published'}},limit:200,depth:0,overrideAccess:true});
 const ranked=copies.docs.map(d=>({d,score:keywords.reduce((n,w)=>n+(d.key.toLowerCase().includes(w)?5:JSON.stringify(d.value??'').toLowerCase().includes(w)?1:0),0)+(d.key.startsWith('home.featured')?1:0)})).sort((a,b)=>b.score-a.score).slice(0,12).map(({d})=>({key:d.key,value:d.value}));
 const media=/(image|hero|photo|picture|poster|portrait|ገጽ|ምስል)/i.test(prompt)?(await p.find({collection:'media',locale:'en',limit:30,depth:0,trash:false,overrideAccess:true})).docs.map(m=>({id:m.id,name:m.filename,alt:m.alt})):undefined;
 return JSON.stringify({settings:{showHero:settings.showHero,showHomeEvents:settings.showHomeEvents,showStatement:settings.showStatement,showHomeSpaces:settings.showHomeSpaces,showVisit:settings.showVisit,showEventsNav:settings.showEventsNav,showSpacesNav:settings.showSpacesNav,showArtistsNav:settings.showArtistsNav,showAboutNav:settings.showAboutNav,showStoriesNavigation:settings.showStoriesNavigation,heroHeight:settings.heroHeight,heroCardPosition:settings.heroCardPosition,heroImageFit:settings.heroImageFit,homeSectionOrder:settings.homeSectionOrder,homepageHeroId:settings.homepageHero,statementImageId:settings.statementImage},relevantText:ranked,media}).slice(0,12000);
}
