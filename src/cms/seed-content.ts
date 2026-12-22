/** Idempotent one-time import of the original public site into isolated staging. */
import path from 'node:path';
import { getPayload } from 'payload';
import config from '../payload.config';
import en from '../messages/en.json';
import am from '../messages/am.json';
import { ARTISTS } from '../lib/artists';

if(process.env.AHOC_STAFF_STAGE_LOCK!=='true')throw new Error('Refusing to seed outside isolated staging');
if(!process.env.AHOC_CMS_DATABASE_URL&&!process.env.DATABASE_URL)throw new Error('Staging DB missing');
const p=await getPayload({config});
const published=await p.findGlobal({slug:'website-settings',draft:false,depth:0,overrideAccess:true});
if(published.contentInitialized){
  console.log('AHOC site content already initialized; preserving staff edits and removals.');
}else{
 const actors=await p.find({collection:'users',where:{role:{in:['owner','publisher']}},limit:1,overrideAccess:true});
 const actor=actors.docs[0];if(!actor)throw new Error('No publisher available for the site seed');
 const mediaAssets=[
   ['hero-exterior.jpg','AHOC exterior and terrace'],['hero.jpg','Existing AHOC hero photograph'],['statement.jpg','AHOC mission section photograph'],
   ['space-gallery.jpg','AHOC gallery'],['space-audiovisual.jpg','AHOC auditorium'],
   ['space-library.jpg','AHOC library and gift shop'],['space-cafe.jpg','AHOC café and bar']
 ] as const;
 const media:Record<string,number>={};
 for(const [filename,alt] of mediaAssets){
   const existing=await p.find({collection:'media',where:{sourceKey:{equals:'original-site/'+filename}},trash:true,limit:1,overrideAccess:true});
   if(existing.docs[0]){media[filename]=existing.docs[0].id;continue;}
   const doc=await p.create({collection:'media',data:{alt,sourceKey:'original-site/'+filename},filePath:path.resolve('public/images',filename),user:actor,overrideAccess:true});
   media[filename]=doc.id;
 }
 const rows=[
   ['gallery','space-gallery.jpg','ጋለሪ'],['auditorium','space-audiovisual.jpg','አዳራሽ'],
   ['library','space-library.jpg','ቤተ-መጻሕፍትና የስጦታ ሱቅ'],['cafe','space-cafe.jpg','ካፌና ባር']
 ] as const;
 for(const [index,[slug,filename,amLabel]] of rows.entries()){
   const hit=await p.find({collection:'spaces',where:{slug:{equals:slug}},trash:true,limit:1,overrideAccess:true});
   if(hit.docs.length)continue;
   const d=await p.create({collection:'spaces',locale:'en',draft:false,user:actor,overrideAccess:true,data:{
     title:en.home.spaces.items[slug],slug,position:index+1,description:en.spaces.items[slug],amharicLabel:amLabel,
     caption:slug==='cafe'?en.home.spaces.caption.cafe:undefined,image:media[filename],showOnHome:true,_status:'published'
   }});
   await p.update({collection:'spaces',id:d.id,locale:'am',draft:false,user:actor,overrideAccess:true,data:{title:am.home.spaces.items[slug],description:am.spaces.items[slug],caption:slug==='cafe'?am.home.spaces.caption.cafe:undefined,_status:'published'}});
 }
 for(const [index,name] of ARTISTS.entries()){
   const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-');
   const hit=await p.find({collection:'artists',where:{slug:{equals:slug}},trash:true,limit:1,overrideAccess:true});
   if(hit.docs.length)continue;
   const d=await p.create({collection:'artists',locale:'en',draft:false,user:actor,overrideAccess:true,data:{title:name,slug,position:index+1,_status:'published'}});
   await p.update({collection:'artists',id:d.id,locale:'am',draft:false,user:actor,overrideAccess:true,data:{title:name,_status:'published'}});
 }
 const comingSoon=(text:string)=>({root:{type:'root',direction:null,format:'' as const,indent:0,version:1,children:[{type:'paragraph',direction:null,format:'',indent:0,version:1,children:[{type:'text',format:0,detail:0,mode:'normal',style:'',text,version:1}]}]}});
 const pages=[
   ['about','About','Addis House of Culture','Addis House of Culture'],
   ['contact','Get in touch',en.nav.contact,am.nav.contact],['library','Library & Publications',en.nav.library,am.nav.library],
   ['programs','Programming',en.nav.programs,am.nav.programs],['shop','Book & Gift Shop',en.nav.shop,am.nav.shop],
   ['support','Get involved',en.nav.workWithUs,am.nav.workWithUs],['visit','Plan your visit',en.nav.visit,am.nav.visit]
 ] as const;
 for(const [slug,eyebrow,titleEn,titleAm] of pages){
   const hit=await p.find({collection:'pages',where:{slug:{equals:slug}},trash:true,limit:1,overrideAccess:true});
   if(hit.docs.length)continue;
   const d=await p.create({collection:'pages',locale:'en',draft:false,user:actor,overrideAccess:true,data:{slug,eyebrow,title:titleEn,body:comingSoon(en.common.comingSoon),_status:'published'}});
   await p.update({collection:'pages',id:d.id,locale:'am',draft:false,user:actor,overrideAccess:true,data:{eyebrow,title:titleAm,body:comingSoon(am.common.comingSoon),_status:'published'}});
 }
 const leaf=(o:Record<string,unknown>,prefix=''):Array<[string,string]>=>Object.entries(o).flatMap(([k,v])=>{
  const key=prefix?prefix+'.'+k:k;
  return typeof v==='string'?[[key,v]]:v&&typeof v==='object'?leaf(v as Record<string,unknown>,key):[];
 });
 const amMap=new Map(leaf(am));
 const all=leaf(en).filter(([key])=>key!=='search.count'&&!key.startsWith('home.spaces.items.')&&!key.startsWith('home.spaces.caption.')&&!key.startsWith('spaces.items.'));
 const existing=await p.find({collection:'site-copy',limit:500,overrideAccess:true,draft:true});
 const seen=new Set(existing.docs.map(d=>d.key));
 // Bounded batches: seed page copy, labels, descriptions and both locales, without replacing existing authored content.
 for(let i=0;i<all.length;i+=3)await Promise.all(all.slice(i,i+3).filter(([key])=>!seen.has(key)).map(async ([key,value])=>{
   const doc=await p.create({collection:'site-copy',locale:'en',draft:false,user:actor,overrideAccess:true,data:{key,section:key.split('.')[0],value,_status:'published'}});
   await p.update({collection:'site-copy',id:doc.id,locale:'am',draft:false,user:actor,overrideAccess:true,data:{value:amMap.get(key)??value,_status:'published'}});
 }));
 await p.updateGlobal({slug:'website-settings',draft:false,user:actor,overrideAccess:true,data:{
   ...(published.homepageHero?{}:{homepageHero:media['hero-exterior.jpg']}),
   ...(published.statementImage?{}:{statementImage:media['statement.jpg']}),
   contentInitialized:true,_status:'published'
 }});
 console.log('AHOC original content imported:',mediaAssets.length,'images;',rows.length,'spaces;',ARTISTS.length,'artists;',pages.length,'pages;',all.length,'bilingual site text keys.');
}
await p.destroy();
