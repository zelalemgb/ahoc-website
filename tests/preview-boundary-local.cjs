/* Browser acceptance only against the separate, synthetic localhost fixture.
 * Uses the already-installed Chrome and Node WebSocket; no dependency installs.
 * Never clicks Publish, never connects to the hosted site. */
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process');
const base='http://localhost:18083';
assert.equal(process.env.AHOC_BOUNDARY_TEST_ONLY,'LOCAL_SYNTHETIC_18083');
const chrome=process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ahoc-boundary-chrome-'));
const child=spawn(chrome,['--headless=new','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','about:blank'],{stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));let ws,seq=0,handlers=new Map(),dialogs=[],nextDialog='dismiss';
async function wait(fn,label,timeout=30000){const end=Date.now()+timeout;let last;while(Date.now()<end){try{last=await fn();if(last)return last;}catch(e){last=e.message;}await delay(150);}throw Error('Timed out: '+label+' (last='+JSON.stringify(last)+')');}
function send(method,params={}){return new Promise((resolve,reject)=>{const id=++seq;handlers.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
const buttonExpr=(name,selector='button',root='document')=>`[...${root}.querySelectorAll(${JSON.stringify(selector)})].find(x=>x.offsetParent!==null&&x.textContent.trim()===${JSON.stringify(name)})`;
async function click(name,root='document',selector='button'){const e=buttonExpr(name,selector,root);await wait(()=>evaluate(`!!(${e})&&!((${e}).disabled)`),'button '+name);await evaluate(`(${e}).click();true`);}
const frame="document.querySelector('iframe[title=\"Section record editor\"]')?.contentDocument",state=`${frame}?.querySelector('[data-ahoc-editor-state]')?.getAttribute('data-ahoc-editor-state')`;
const editor=()=>evaluate(state),mainFrame="document.querySelector('iframe[title=\"AHOC website preview\"]')?.contentDocument";
async function fill(selector,value,doc='document'){await evaluate(`(()=>{const el=${doc}.querySelector(${JSON.stringify(selector)});if(!el)throw Error('missing input');const W=el.ownerDocument.defaultView;const cls=el.tagName==='TEXTAREA'?W.HTMLTextAreaElement:W.HTMLInputElement;Object.getOwnPropertyDescriptor(cls.prototype,'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new W.Event('input',{bubbles:true}));el.dispatchEvent(new W.Event('change',{bubbles:true}));return true})()`);}
async function card(key){const e=`[...document.querySelectorAll('.ahoc-content-card')].find(x=>x.textContent.includes(${JSON.stringify(key)}))?.querySelector('button')`;await wait(()=>evaluate(`!!(${e})`),'card '+key);await evaluate(`(${e}).click();true`);}
async function section(name){await click(name,"document.querySelector('.ahoc-content-grid nav')");}
async function prompt(text){await fill('textarea[aria-label="Message the website agent"]',text);await wait(()=>evaluate('!document.querySelector(\'button[aria-label="Send request"]\').disabled'),'send enabled');await evaluate('document.querySelector(\'button[aria-label="Send request"]\').click();true');}
async function json(p){return evaluate(`fetch(${JSON.stringify(p)},{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()})`);}
(async()=>{
try{
 const portfile=path.join(profile,'DevToolsActivePort');await wait(()=>fs.existsSync(portfile),'headless Chrome');
 const port=fs.readFileSync(portfile,'utf8').split('\n')[0];const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=event=>{const d=JSON.parse(event.data);if(d.id){const h=handlers.get(d.id);handlers.delete(d.id);if(d.error)h?.reject(Error(JSON.stringify(d.error)));else h?.resolve(d.result);}else if(d.method==='Page.javascriptDialogOpening'){dialogs.push(d.params.message);const accept=nextDialog==='accept';nextDialog='dismiss';void send('Page.handleJavaScriptDialog',{accept});}};
 await send('Page.enable');await send('Runtime.enable');await send('Page.navigate',{url:base+'/cms/login'});
 await wait(()=>evaluate('location.origin==='+JSON.stringify(base)+'&&document.querySelector("input")!==null'),'local sign-in');
 const login=await evaluate(`fetch('/api/cms/users/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'preview@ahoc.local',password:'Local-Preview-Test-AHOC'})}).then(r=>r.ok)`);assert(login);
 await send('Page.navigate',{url:base+'/cms'});
 await wait(()=>evaluate('!!document.querySelector(".ahoc-workspace")&&document.querySelector(".ahoc-credit")?.textContent.includes("$")'),'hydrated studio');
 await click('Manage content');
 await wait(()=>evaluate('!document.querySelector(".ahoc-content-manager")?.hidden&&document.querySelector(".ahoc-content-grid nav")?.offsetParent!==null'),'content manager visible');
 await section('Homepage · Events');
 await card('home.whatsOn.kicker');await wait(async()=>await editor()==='clean','clean kicker form');
 const initial=await evaluate(`${frame}.querySelector('#field-value').value`);
 assert(initial);
 const prior=dialogs.length;await section('Spaces');
 await wait(()=>evaluate('!document.querySelector(\'iframe[title="Section record editor"]\')'),'clean section closes');
 assert.equal(dialogs.length,prior,'clean editor warned');console.log('PASS clean Homepage Events Kicker switched section without prompt');
 await card('auditorium');await wait(async()=>await editor()==='clean','clean auditorium form');
 assert(await evaluate(`${frame}.querySelector('#field-title').value.includes('Auditorium')`));
 await click('Close editor');await wait(()=>evaluate('!document.querySelector(\'iframe[title="Section record editor"]\')'),'clean auditorium closes');
 assert.equal(dialogs.length,prior);console.log('PASS clean Spaces Auditorium closed without prompt');
 await section('Homepage · Events');await card('home.whatsOn.kicker');await wait(async()=>await editor()==='clean','kicker clean again');
 await fill('#field-value','BOUNDARY UNSAVED KICKER',frame);await wait(async()=>await editor()==='dirty','native form marked dirty');
 await section('Spaces');await wait(()=>dialogs.length===prior+1,'dirty warning');assert(dialogs.at(-1).includes('unsaved changes'));assert.equal(await editor(),'dirty');
 console.log('PASS dirty editor warns; cancel protects unsaved value');
 nextDialog='accept';await section('Spaces');await wait(()=>evaluate('!document.querySelector(\'iframe[title="Section record editor"]\')'),'confirmed discard');
 assert.equal(dialogs.length,prior+2);
 await section('Homepage · Events');await card('home.whatsOn.kicker');await wait(async()=>await editor()==='clean','reopened kicker');
 assert.equal(await evaluate(`${frame}.querySelector('#field-value').value`),initial);
 await fill('#field-value','BOUNDARY SAVED KICKER',frame);await wait(async()=>await editor()==='dirty','edited value');
 await wait(()=>evaluate(`!${frame}.querySelector('#action-save-draft')?.disabled&&!!${frame}.querySelector('#action-save-draft')`),'Save Draft');
 await evaluate(`${frame}.querySelector('#action-save-draft').click();true`);
 await wait(async()=>await editor()==='clean','saved draft clean');
 await section('Spaces');await wait(()=>evaluate('!document.querySelector(\'iframe[title="Section record editor"]\')'),'saved draft closes');
 assert.equal(dialogs.length,prior+2);console.log('PASS saved draft is clean and does not warn on switching');
 await click('Back to studio');
 const published=(await json('/api/cms/site-copy?where[key][equals]=home.featured.emptyTitle&locale=en&draft=false')).docs[0].value;
 await prompt('Change the hero text to BOUNDARY TEST HERO');await wait(()=>evaluate(`${mainFrame}?.querySelector('h1,h2')?.ownerDocument.body.innerText.includes('BOUNDARY TEST HERO')`),'hero draft in preview');
 await prompt('Make the hero have a larger headline and reduce the mobile padding to 24px');
 await wait(()=>evaluate('!!document.querySelector(\'iframe[title="Unpublished candidate: English · desktop"]\')?.contentDocument?.querySelector("#ahoc-design-candidate")'),'design preview loaded');
 const dframe='document.querySelector(\'iframe[title="Unpublished candidate: English · desktop"]\')?.contentDocument';
 assert(await evaluate(`${dframe}.body.innerText.includes(${JSON.stringify(published)})`));
 assert(!await evaluate(`${dframe}.body.innerText.includes("BOUNDARY TEST HERO")`));
 assert(await evaluate('document.body.innerText.includes("Design-only preview.")'));
 assert(await evaluate('document.body.innerText.includes("Separate content drafts stay saved")'));
 const candidate=(await json('/api/cms/design-release')).candidate.id;
 console.log('PASS design-only preview shows published content with clear scope notice');
 await click('Close preview without publishing');
 await wait(()=>evaluate(`${mainFrame}?.body.innerText.includes("BOUNDARY TEST HERO")`),'restored hero draft');
 assert((await json('/api/cms/design-release')).active.id==='initial-v1');
 assert((await json('/api/cms/design-release')).candidate.id===candidate);
 assert((await json('/api/cms/site-copy?where[key][equals]=home.featured.emptyTitle&locale=en&draft=false')).docs[0].value===published);
 console.log('PASS closing design automatically restores the previous content draft; published website and design candidate unchanged');
 await click('Open saved design preview');
 await wait(()=>evaluate('!!document.querySelector(\'iframe[title="Unpublished candidate: English · desktop"]\')?.contentDocument?.querySelector("#ahoc-design-candidate")'),'reopen candidate');
 await click('Return to saved content draft');
 await wait(()=>evaluate(`${mainFrame}?.body.innerText.includes("BOUNDARY TEST HERO")`),'explicit restored content');
 assert((await json('/api/cms/design-release')).candidate.id===candidate);
 console.log('PASS explicit return to content draft preserves saved unpublished design');
 console.log('PASS all tests isolated, no published changes');
}finally{if(ws)ws.close();child.kill('SIGTERM');}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
