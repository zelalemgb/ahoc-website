"""Section editor UI tests. Only the disposable test server and database are allowed."""
import os, re
from playwright.sync_api import sync_playwright,expect
base=os.environ['AHOC_TEST_BASE']
assert base=='http://127.0.0.1:18082'
assert os.environ['AHOC_TEST_DB']=='postgres://postgres@127.0.0.1:55433/ahoc_release'
assert os.environ['AHOC_TEST_ONLY_CONFIRM']=='LOCAL_EPHEMERAL_FIXTURES'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-dev-shm-usage'])
 context=browser.new_context(viewport={'width':1440,'height':900})
 page=context.new_page();page.on('dialog',lambda d:d.accept())
 page.goto(base+'/cms/login',wait_until='domcontentloaded')
 page.get_by_label('Email').fill('preview@ahoc.local');page.get_by_label('Password',exact=True).fill(os.environ['AHOC_TEST_PASSWORD'])
 page.get_by_role('button',name='Login',exact=True).click()
 expect(page.get_by_role('button',name='Manage content',exact=True)).to_be_visible(timeout=45000)
 page.get_by_role('button',name='Manage content',exact=True).click()
 panel=page.get_by_role('region',name='Content manager')
 headline=panel.get_by_role('article').filter(has_text='Hero headline')
 expect(headline).to_be_visible(timeout=30000)
 def get(path):
  r=context.request.get(base+'/api/cms/'+path);assert r.ok,r.text();return r.json()
 row=get('site-copy?where[key][equals]=home.featured.emptyTitle&locale=en&draft=false')['docs'][0];rid=row['id'];original=row['value']
 am=get(f'site-copy/{rid}?locale=am&draft=false')['value']
 expect(headline).to_contain_text(original)
 expect(panel.get_by_text('Hero photograph',exact=True)).to_be_visible()
 expect(panel.get_by_role('img',name='Hero photograph')).to_be_visible()
 page.screenshot(path='/tmp/ahoc-section-manager.png',full_page=False)
 print('PASS section loads original headline and hero image',flush=True)
 headline.get_by_role('button').click()
 frame=page.frame_locator('iframe[title="Section record editor"]')
 expect(frame.locator('#field-value')).to_have_value(original,timeout=30000)
 page.screenshot(path='/tmp/ahoc-section-record-editor.png',full_page=False)
 frame.locator('#field-value').fill('SECTION UAT DRAFT')
 with page.expect_response(lambda r:r.request.method=='PATCH' and f'/site-copy/{rid}' in r.url and 'draft=true' in r.url,timeout=30000) as saved:
  frame.get_by_role('button',name='Save Draft',exact=False).click()
 assert saved.value.ok,saved.value.text()
 assert get(f'site-copy/{rid}?locale=en&draft=true')['value']=='SECTION UAT DRAFT'
 assert get(f'site-copy/{rid}?locale=en&draft=false')['value']==original
 panel.get_by_role('button',name='Refresh content').click()
 expect(headline).to_contain_text('SECTION UAT DRAFT',timeout=30000)
 expect(headline).to_contain_text('Published text: '+original)
 print('PASS embedded native Save Draft, draft indicator and separate published text',flush=True)
 with context.expect_page() as opened: frame.get_by_role('link',name='Preview',exact=True).click()
 preview=opened.value;expect(preview.get_by_role('heading',name='SECTION UAT DRAFT')).to_be_visible(timeout=30000);preview.close()
 with page.expect_response(lambda r:r.request.method=='PATCH' and f'/site-copy/{rid}' in r.url and 'draft=true' not in r.url,timeout=30000) as published:
  frame.get_by_role('button',name=re.compile('^publish(?: changes)?$',re.I)).click()
 assert published.value.ok,published.value.text()
 assert get(f'site-copy/{rid}?locale=en&draft=false')['value']=='SECTION UAT DRAFT'
 assert get(f'site-copy/{rid}?locale=am&draft=false')['value']==am
 print('PASS native draft preview and publication; other locale preserved',flush=True)
 panel.get_by_label('Content language').select_option('am')
 expect(headline).to_contain_text(am,timeout=30000)
 headline.get_by_role('button').click()
 expect(frame.locator('#field-value')).to_have_value(am,timeout=30000)
 print('PASS locale selection loads existing Amharic without changing English',flush=True)
 panel.get_by_role('button',name='Edit settings & images').click()
 toggle=frame.get_by_role('checkbox',name='Show homepage hero',exact=True)
 expect(toggle).to_be_checked(timeout=30000)
 toggle.uncheck()
 with page.expect_response(lambda r:r.request.method=='POST' and '/globals/website-settings' in r.url and 'draft=true' in r.url,timeout=30000) as settings_saved:
  frame.get_by_role('button',name='Save Draft',exact=False).click()
 assert settings_saved.value.ok,settings_saved.value.text()
 assert get('globals/website-settings?draft=true')['showHero'] is False
 assert get('globals/website-settings?draft=false')['showHero'] is True
 print('PASS section settings edit saves a draft without changing published feature settings',flush=True)
 panel.get_by_label('Content language').select_option('en')
 for label,expected in [('Spaces','Gallery'),('Artists','Artists'),('About','About'),('Media library','hero')]:
  panel.get_by_role('button',name=label,exact=True).click()
  expect(panel.get_by_role('article').first).to_be_visible(timeout=30000)
  if label=='Spaces':expect(panel.get_by_role('article').filter(has_text='Gallery').first).to_be_visible()
 print('PASS section browsing existing spaces, artists, pages and media',flush=True)
 panel.get_by_role('button',name='Events',exact=True).click()
 expect(panel.get_by_role('button',name='Create new')).to_be_visible()
 panel.get_by_role('button',name='Create new').click()
 expect(frame.locator('#field-title')).to_be_visible(timeout=30000)
 print('PASS event creation opens original CMS create form',flush=True)
 browser.close()
