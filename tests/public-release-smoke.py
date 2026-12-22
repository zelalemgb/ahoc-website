#!/usr/bin/env python3
"""Local-only synthetic AHOC public release smoke test.
Run from the repository root after starting the disposable fixture app and DB
with the exact local settings listed below. This script intentionally publishes
test content and must never be pointed at staging or production.
"""
import urllib.request, urllib.error, http.cookiejar, json as js, uuid
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl): return None
class Response:
    def __init__(self,r):
        self.status_code=r.status;self.headers=r.headers;self.content=r.read();self.text=self.content.decode('utf-8','replace');self.ok=self.status_code<400
    def json(self):return js.loads(self.text)
class Session:
    def __init__(self):
        self.headers={};self.jar=http.cookiejar.CookieJar()
    def request(self,method,url,**kw):
        assert url.startswith('http://127.0.0.1:18082/'), 'Refusing nonlocal HTTP request'
        headers={**self.headers,**kw.pop('headers',{})};data=None
        if 'json' in kw:
            data=js.dumps(kw['json']).encode();headers['Content-Type']='application/json'
        if 'files' in kw:
            boundary=str(uuid.uuid4());chunks=[]
            for key,value in kw.get('data',{}).items():
                chunks.append(('--'+boundary+'\r\nContent-Disposition: form-data; name="'+key+'"\r\n\r\n'+value+'\r\n').encode())
            for key,(filename,file,mime) in kw['files'].items():
                chunks.extend([('--'+boundary+'\r\nContent-Disposition: form-data; name="'+key+'"; filename="'+filename+'"\r\nContent-Type: '+mime+'\r\n\r\n').encode(),file.read(),b'\r\n'])
            chunks.append(('--'+boundary+'--\r\n').encode());data=b''.join(chunks);headers['Content-Type']='multipart/form-data; boundary='+boundary
        req=urllib.request.Request(url,data=data,headers=headers,method=method)
        handlers=[urllib.request.ProxyHandler({}),urllib.request.HTTPCookieProcessor(self.jar)]
        handlers.append(NoRedirect())
        try:r=urllib.request.build_opener(*handlers).open(req,timeout=kw.get('timeout',45))
        except urllib.error.HTTPError as exc:r=exc
        return Response(r)
    def get(self,url,**kw):return self.request('GET',url,**kw)
    def post(self,url,**kw):return self.request('POST',url,**kw)

import json, os

# This mutates and publishes synthetic fixtures. Refuse non-ephemeral/local settings.
assert os.environ.get('AHOC_TEST_ONLY_CONFIRM') == 'LOCAL_EPHEMERAL_FIXTURES', 'Set AHOC_TEST_ONLY_CONFIRM only for the disposable local DB.'
assert os.environ.get('AHOC_CMS_DATABASE_URL') == 'postgres://postgres@127.0.0.1:55433/ahoc_release', 'Refusing any database other than the isolated fixture database.'
assert os.environ.get('AHOC_STAFF_HOSTS') == '127.0.0.1:18082' and os.environ.get('AHOC_PUBLIC_HOSTS') == 'public.test:18082', 'Test hostnames must be loopback and reserved .test only.'
assert os.environ.get('AHOC_PUBLIC_RELEASE_READY') == 'true' and os.environ.get('AHOC_STAFF_STAGE_LOCK') == 'true', 'Use explicitly configured local release mode.'
base='http://127.0.0.1:18082'
staff=Session()
pub=Session();pub.headers['Host']='public.test:18082'
unknown=Session();unknown.headers['Host']='unknown.test:18082';unknown.headers['X-Forwarded-Host']='public.test:18082'
def get(path, client=pub, **kw):
    return client.get(base+path,allow_redirects=False,timeout=180,**kw)
def check(ok,label,response=None):
    if not ok:
        print('FAIL',label, response.status_code if response is not None else '',response.text[:1200] if response is not None else '',flush=True)
        raise AssertionError(label)
    print('PASS',label,flush=True)
