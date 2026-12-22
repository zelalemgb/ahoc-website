import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { cloudStoragePlugin } from '@payloadcms/plugin-cloud-storage';
import { buildConfig, type CollectionConfig, type GlobalConfig, type Access, type Field } from 'payload';
import sharp from 'sharp';
import { databaseMediaAdapter } from './cms/media-storage';

const dirname=path.dirname(fileURLToPath(import.meta.url));
const roles=['owner','publisher','editor'] as const;
const canEdit:Access=({req})=>Boolean(req.user && roles.includes((req.user as unknown as {role: typeof roles[number]}).role));
const owner:Access=({req})=>(req.user as {role?:string}|null)?.role==='owner';
const stageRead:Access=({req})=>Boolean(req.user);
const publisher= (user: unknown) => ['owner','publisher'].includes((user as {role?:string}|undefined)?.role??'');
const canUpdate:Access=({req})=>publisher(req.user) || (req.user?{_status:{not_equals:'published'}}:false);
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
const media:CollectionConfig={slug:'media',upload:{mimeTypes:['image/jpeg','image/png','image/webp'],disableLocalStorage:true},access:{read:stageRead,create:canEdit,update:canEdit,delete:()=>false},fields:[{name:'alt',type:'text',localized:true,required:true}]};
const events:CollectionConfig={
 slug:'events',admin:{useAsTitle:'title'},versions,access:{read:stageRead,create:canEdit,update:canUpdate,delete:()=>false},hooks:contentHooks,
 fields:[title,slug,{name:'category',type:'select',options:['exhibition','screening','performance','talk','workshop'],required:true},
 {name:'startDate',type:'date',required:true,admin:{date:{pickerAppearance:'dayAndTime'}}},{name:'endDate',type:'date',required:true,admin:{date:{pickerAppearance:'dayAndTime'}}},
 {name:'venue',type:'text',localized:true},{name:'summary',type:'textarea',localized:true},{name:'body',type:'richText',localized:true},upload('heroImage')],
};
const stories:CollectionConfig={slug:'stories',admin:{useAsTitle:'title'},versions,access:{read:stageRead,create:canEdit,update:canUpdate,delete:()=>false},hooks:contentHooks,
 fields:[title,slug,{name:'publishedAt',type:'date',required:true,admin:{date:{pickerAppearance:'dayAndTime'}}},{name:'excerpt',type:'textarea',localized:true},{name:'body',type:'richText',localized:true},upload('coverImage')]};
const artists:CollectionConfig={slug:'artists',admin:{useAsTitle:'title'},versions,access:{read:stageRead,create:canEdit,update:canUpdate,delete:()=>false},hooks:contentHooks,fields:[title,slug,{name:'bio',type:'richText',localized:true},upload('portrait')]};
const siteSettings:GlobalConfig={slug:'website-settings',label:'Homepage and features',access:{read:stageRead,update:({req})=>publisher(req.user)},versions:{drafts:true,max:20},fields:[upload('homepageHero'),{name:'showHomeEvents',label:'Show homepage events',type:'checkbox',defaultValue:true},{name:'showHomeSpaces',label:'Show homepage spaces',type:'checkbox',defaultValue:true},{name:'showStoriesNavigation',label:'Show Stories link',type:'checkbox',defaultValue:false}]};
const dbURL=(process.env.AHOC_STAFF_STAGE_LOCK==='true'?(process.env.AHOC_CMS_DATABASE_URL||process.env.DATABASE_URL):undefined)||'postgres://placeholder:placeholder@localhost:5432/placeholder';
export default buildConfig({
 routes:{admin:'/cms',api:'/api/cms'},
 admin:{user:'users',importMap:{baseDir:dirname,importMapFile:path.resolve(dirname,'app/(payload)/cms/importMap.js')},meta:{titleSuffix:' · AHOC Staff',robots:'noindex, nofollow'},
 components:{beforeDashboard:['/cms/Workspace#Workspace']}},
 collections:[users,events,stories,artists,media],globals:[siteSettings],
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
