/** Initial synthetic published-state data for a disposable local event listing.
 * This is not a publish action, never runs during deployment or on existing DBs. */
import {getPayload} from 'payload';
import config from '../payload.config';
const safe=process.env.AHOC_EVENT_FIXTURE_ONLY==='LOCAL_EVENT_18087'
 &&process.env.AHOC_TEST_ONLY_CONFIRM==='LOCAL_EPHEMERAL_FIXTURES'
 &&process.env.AHOC_CMS_DATABASE_URL==='postgres://postgres@127.0.0.1:55438/ahoc_release'
 &&process.env.AHOC_STAFF_HOSTS==='localhost:18087,127.0.0.1:18087'
 &&process.env.AHOC_PUBLIC_RELEASE_READY==='false'
 &&process.env.OPENAI_API_KEY==='local-mock-not-a-key';
if(!safe)throw Error('Refusing event fixture outside its exact localhost-only environment');
const p=await getPayload({config});
try{
 if((await p.count({collection:'events',overrideAccess:true,trash:true})).totalDocs!==0)throw Error('Event fixture requires an empty fresh event collection, refusing to change records');
 const actors=await p.find({collection:'users',where:{role:{in:['owner','publisher']}},limit:1,overrideAccess:true});
 const actor=actors.docs[0];if(!actor)throw Error('Local fixture user missing');
 const e=await p.create({collection:'events',locale:'en',draft:false,user:actor,overrideAccess:true,data:{
   title:'FICTIONAL LOCAL TEST EVENT — Midnight gallery',
   slug:'uat-only-gallery-event',category:'exhibition',
   startDate:'2026-12-23T21:30:00.000Z',endDate:'2026-12-24T00:30:00.000Z',
   venue:'UAT Fictional Gallery',
   summary:'Synthetic seeded local test fixture only. This is not an actual Addis House of Culture event.',
   _status:'published'
 }});
 await p.update({collection:'events',id:e.id,locale:'am',draft:false,user:actor,overrideAccess:true,data:{
   title:'ምናባዊ የሙከራ ዝግጅት — የጋለሪ ማሳያ',
   venue:'የሙከራ ጋለሪ (ምናባዊ)',
   summary:'ይህ ለሙከራ የተዘጋጀ ምናባዊ ዝግጅት ብቻ ነው።',
   _status:'published'
 }});
 console.log('Created one clearly labelled fictional initial event in separate local database only:',e.id,e.slug);
}finally{await p.destroy();}
