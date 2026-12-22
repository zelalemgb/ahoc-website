/** Read-only acceptance of fictional initial event fixture. No publish operations. */
const assert=require('node:assert/strict');
const base='http://localhost:18087';
assert.equal(process.env.AHOC_EVENT_TEST_ONLY,'LOCAL_EVENT_18087');
(async()=>{
 const auth=await fetch(base+'/api/cms/users/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'preview@ahoc.local',password:'Local-Preview-Test-AHOC'})});
 assert(auth.ok,'local demo session unavailable');
 const cookie=auth.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ');
 const get=async(path)=>{const r=await fetch(base+path,{headers:{Cookie:cookie},redirect:'manual'});assert.equal(r.status,200,path);return r.text()};
 const listing=await get('/en/whats-on');
 assert(listing.includes('FICTIONAL LOCAL TEST EVENT')&&listing.includes('/en/whats-on/uat-only-gallery-event'));
 const en=await get('/en/whats-on/uat-only-gallery-event'),am=await get('/am/whats-on/uat-only-gallery-event');
 assert(en.includes('UAT Fictional Gallery')&&en.includes('Addis Ababa time'));
 assert(en.includes('2026-12-23T21:30:00.000Z')&&en.includes('2026-12-24T00:30:00.000Z'));
 assert(am.includes('የሙከራ ጋለሪ')&&am.includes('የአዲስ አበባ ሰዓት')&&am.includes('2026-12-23T21:30:00.000Z'));
 console.log('PASS separate fictional seeded event appears in normal local listing; English and Amharic detail include exact timestamps, Addis-time label and fictional venue');
 const pub=await fetch(base+'/api/cms/public-launch',{headers:{Cookie:cookie}});assert(pub.ok);const p=await pub.json();assert.equal(p.live,false);
 console.log('PASS public launch is disabled in the event fixture; no publication action used');
})().catch(e=>{console.error(e.message);process.exitCode=1});
