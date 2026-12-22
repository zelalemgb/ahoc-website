"""Run only against an isolated seeded local PG/Next instance.

Requires PLAYWRIGHT Chromium + psql. Example:
AHOC_TEST_BASE=http://127.0.0.1:8092 AHOC_TEST_DB=postgres://postgres@127.0.0.1:55434/postgres \
AHOC_TEST_PASSWORD=local-only PSQL=/path/psql python tests/design-release-smoke.py
Does not send provider requests, write remote resources or invent an AHOC event.
"""
import json, os, re, subprocess, uuid
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

base=os.environ['AHOC_TEST_BASE'].rstrip('/')
db=os.environ['AHOC_TEST_DB']
assert urlparse(base).hostname in ('localhost','127.0.0.1'), 'Only isolated localhost test server allowed'
assert urlparse(db).hostname in ('localhost','127.0.0.1'), 'Only isolated localhost test database allowed'
assert os.environ.get('AHOC_TEST_ONLY_CONFIRM')=='LOCAL_EPHEMERAL_FIXTURES' and urlparse(db).path=='/ahoc_release', 'Use only the disposable release test database'

password=os.environ['AHOC_TEST_PASSWORD']
psql=os.environ.get('PSQL','psql')
endpoint=base+'/api/cms/design-release'

def query(sql):
    subprocess.run([psql, db, '-X', '-v','ON_ERROR_STOP=1','-q','-c',sql], check=True)

def literal(s):
    return "'"+s.replace("'","''")+"'"

