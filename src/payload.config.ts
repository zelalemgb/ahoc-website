import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { cloudStoragePlugin } from '@payloadcms/plugin-cloud-storage';
import { buildConfig, type CollectionConfig, type GlobalConfig, type Access, type Field } from 'payload';
import sharp from 'sharp';
import { databaseMediaAdapter } from './cms/media-storage';
import {manualPreview} from './cms/manual-preview';

const dirname=path.dirname(fileURLToPath(import.meta.url));
const roles=['owner','publisher','editor'] as const;
const canEdit:Access=({req})=>Boolean(req.user && roles.includes((req.user as unknown as {role: typeof roles[number]}).role));
const owner:Access=({req})=>(req.user as {role?:string}|null)?.role==='owner';
const stageRead:Access=({req})=>Boolean(req.user);
const publisher= (user: unknown) => ['owner','publisher'].includes((user as {role?:string}|undefined)?.role??'');
const canUpdate:Access=({req})=>publisher(req.user) || (req.user?{_status:{not_equals:'published'}}:false);
const trashAccess:Access=({req,data})=>publisher(req.user) && Boolean(data && Object.hasOwn(data,'deletedAt'));
const contentHooks:NonNullable<CollectionConfig['hooks']> = {beforeChange:[({data, req})=>{
  if(data._status==='published' && !publisher(req.user)) throw new Error('A publisher must publish a document.');
  return data;
}]};
const title:Field={name:'title',type:'text',localized:true,required:true};
const slug:Field={name:'slug',type:'text',required:true,unique:true,validate:(value:unknown)=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(value)||'Use lowercase letters, numbers and hyphens only.'};
const upload=(name:string):Field=>({name,type:'upload',relationTo:'media'});
const versions={drafts:true,maxPerDoc:20};
const users:CollectionConfig={
 slug:'users',auth:{maxLoginAttempts:5,lockTime:10*60*1000},admin:{useAsTitle:'email'},
 access:{create:owner,read:({req})=>owner({req})|| (req.user?{id:{equals:req.user.id}}:false),update:owner,delete:()=>false},
 fields:[{name:'name',type:'text'},{name:'role',type:'select',options:['owner','publisher','editor'],defaultValue:'editor',required:true,access:{update:({req})=>(req.user as {role?:string}|null)?.role==='owner'}}],
};
const media:CollectionConfig={slug:'media',trash:true,admin:{description:'Replace published images by uploading a new asset and selecting it in the document draft. Existing file bytes are immutable.'},hooks:{beforeChange:[({data,originalDoc,operation,req})=>{
  if(operation==='update'&&(req.file||(data.filename!==undefined&&originalDoc?.filename!==data.filename)))throw new Error('Upload a new asset to replace this image. Existing file bytes are immutable.');
  return data;
}]},upload:{mimeTypes:['image/jpeg','image/png','image/webp'],disableLocalStorage:true},access:{read:stageRead,create:canEdit,update:canEdit,delete:trashAccess},fields:[{name:'alt',type:'text',localized:true,required:true},{name:'sourceKey',type:'text',unique:true,admin:{hidden:true},access:{update:()=>false}}]};
const events:CollectionConfig={
 slug:'events',trash:true,admin:{useAsTitle:'title',preview:manualPreview('events')},versions,access:{read:stageRead,create:canEdit,update:canUpdate,delete:trashAccess},hooks:{beforeChange:[...(contentHooks.beforeChange??[]),({data,originalDoc})=>{
  if(data._status==='published'){
    const start=Date.parse(data.startDate??originalDoc?.startDate??'');
    const end=Date.parse(data.endDate??originalDoc?.endDate??'');
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw new Error('The end of the event must be after its start.');
  }
  return data;
 }]},
 fields:[title,slug,{name:'category',type:'select',options:['exhibition','screening','performance','talk','workshop'],required:true},
 {name:'startDate',type:'date',required:true,admin:{date:{pickerAppearance:'dayAndTime'}}},{name:'endDate',type:'date',required:true,admin:{date:{pickerAppearance:'dayAndTime'}}},
 {name:'venue',type:'text',localized:true},{name:'summary',type:'textarea',localized:true},{name:'body',type:'richText',localized:true},upload('heroImage')],
};
const stories:CollectionConfig={slug:'stories',trash:true,admin:{useAsTitle:'title',preview:manualPreview('stories')},versions,access:{read:stageRead,create:canEdit,update:canUpdate,delete:trashAccess},hooks:contentHooks,
 fields:[title,slug,{name:'publishedAt',type:'date',required:true,admin:{date:{pickerAppearance:'dayAndTime'}}},{name:'excerpt',type:'textarea',localized:true},{name:'body',type:'richText',localized:true},upload('coverImage')]};
