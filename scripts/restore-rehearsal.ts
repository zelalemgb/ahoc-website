/** Synthetic only. Rehearse recovering published content, newer drafts, and media bytes. */
import config from '../src/payload.config';
import { getPayload } from 'payload';
import postgres from 'postgres';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const url=process.env.AHOC_CMS_DATABASE_URL;
if (!url || !['127.0.0.1','localhost'].includes(new URL(url).hostname) || !/^\/ahoc_(source|restored)$/.test(new URL(url).pathname) || process.env.AHOC_STAFF_STAGE_LOCK !== 'true') throw new Error('Only isolated synthetic recovery databases permitted');
const mode=process.env.AHOC_RECOVERY_FIXTURE_MODE;
const p=await getPayload({config});
const sql=postgres(url,{max:1});
const slug='synthetic-recovery-fixture';
try {
 const actors=await p.find({collection:'users',where:{role:{in:['owner','publisher']}},limit:1,overrideAccess:true});
 const actor=actors.docs[0];assert(actor);
 const image=(await p.find({collection:'media',where:{sourceKey:{equals:'original-site/hero-exterior.jpg'}},limit:1,overrideAccess:true})).docs[0];assert(image?.filename);
 if(mode==='prepare'){
  assert.equal((await p.find({collection:'events',where:{slug:{equals:slug}},overrideAccess:true})).totalDocs,0);
  const row=await p.create({collection:'events',locale:'en',draft:false,overrideAccess:true,user:actor,data:{title:'Synthetic rehearsal exhibition',slug,category:'exhibition',startDate:'2028-01-01T10:00:00Z',endDate:'2028-01-02T10:00:00Z',heroImage:image.id,_status:'published'}});
  await p.update({collection:'events',id:row.id,locale:'am',draft:false,overrideAccess:true,user:actor,data:{title:'የሙከራ ኤግዚቢሽን',_status:'published'}});
  await p.update({collection:'events',id:row.id,locale:'en',draft:true,overrideAccess:true,user:actor,data:{title:'Synthetic unpublished amendment',_status:'draft'}});
 } else if(mode!=='verify') throw new Error('Set AHOC_RECOVERY_FIXTURE_MODE to prepare or verify');
 const published=(await p.find({collection:'events',where:{slug:{equals:slug}},draft:false,locale:'all',depth:1,overrideAccess:true})).docs[0];assert(published);
 const title=published.title as unknown as Record<string,string>;assert.equal(title.en,'Synthetic rehearsal exhibition');assert.equal(title.am,'የሙከራ ኤግዚቢሽን');
 const newer=await p.findByID({collection:'events',id:published.id,locale:'en',draft:true,overrideAccess:true});assert.equal(newer.title,'Synthetic unpublished amendment');
 assert.equal(published._status,'published');assert.equal(newer._status,'draft');
 const actual=published.heroImage as {id:number;filename:string};assert.equal(actual.id,image.id);assert.equal(actual.filename,image.filename);
 const [row]=await sql`select mime,data from ahoc_demo_media_bytes where filename=${image.filename}`;assert(row && Buffer.isBuffer(row.data) && row.data.length>0);assert.equal(row.mime,'image/jpeg');
 const versions=await p.findVersions({collection:'events',where:{parent:{equals:published.id}},overrideAccess:true,limit:25});assert(versions.totalDocs>=2);
 const walletTables=await sql`select to_regclass('public.ahoc_demo_media_bytes') is not null as exists`;assert(walletTables[0]?.exists);
 console.log(JSON.stringify({fixture:slug,publishedEnglish:title.en,publishedAmharic:title.am,unpublishedEnglish:newer.title,media:image.filename,bytes:row.data.length,sha256:createHash('sha256').update(row.data).digest('hex'),versions:versions.totalDocs}));
}finally{await sql.end();await p.destroy()}
