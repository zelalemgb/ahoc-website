"""Production-mode HTTP integration; no provider calls. Uses local-only synthetic fixtures."""
import urllib.request, urllib.error, json, os, subprocess, uuid, re, http.cookiejar
from urllib.parse import urlparse
base=os.environ['AHOC_TEST_BASE'];db=os.environ['AHOC_TEST_DB'];psql=os.environ['PSQL'];pw=os.environ['AHOC_TEST_PASSWORD'];pubhost=os.environ['AHOC_TEST_PUBLIC_HOST']
assert base=='http://127.0.0.1:18082' and db=='postgres://postgres@127.0.0.1:55433/ahoc_release' and pubhost=='public.test:18082' and os.environ.get('AHOC_TEST_ONLY_CONFIRM')=='LOCAL_EPHEMERAL_FIXTURES'
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs):return None
jar=http.cookiejar.CookieJar();staff=urllib.request.build_opener(urllib.request.ProxyHandler({}),urllib.request.HTTPCookieProcessor(jar),NoRedirect());public=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
def call(path,body=None,public_host=False,origin=None):
 hdr={'Origin':origin or base} if body is not None else {}
 if public_host:hdr['Host']=pubhost
 data=None if body is None else json.dumps(body).encode()
 if data:hdr['Content-Type']='application/json'
 req=urllib.request.Request(base+path,data=data,headers=hdr)
 try:r=(public if public_host else staff).open(req,timeout=45)
 except urllib.error.HTTPError as e:r=e
 return r.status,r.read().decode('utf-8','replace')
def get(path,body=None,**kw):
 status,txt=call(path,body,**kw);assert status==200,(path,status,txt[:400]);return json.loads(txt)
endpoint='/api/cms/design-release'
assert call(endpoint)[0]==403
user=str(get('/api/cms/users/login',{'email':'preview@ahoc.local','password':pw})['user']['id']);assert re.fullmatch(r'[A-Za-z0-9-]+',user)
state=get(endpoint);assert state['active']['id']=='initial-v1';get('/api/cms/agent')
job=str(uuid.uuid4());patch='--- a/src/app/staff-design.css\n+++ b/src/app/staff-design.css\n@@ -1,4 +1,4 @@\n :root {\n-  --ahoc-hero-card-padding-mobile: 32px;\n+  --ahoc-hero-card-padding-mobile: 24px;\n   --ahoc-hero-card-padding-desktop: 32px;\n   --ahoc-hero-card-width: 440px;\n'
def literal(s):return "'"+s.replace("'","''")+"'"
res=literal(json.dumps({'reply':'Synthetic design proposal','patch':patch})); owner=literal(user);jid=literal(job)
subprocess.run([psql,db,'-X','-v','ON_ERROR_STOP=1','-q','-c',f"INSERT INTO ahoc_agent_job(id,user_id,mode,state,reserved_cents,charged_cents,result) VALUES({jid},{owner},'code','complete',0,0,{res}::jsonb); INSERT INTO ahoc_design_baseline(job_id,owner_id,revision_id,schema_version,digest,tokens) SELECT {jid},{owner},id,schema_version,digest,tokens FROM ahoc_design_active WHERE singleton"],check=True)
assert call(endpoint,{'action':'prepare-preview','jobId':job},origin='https://elsewhere.invalid')[0]==403
automatic=get(endpoint,{'action':'prepare-preview','jobId':job});assert automatic['previewReady'] is True
candidate=automatic['candidate'];digest=candidate['digest'];assert candidate['changes'][0]['after']==24
assert get(endpoint)['active']['id']=='initial-v1' # auto preview must not publish
reviewed=['en-desktop','en-mobile','am-desktop','am-mobile'];approve={'action':'publish','id':job,'digest':digest,'reviewed':reviewed}
assert call(endpoint,approve)[0]==409
print('PASS automatic validate + preview, publication unchanged',flush=True)
for i,view in enumerate(reviewed):
 loc,viewport=view.split('-');s,html=call(f'/{loc}/design-review?viewport={viewport}');assert s==200,(s,html[:400]);assert f'data-design-digest="{digest}"' in html and f'data-design-viewport="{viewport}"' in html and '--ahoc-hero-card-padding-mobile: 24px' in html
 if i==0:
  assert call(endpoint,approve)[0]==409
  s,normal=call('/en');assert s==200 and 'data-design-revision="initial-v1"' in normal and 'data-design-candidate="true"' not in normal
 print('PASS exact rendered candidate',view,flush=True)
get(endpoint,approve);s,normal=call('/en');assert s==200 and f'data-design-revision="{job}"' in normal and '--ahoc-hero-card-padding-mobile: 24px' in normal
get('/api/cms/public-launch',{'live':True,'confirmation':'PUBLISH PUBLIC WEBSITE'});s,html=call('/en',public_host=True);assert s==200 and f'data-design-revision="{job}"' in html and 'data-design-candidate="true"' not in html
assert call('/en/design-review?viewport=desktop',public_host=True)[0]==404
assert call(endpoint,public_host=True)[0]==404
get('/api/cms/public-launch',{'live':False,'confirmation':'RETURN TO HOLDING PAGE'})
rollback=get(endpoint,{'action':'rollback','revisionId':'initial-v1'})['candidate'];assert rollback['changes'][0]['before']==24 and rollback['changes'][0]['after']==32 and get(endpoint)['active']['id']==job
print('PASS reviewed exact code candidate, public render, blocked public preview, rollback draft, and active pointer',flush=True)