const artists:CollectionConfig={slug:'artists',trash:true,admin:{useAsTitle:'title',preview:manualPreview('artists')},versions,access:{read:stageRead,create:canEdit,update:canUpdate,delete:trashAccess},hooks:contentHooks,fields:[title,slug,{name:'position',type:'number',defaultValue:100},{name:'bio',type:'richText',localized:true},upload('portrait')]};
const spaces:CollectionConfig={
 slug:'spaces',trash:true,admin:{useAsTitle:'title',defaultColumns:['title','position','showOnHome','_status'],preview:manualPreview('spaces')},versions,
 access:{read:stageRead,create:canEdit,update:canUpdate,delete:trashAccess},hooks:contentHooks,
 fields:[title,slug,{name:'position',type:'number',defaultValue:100},{name:'description',type:'textarea',localized:true},{name:'amharicLabel',type:'text'},
 {name:'caption',type:'text',localized:true},upload('image'),{name:'showOnHome',type:'checkbox',defaultValue:true}]
};
const pages:CollectionConfig={
 slug:'pages',trash:true,admin:{useAsTitle:'title',defaultColumns:['title','slug','showInNavigation','_status'],preview:manualPreview('pages')},versions,
 access:{read:stageRead,create:canEdit,update:canUpdate,delete:trashAccess},hooks:contentHooks,
 fields:[title,slug,{name:'eyebrow',type:'text',localized:true},{name:'body',type:'richText',localized:true},upload('heroImage'),
 {name:'showInNavigation',type:'checkbox',defaultValue:false},{name:'navigationLabel',type:'text',localized:true}]
};
const siteCopy:CollectionConfig={
 slug:'site-copy',labels:{singular:'Site text',plural:'Site text'},admin:{useAsTitle:'key',defaultColumns:['key','section','value','_status'],preview:manualPreview('site-copy'),description:'Save Draft preserves a private revision. Preview shows the saved draft; Publish updates the website.'},versions,
 access:{read:stageRead,create:owner,update:canUpdate,delete:()=>false},hooks:contentHooks,
 fields:[{name:'key',type:'text',required:true,unique:true,admin:{readOnly:true},access:{update:()=>false}},
 {name:'section',type:'text',admin:{readOnly:true}},
 {name:'value',type:'textarea',localized:true,admin:{description:'Edit English or Amharic. Leave blank to remove the text. For the mission headline, <gold>…</gold> marks the highlighted phrase.'},
 validate:(v:unknown)=>v==null||typeof v==='string'&&v.length<=10000&&!/[{}]/.test(v)&&!/<(?!\/?gold>)/.test(v)&&(v.match(/<gold>/g)?.length??0)===(v.match(/<\/gold>/g)?.length??0)||'Only plain text and balanced <gold>…</gold> highlights are supported.'}]
};
const urlField=(name:string,label:string):Field=>({name,label,type:'text',defaultValue:'#',validate:(v:unknown)=>!v||v==='#'||typeof v==='string'&&/^https:\/\//.test(v)||'Use a valid HTTPS link or #.'});
const siteSettings:GlobalConfig={slug:'website-settings',label:'Homepage and features',admin:{preview:manualPreview('website-settings'),description:'Save Draft preserves changes privately. Preview the saved draft or Publish to update the website.'},access:{read:stageRead,update:({req})=>publisher(req.user)},versions:{drafts:true,max:20},fields:[
 {name:'contentInitialized',type:'checkbox',defaultValue:false,admin:{hidden:true},access:{update:()=>false}},
 upload('homepageHero'),upload('statementImage'),upload('websiteLogo'),
 {name:'showHero',label:'Show homepage hero',type:'checkbox',defaultValue:true},
 {name:'heroHeight',label:'Hero height',type:'select',options:['compact','standard','tall'],defaultValue:'standard'},
 {name:'heroCardPosition',label:'Hero card position',type:'select',options:['left','right'],defaultValue:'left'},
 {name:'heroImageFit',label:'Hero image crop',type:'select',options:['cover','contain'],defaultValue:'cover'},
 {name:'homeSectionOrder',label:'Homepage section order',type:'select',options:['standard','mission-first','spaces-first'],defaultValue:'standard'},
 {name:'showHomeEvents',label:'Show homepage events',type:'checkbox',defaultValue:true},
 {name:'showStatement',label:'Show mission statement',type:'checkbox',defaultValue:true},
 {name:'showHomeSpaces',label:'Show homepage spaces',type:'checkbox',defaultValue:true},
 {name:'showVisit',label:'Show visitor information band',type:'checkbox',defaultValue:true},
 {name:'showEventsNav',label:'Show events navigation',type:'checkbox',defaultValue:true},
 {name:'showSpacesNav',label:'Show spaces navigation',type:'checkbox',defaultValue:true},
 {name:'showArtistsNav',label:'Show artists navigation',type:'checkbox',defaultValue:true},
 {name:'showAboutNav',label:'Show about navigation',type:'checkbox',defaultValue:true},
 {name:'showStoriesNavigation',label:'Show Stories link',type:'checkbox',defaultValue:false},
 urlField('instagramUrl','Instagram profile'),urlField('facebookUrl','Facebook profile'),urlField('youtubeUrl','YouTube channel'),urlField('palaceMuseumUrl','Palace Museum admission information')
]};
// Native forms report their own dirty state to the section manager. Keep the
// existing native data model, save/preview/version actions and access rules.
const embeddedStateComponent='/cms/EmbeddedEditorState#EmbeddedEditorState';
const withSectionState=(collection:CollectionConfig):CollectionConfig=>({
 ...collection,admin:{...collection.admin,components:{...collection.admin?.components,edit:{...collection.admin?.components?.edit,beforeDocumentControls:[...(collection.admin?.components?.edit?.beforeDocumentControls??[]),embeddedStateComponent]}}}
});
const settingsWithSectionState:GlobalConfig={
 ...siteSettings,admin:{...siteSettings.admin,components:{...siteSettings.admin?.components,elements:{...siteSettings.admin?.components?.elements,beforeDocumentControls:[...(siteSettings.admin?.components?.elements?.beforeDocumentControls??[]),embeddedStateComponent]}}}
};
const dbURL=(process.env.AHOC_STAFF_STAGE_LOCK==='true'?(process.env.AHOC_CMS_DATABASE_URL||process.env.DATABASE_URL):undefined)||'postgres://placeholder:placeholder@localhost:5432/placeholder';
export default buildConfig({
 routes:{admin:'/cms',api:'/api/cms'},
 admin:{user:'users',importMap:{baseDir:dirname,importMapFile:path.resolve(dirname,'app/(payload)/cms/importMap.js')},meta:{titleSuffix:' · AHOC Staff',robots:'noindex, nofollow'},
 components:{beforeDashboard:['/cms/Workspace#Workspace'],beforeLogin:['/cms/StaffLoginBrand#StaffLoginBrand'],afterLogin:['/cms/StaffLoginBrand#StaffLoginFooter']}},
 collections:[users,...[events,stories,artists,spaces,pages,media,siteCopy].map(withSectionState)],globals:[settingsWithSectionState],
 localization:{locales:[{label:'English',code:'en'},{label:'Amharic',code:'am'}],defaultLocale:'en',fallback:true},
 editor:lexicalEditor(),sharp,
 secret:process.env.PAYLOAD_SECRET||process.env.AHOC_ADMIN_SESSION_SECRET||'',
 db:postgresAdapter({pool:{connectionString:dbURL,max:5},push:false,migrationDir:path.resolve(dirname,'migrations')}),
 typescript:{outputFile:path.resolve(dirname,'payload-types.ts')},
 upload:{limits:{fileSize:3*1024*1024}},
 plugins:[cloudStoragePlugin({collections:{media:{adapter:databaseMediaAdapter,disableLocalStorage:true}}})],
 onInit:async(payload)=>{
   if(process.env.AHOC_STAFF_STAGE_LOCK!=='true'||!process.env.AHOC_ADMIN_DEMO_PASSWORD||!process.env.AHOC_ADMIN_SESSION_SECRET) return;
   const count=await payload.count({collection:'users',overrideAccess:true});
   if(count.totalDocs===0) await payload.create({collection:'users',data:{email:'preview@ahoc.local',password:process.env.AHOC_ADMIN_DEMO_PASSWORD,role:'publisher',name:'AHOC preview'},overrideAccess:true});
 }
});