def api(path,method='GET',**kw):
    r=staff.request(method,base+'/api/cms/'+path,timeout=180,**kw)
    if not r.ok:raise RuntimeError((path,r.status_code,r.text[:1500]))
    return r.json()
def release(live,phrase=None):
    return staff.post(base+'/api/cms/public-launch',json={'live':live,'confirmation':phrase if phrase is not None else ('PUBLISH PUBLIC WEBSITE' if live else 'RETURN TO HOLDING PAGE')},headers={'Origin':base},timeout=180)
r=get('/en')
check(r.status_code==307 and '/coming-soon' in r.headers.get('Location',''),'public holding until staff launch',r)
r=get('/coming-soon')
check(r.ok and 'Our website is' in r.text,'actual public holding page available',r)
r=get('/api/cms/public-launch')
check(r.status_code==404,'public launch API blocked',r)
r=get('/cms')
check(r.status_code==404,'public admin blocked',r)
r=get('/api/cms/media/file/hero-exterior.jpg')
check(r.status_code==404,'public dotted CMS media blocked',r)
r=get('/api/cms/agent')
check(r.status_code==404,'public agent blocked',r)
r=get('/en',unknown)
check(r.status_code==404,'arbitrary Host does not trust forwarded-host',r)
r=get('/en',staff)
check(r.status_code==307 and '/cms/login' in r.headers.get('Location',''),'staff preview unauthenticated redirect',r)
r=staff.post(base+'/api/cms/users/login',json={'email':'preview@ahoc.local','password':os.environ['AHOC_ADMIN_DEMO_PASSWORD']},timeout=180)
check(r.ok,'shared publisher login',r)
token=r.json()['token'];staff.headers['Authorization']='JWT '+token
r=get('/en',staff)
check(r.ok and 'Programme to be announced' in r.text,'authenticated preview with original site',r)
r=staff.get(base+'/api/cms/public-launch',timeout=180)
check(r.ok and r.json()['ready'] and not r.json()['live'],'staff sees ready and holding',r)
r=release(True,'yes')
check(r.status_code==400,'requires exact explicit confirmation',r)
r=staff.post(base+'/api/cms/public-launch',json={'live':True,'confirmation':'PUBLISH PUBLIC WEBSITE'},headers={'Origin':'https://evil.test'},timeout=180)
check(r.status_code==403,'cross-origin launch rejected',r)
def upload(name,alt,file):
    with open(file,'rb') as f:
        r=staff.post(base+'/api/cms/media',files={'file':(name,f,'image/jpeg')},data={'_payload':json.dumps({'alt':alt})},timeout=180)
    check(r.ok,'upload '+name,r)
    return r.json()['doc']['id']