patch="""--- a/src/app/staff-design.css
+++ b/src/app/staff-design.css
@@ -1,4 +1,4 @@
 :root {
-  --ahoc-hero-card-padding-mobile: 32px;
+  --ahoc-hero-card-padding-mobile: 24px;
   --ahoc-hero-card-padding-desktop: 32px;
   --ahoc-hero-card-width: 440px;
"""

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
    context=browser.new_context(viewport={'width':1450,'height':950})
    assert context.request.get(endpoint).status==403
    r=context.request.post(base+'/api/cms/users/login',data={'email':'preview@ahoc.local','password':password})
    assert r.ok, r.text()[:300]
    user=str(r.json()['user']['id'])
    assert re.fullmatch(r'[A-Za-z0-9-]+',user)
    state=context.request.get(endpoint)
    assert state.ok, state.text()[:300]
    print('Publisher authenticated and design state read',flush=True)
    assert state.json()['active']['id']=='initial-v1','Use fresh isolated design ledger'
    assert context.request.get(base+'/api/cms/agent').ok # initialize wallet
    jobid=str(uuid.uuid4())
    result=json.dumps({'patch':patch,'reply':'Synthetic persisted code proposal: reduce mobile hero padding to 24px.'})
    query("INSERT INTO ahoc_agent_job (id,user_id,mode,state,reserved_cents,charged_cents,result,created_at) VALUES ("+literal(jobid)+","+literal(user)+",'code','complete',0,0,"+literal(result)+"::jsonb,now()+interval '1 second')")
    query("INSERT INTO ahoc_design_baseline (job_id,owner_id,revision_id,schema_version,digest,tokens) SELECT "+literal(jobid)+","+literal(user)+",id,schema_version,digest,tokens FROM ahoc_design_active WHERE singleton")
    invalid=context.request.post(endpoint,data={'action':'prepare','jobId':jobid},headers={'Origin':'https://other.invalid'})
    assert invalid.status==403
    page=context.new_page();page.on('dialog',lambda d:d.accept())
    page.goto(base+'/cms',wait_until='domcontentloaded')
    page.get_by_role('button',name=re.compile('^Design releases')).click()
    expect(page.get_by_role('button',name='Validate latest code patch for a design release')).to_be_visible(timeout=45000)
    page.get_by_role('button',name='Validate latest code patch for a design release').click()
    expect(page.get_by_text('Validated design candidate saved. It is not published.')).to_be_visible()
    state=context.request.get(endpoint).json();candidate=state['candidate'];digest=candidate['digest']
    assert candidate['id']==jobid
    premature=context.request.post(endpoint,data={'action':'publish','id':jobid,'digest':digest,'reviewed':['en-desktop','en-mobile','am-desktop','am-mobile']},headers={'Origin':base})
    assert premature.status==409
    page.get_by_role('button',name='Open exact design preview').click()
    for view,label,width,padding in [('en-desktop','English · desktop',1200,'32px'),('en-mobile','English · mobile',390,'24px'),('am-desktop','Amharic · desktop',1200,'32px'),('am-mobile','Amharic · mobile',390,'24px')]:
        iframe=page.locator('iframe[title="Unpublished candidate: '+label+'"]')
        expect(iframe).to_be_visible()
        f=page.frame_locator('iframe[title="Unpublished candidate: '+label+'"]')
        hero=f.locator('[data-ahoc-design="hero-card"]')
        expect(hero).to_be_visible(timeout=30000)
        expect(f.locator('#ahoc-design-candidate')).to_have_attribute('data-design-digest',digest)
        assert hero.evaluate('(el)=>getComputedStyle(el).paddingLeft')==padding
        assert hero.evaluate('(el)=>el.ownerDocument.defaultView.innerWidth')==width
        assert hero.evaluate('(el)=>el.ownerDocument.documentElement.lang')==view[:2]
        print('Rendered',view,'candidate',digest[:12],'padding',padding,flush=True)
        if view=='en-desktop':
            early=context.request.post(endpoint,data={'action':'publish','id':jobid,'digest':digest,'reviewed':['en-desktop','en-mobile','am-desktop','am-mobile']},headers={'Origin':base})
            assert early.status==409,'Server must require all four render views'
            normal=context.new_page()
            normal.set_viewport_size({'width':390,'height':850});normal.goto(base+'/en')
            expect(normal.locator('#ahoc-design')).to_have_attribute('data-design-revision','initial-v1')
            assert normal.locator('#ahoc-design-candidate').count()==0
            assert normal.locator('[data-ahoc-design="hero-card"]').evaluate('(e)=>getComputedStyle(e).paddingLeft')=='32px'
            normal.close()
        review=page.get_by_role('button',name='I reviewed this exact view')
        expect(review).to_be_enabled(timeout=30000);review.click()
    publish=page.get_by_role('button',name='Approve and publish exact design revision')
    expect(publish).to_be_enabled();publish.click()
    expect(page.get_by_text('Reviewed design revision published.',exact=False)).to_be_visible(timeout=30000)
    live=context.new_page();live.set_viewport_size({'width':390,'height':850});live.goto(base+'/en')
    expect(live.locator('#ahoc-design')).to_have_attribute('data-design-revision',jobid)
    assert live.locator('[data-ahoc-design="hero-card"]').evaluate('(e)=>getComputedStyle(e).paddingLeft')=='24px'
    assert live.locator('#ahoc-design-candidate').count()==0
    print('Approved design rendered on ordinary site; no preview cookie needed',flush=True)
    public_host=os.environ.get('AHOC_TEST_PUBLIC_HOST')
    if public_host:
        assert public_host.startswith('public.test:'), 'Only synthetic public host allowed'
        launched=context.request.post(base+'/api/cms/public-launch',data={'live':True,'confirmation':'PUBLISH PUBLIC WEBSITE'},headers={'Origin':base})
        assert launched.ok and launched.json()['live'], launched.text()[:300]
        public=p.request.new_context(extra_http_headers={'Host':public_host})
        rendered=public.get(base+'/en')
        assert rendered.ok and f'data-design-revision="{jobid}"' in rendered.text()
        assert 'data-design-candidate="true"' not in rendered.text()
        assert public.get(base+'/en/design-review?viewport=desktop').status==404
        assert public.get(base+'/api/cms/design-release').status==404
        held=context.request.post(base+'/api/cms/public-launch',data={'live':False,'confirmation':'RETURN TO HOLDING PAGE'},headers={'Origin':base})
        assert held.ok and not held.json()['live']
        assert public.get(base+'/en',max_redirects=0).status==307
        public.dispose()
        print('Approved design rendered anonymously on the launched public host; review and admin inaccessible.',flush=True)
    live.close()
    page.get_by_text('Published design history and rollback').click()
    page.get_by_role('button',name='Create rollback candidate').click()
    expect(page.get_by_text('Validated design candidate saved. It is not published.')).to_be_visible()
    rollback=context.request.get(endpoint).json()['candidate']
    assert rollback['source']=='Rollback to initial-v1'
    assert rollback['changes'][0]['before']==24 and rollback['changes'][0]['after']==32
    assert context.request.get(endpoint).json()['active']['id']==jobid
    print('Rollback candidate created, original release remains live until reviewed',flush=True)
    browser.close()
