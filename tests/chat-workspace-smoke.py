"""Actual UI + automatic private previews. No real API or hosted data."""
import os
from playwright.sync_api import sync_playwright,expect
base=os.environ['AHOC_TEST_BASE'];db=os.environ['AHOC_TEST_DB'];pw=os.environ['AHOC_TEST_PASSWORD']
assert base=='http://127.0.0.1:18082' and db=='postgres://postgres@127.0.0.1:55433/ahoc_release' and os.environ.get('AHOC_TEST_ONLY_CONFIRM')=='LOCAL_EPHEMERAL_FIXTURES'
def login(context):
 r=context.request.post(base+'/api/cms/users/login',data={'email':'preview@ahoc.local','password':pw});assert r.ok,r.text()[:300]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-dev-shm-usage'])
 c=browser.new_context(viewport={'width':1480,'height':900}); login(c)
 separate=browser.new_context();login(separate)
 page=c.new_page();page.on('dialog',lambda d:d.accept());page.goto(base+'/cms',wait_until='domcontentloaded')
 expect(page.get_by_text('Website studio',exact=True)).to_be_visible(timeout=45000)
 expect(page.get_by_role('textbox',name='Message the website agent')).to_be_visible()
 def send(msg):
  box=page.get_by_role('textbox',name='Message the website agent');box.fill(msg);expect(page.get_by_role('button',name='Send request')).to_be_enabled(timeout=20000);box.press('Enter')
 # The exact request from Zelalem's screenshot should resolve without internal keys or any API spend.
 send('Change the hero text to Coming soon')
 frame=page.frame_locator('iframe[title="AHOC website preview"]')
 expect(frame.get_by_role('heading',name='Coming soon',exact=True)).to_be_visible(timeout=45000)
 expect(page.get_by_text('$10.00',exact=False)).to_be_visible()
 send('Change the hero text to Stay tuned')
 expect(frame.get_by_role('heading',name='Stay tuned',exact=True)).to_be_visible(timeout=45000)
 expect(page.get_by_role('button',name='Publish reviewed change')).to_be_enabled(timeout=15000)
 assert 'Stay tuned' not in separate.request.get(base+'/en').text()
 print('PASS user screenshot hero edit resolves semantic target, revises same draft, zero credit spent',flush=True)
 send('Change the homepage headline to FIRST CHAT TEST HEADLINE')
 frame=page.frame_locator('iframe[title="AHOC website preview"]');expect(frame.get_by_role('heading',name='FIRST CHAT TEST HEADLINE')).to_be_visible(timeout=45000)
 expect(page.get_by_role('button',name='Publish reviewed change')).to_be_enabled(timeout=15000)
 assert 'FIRST CHAT TEST HEADLINE' not in separate.request.get(base+'/en').text()
 print('PASS first chat message rendered automatically as private draft; published site unchanged',flush=True)
 send('Change the same homepage headline to SECOND CHAT TEST HEADLINE')
 expect(frame.get_by_role('heading',name='SECOND CHAT TEST HEADLINE')).to_be_visible(timeout=45000)
 expect(page.get_by_role('button',name='Publish reviewed change')).to_be_enabled(timeout=15000)
 assert 'SECOND CHAT TEST HEADLINE' not in separate.request.get(base+'/en').text()
 print('PASS successive prompt revised the same unpublished draft without manual save or preview',flush=True)
 # Q&A must not delete the active preview nor publish any change.
 send('What do you think of this? Advice only, do not change anything.')
 expect(page.get_by_text('This is advice only.',exact=True)).to_be_visible(timeout=20000)
 expect(page.get_by_role('button',name='Publish reviewed change')).to_be_enabled(timeout=15000)
 page.get_by_role('button',name='Publish reviewed change').click()
 expect(page.get_by_text('Approved change published',exact=True)).to_be_visible(timeout=20000)
 assert 'SECOND CHAT TEST HEADLINE' in separate.request.get(base+'/en').text()
 print('PASS explicit staff confirmation published exact reviewed draft after a nonmutating chat turn',flush=True)
 send('Reduce the homepage hero card padding on mobile to 24px; keep desktop unchanged')
 draft_frame=page.frame_locator('iframe[title="Unpublished candidate: English · desktop"]')
 expect(draft_frame.locator('#ahoc-design-candidate')).to_be_attached(timeout=45000)
 expect(page.get_by_role('button',name='I reviewed this exact view')).to_be_enabled(timeout=20000)
 assert page.get_by_role('button',name='Approve and publish exact design revision').is_disabled()
 assert 'data-design-revision="initial-v1"' in separate.request.get(base+'/en').text()
 print('PASS auto-selected Codex and rendered validated design candidate without Validate/Open clicks; publish requires review',flush=True)
 page.screenshot(path='/tmp/ahoc-chat-preview-test.png',full_page=False)
 page.set_viewport_size({'width':390,'height':844});expect(page.get_by_role('button',name='Conversation',exact=True)).to_be_visible();page.get_by_role('button',name='Conversation',exact=True).click();expect(page.get_by_role('textbox',name='Message the website agent')).to_be_visible();page.screenshot(path='/tmp/ahoc-chat-mobile-test.png');page.set_viewport_size({'width':1480,'height':900})
 page.reload();expect(page.get_by_text('Change the homepage headline to FIRST CHAT TEST HEADLINE',exact=True)).to_be_visible(timeout=30000)
 expect(page.get_by_text('Change the same homepage headline to SECOND CHAT TEST HEADLINE',exact=True)).to_be_visible(timeout=20000)
 print('PASS persisted conversation history reload',flush=True)
 browser.close()