public_id=upload('fixture-public.jpg','Synthetic public fixture','public/images/hero-exterior.jpg')
private_id=upload('fixture-private.jpg','Synthetic private fixture','public/images/hero.jpg')
draft_id=upload('fixture-draft.jpg','Synthetic draft fixture','public/images/statement.jpg')
s='2099-01-01T00:00:00.000Z';e='2099-01-02T00:00:00.000Z'
pub_event=api('events?locale=en','POST',json={'title':'Synthetic Published Event','slug':'synthetic-published','category':'exhibition','startDate':s,'endDate':e,'heroImage':public_id,'_status':'published'})['doc']
api('events/'+str(pub_event['id'])+'?locale=am','PATCH',json={'title':'ሙከራ የታተመ ዝግጅት','_status':'published'})
draft=api('events?draft=true&locale=en','POST',json={'title':'Synthetic Secret Draft','slug':'synthetic-secret','category':'exhibition','startDate':s,'endDate':e,'heroImage':draft_id,'_status':'draft'})['doc']
# Updating a published document in draft must not change the public event.
api('events/'+str(pub_event['id'])+'?draft=true&locale=en','PATCH',json={'title':'UNPUBLISHED-EDIT-ONLY','heroImage':private_id,'_status':'draft'})
r=release(True)
check(r.ok and r.json()['live'],'staff explicitly launches public site',r)
# Browser without staff cookie sees public site and actual published content.
r=get('/en')
check(r.ok and 'Synthetic Published Event' in r.text and 'UNPUBLISHED-EDIT-ONLY' not in r.text and 'Synthetic Secret Draft' not in r.text,'anonymous public English home has published current copy, no drafts',r)
r=get('/am')
check(r.ok and 'ሙከራ የታተመ ዝግጅት' in r.text and 'Synthetic Secret Draft' not in r.text,'anonymous public Amharic home uses published localized event',r)
r=get('/en/whats-on/synthetic-published')
check(r.ok and 'Synthetic Published Event' in r.text and 'UNPUBLISHED-EDIT-ONLY' not in r.text,'published event detail has reviewed copy',r)
r=get('/en/whats-on/synthetic-published?ahocDraft=events%3A'+str(pub_event['id'])+'%3Aen',headers={'x-ahoc-manual-preview':'events:'+str(pub_event['id'])+':en'})
check(r.ok and 'Synthetic Published Event' in r.text and 'UNPUBLISHED-EDIT-ONLY' not in r.text,'manual preview query and forged header cannot expose public drafts',r)

r=get('/en/whats-on/synthetic-secret')
check(r.status_code==404 or ('Synthetic Secret Draft' not in r.text and 'not-found' in r.text),'unpublished event is not public',r)
r=get('/api/public-media/'+str(public_id))
check(r.ok and r.headers['Content-Type']=='image/jpeg' and len(r.content)>100,'published referenced image is public',r)
for id,label in [(private_id,'unpublished replacement'),(draft_id,'draft-only asset')]:
    r=get('/api/public-media/'+str(id));check(r.status_code==404,label+' blocked',r)
r=get('/api/cms/media/file/fixture-public.jpg',headers={'Authorization':'JWT '+token})
check(r.status_code==404,'public CMS API remains blocked even with staff credential',r)
r=get('/api/public-media/'+str(public_id),staff)
check(r.status_code==403,'public-only media route blocked on staff host',r)
r=pub.post(base+'/api/cms/public-launch',json={'live':False,'confirmation':'RETURN TO HOLDING PAGE'},headers={'Authorization':'JWT '+token,'Origin':'https://public.test:18082'},timeout=180)
check(r.status_code==404,'public host cannot invoke launch/hold',r)
r=get('/en',staff)
check(r.ok and '/cms/login' not in r.headers.get('Location',''),'staff preview still available after release',r)
# Ordinary CMS publication updates the live site exactly when explicitly published.
api('events/'+str(pub_event['id'])+'?locale=en','PATCH',json={'title':'APPROVED-NEW-EVENT','heroImage':private_id,'_status':'published'})
r=get('/en/whats-on/synthetic-published')
check(r.ok and 'APPROVED-NEW-EVENT' in r.text and 'UNPUBLISHED-EDIT-ONLY' not in r.text,'staff published revision immediately renders publicly',r)
r=get('/api/public-media/'+str(private_id))
check(r.ok,'newly published image becomes available',r)
r=get('/api/public-media/'+str(public_id))
check(r.status_code==404,'unreferenced old image no longer publicly available',r)
r=release(False)
check(r.ok and not r.json()['live'],'staff can return to holding page without deleting content',r)
r=get('/en')
check(r.status_code==307 and '/coming-soon' in r.headers.get('Location',''),'holding restored after staff rollback',r)
r=get('/api/public-media/'+str(private_id))
check(r.status_code==404,'public media closed again',r)
r=get('/en/whats-on/synthetic-published',staff)
check(r.ok and 'APPROVED-NEW-EVENT' in r.text,'staff retains content after rollback',r)
print('ALL PUBLIC RELEASE SMOKE TESTS PASSED',flush=True)
