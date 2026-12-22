"""Read-only test for client-side preview navigation and composer context."""
import os
from playwright.sync_api import sync_playwright,expect
base=os.environ['AHOC_TEST_BASE']
assert base=='http://127.0.0.1:18082' and os.environ['AHOC_TEST_DB']=='postgres://postgres@127.0.0.1:55433/ahoc_release'
assert os.environ['AHOC_TEST_ONLY_CONFIRM']=='LOCAL_EPHEMERAL_FIXTURES'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-dev-shm-usage'])
 c=browser.new_context(viewport={'width':1480,'height':900})
 assert c.request.post(base+'/api/cms/users/login',data={'email':'preview@ahoc.local','password':os.environ['AHOC_TEST_PASSWORD']}).ok
 page=c.new_page();page.goto(base+'/cms',wait_until='domcontentloaded')
 expect(page.get_by_text('Home · English',exact=True)).to_be_visible(timeout=30000)
 frame=page.frame_locator('iframe[title="AHOC website preview"]')
 expect(frame.locator('html')).to_have_attribute('lang','en',timeout=30000)
 frame.get_by_role('group',name='Language').locator('button[lang="am"]').click()
 expect(frame.locator('html')).to_have_attribute('lang','am',timeout=30000)
 expect(page.get_by_text('Home · Amharic',exact=True)).to_be_visible(timeout=30000)
 print('PASS client-side switch inside preview iframe updates composer context to Amharic',flush=True)
 frame.get_by_role('group',name='Language').locator('button[lang="en"]').click()
 expect(page.get_by_text('Home · English',exact=True)).to_be_visible(timeout=30000)
 print('PASS switch back updates composer context to English',flush=True)
 browser.close()
