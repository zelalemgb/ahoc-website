/* Browser acceptance only against the separate, synthetic localhost fixture.
 * Uses the already-installed Chrome and Node WebSocket; no dependency installs.
 * Never clicks Publish, never connects to the hosted site. */
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process');
const base='http://127.0.0.1:18088';
assert.equal(process.env.AHOC_POLISH_TEST_ONLY,'LOCAL_SYNTHETIC_18088');
const chrome=process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ahoc-polish-chrome-'));
const child=spawn(chrome,['--headless=new','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','about:blank'],{stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));let ws,seq=0,handlers=new Map(),dialogs=[],nextDialog='dismiss',writes=[];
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
 ws.onmessage=event=>{const d=JSON.parse(event.data);if(d.id){const h=handlers.get(d.id);handlers.delete(d.id);if(d.error)h?.reject(Error(JSON.stringify(d.error)));else h?.resolve(d.result);}else if(d.method==='Network.requestWillBeSent'){const r=d.params.request;if(['POST','PATCH','PUT','DELETE'].includes(r.method)&&r.url.startsWith(base+'/api/cms/'))writes.push({method:r.method,url:r.url,...(r.url.includes('/api/cms/agent')||r.url.includes('/api/cms/design-release')||r.url.includes('/api/cms/public-launch')?{action:(()=>{try{return JSON.parse(r.postData??'{}').action}catch{return 'unknown'}})()}: {})});}else if(d.method==='Page.javascriptDialogOpening'){dialogs.push(d.params.message);const accept=nextDialog==='accept';nextDialog='dismiss';void send('Page.handleJavaScriptDialog',{accept});}};
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable');await send('Emulation.setDeviceMetricsOverride',{width:1480,height:900,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:base+'/cms/login'});
 await wait(()=>evaluate('location.origin==='+JSON.stringify(base)+'&&document.querySelector("input")!==null'),'local sign-in');
 const login=await evaluate(`fetch('/api/cms/users/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'preview@ahoc.local',password:'Local-Preview-Test-AHOC'})}).then(r=>r.ok)`);assert(login);
 await send('Page.navigate',{url:base+'/cms'});
 await wait(()=>evaluate('!!document.querySelector(".ahoc-workspace")&&document.querySelector(".ahoc-credit")?.textContent.includes("$")'),'hydrated studio');
 if(process.env.AHOC_POLISH_CONTRAST_ONLY!=='1'){
 await click('Manage content');
 await wait(()=>evaluate('!document.querySelector(".ahoc-content-manager")?.hidden&&document.querySelector(".ahoc-content-grid nav")?.offsetParent!==null'),'content manager visible');

 const postEvents=()=>writes.filter(w=>w.method==='POST'&&new URL(w.url).pathname==='/api/cms/events');
 const fld=selector=>evaluate(`${frame}.querySelector(${JSON.stringify(selector)})?.value`);
 const editorPath=()=>evaluate(`${frame}.location.pathname`);
 const heading=()=>evaluate("document.querySelector('.ahoc-content-edit-heading strong')?.textContent");
 const fullLink=()=>evaluate("document.querySelector('.ahoc-content-edit-heading a')?.getAttribute('href')");
 const saveDraft=async()=>{await wait(()=>evaluate(`!!${frame}?.querySelector('#action-save-draft')&&!${frame}.querySelector('#action-save-draft').disabled`),'native draft button enabled');await evaluate(`${frame}.querySelector('#action-save-draft').click();true`)};
 await section('Events');
 const runId=Date.now().toString(),eventTitle='FICTIONAL UX RETEST EVENT '+runId,eventSlug='fictional-ux-retest-event-'+runId;
 const beforeEvents=(await json('/api/cms/events?draft=true&locale=en')).totalDocs;
 await click('Create new');
 await wait(async()=>await editor()==='clean','native create editor');
 assert.equal(await editorPath(),'/cms/collections/events/create');
 await fill('#field-title',eventTitle,frame);
 await fill('#field-slug',eventSlug,frame);
 await wait(async()=>await editor()==='dirty','create form dirty');
 // Two clicks in the same browser task reproduce the duplicate retry window.
 await evaluate(`(()=>{const b=${frame}.querySelector('#action-save-draft');if(!b||b.disabled)throw Error('draft button missing');b.click();b.click();return true})()`);
 await wait(async()=>{const snap=await evaluate(`(()=>{const d=${frame};return {path:d?.location?.pathname,state:${state},marker:d?.querySelector('[data-ahoc-editor-state]')?.outerHTML,head:document.querySelector('.ahoc-content-edit-heading strong')?.textContent,body:d?.body?.innerText?.slice(0,300)}})()`);return snap.state==='clean'&&/^\/cms\/collections\/events\/\d+$/.test(snap.path)},'create transitions to saved record');
 const eventPath=await editorPath(),eventId=Number(eventPath.split('/').pop());
 assert(eventId>0);
 await wait(async()=>await heading()==='Editing saved record'&&await fullLink()===eventPath+'?locale=en','host heading and full editor now point to saved record');
 await wait(()=>evaluate(`document.querySelector(".ahoc-content-list").innerText.includes(${JSON.stringify(eventTitle)})`),'created event appears in list without manual refresh');
 assert.equal(postEvents().length,1,'a single create request for rapid retry');
 assert(new URL(postEvents()[0].url).searchParams.get('draft')==='true');
 let record=await json('/api/cms/events/'+eventId+'?draft=true&locale=en');
 assert.equal(record.title,eventTitle);assert.equal(record._status,'draft');
 console.log('PASS rapid Save Draft retry sends exactly one create request; native existing-record form, host title/link and list synchronize automatically');
 await fill('#field-title',eventTitle+' UPDATED',frame);await wait(async()=>await editor()==='dirty','created record edit dirty');
 await saveDraft();await wait(async()=>await editor()==='clean','existing record saved');
 await wait(()=>evaluate(`document.querySelector(".ahoc-content-list").innerText.includes(${JSON.stringify(eventTitle+' UPDATED')})`),'updated list automatically');
 assert.equal(postEvents().length,1,'subsequent save must not create again');
 record=await json('/api/cms/events/'+eventId+'?draft=true&locale=en');assert.equal(record.title,eventTitle+' UPDATED');
 assert.equal(record._status,'draft');assert.equal((await json('/api/cms/events?draft=true&locale=en')).totalDocs,beforeEvents+1);
 console.log('PASS subsequent edit saves to the same ID and does not create another event; one draft record only');
 await click('Close editor');await section('Homepage · Events');
 await card('home.whatsOn.kicker');
 await wait(async()=>await editor()==='clean','native published text loaded');
 const original=await fld('#field-value');assert(original);
 const copyPath=await editorPath(),copyId=Number(copyPath.split('/').pop());
 const beforeEn=await json('/api/cms/site-copy/'+copyId+'?draft=false&locale=en'),beforeAm=await json('/api/cms/site-copy/'+copyId+'?draft=false&locale=am');
 assert.equal(beforeEn.value,original);
 await fill('#field-value','FICTIONAL REVERT TEST DRAFT',frame);await wait(async()=>await editor()==='dirty','draft dirty');
 await saveDraft();await wait(async()=>await editor()==='clean','draft save clean');
 await wait(()=>evaluate(`!!${frame}.querySelector('#action-revert-to-published')`),'native revert control');
 assert.equal(await fld('#field-value'),'FICTIONAL REVERT TEST DRAFT');
 assert.equal((await json('/api/cms/site-copy/'+copyId+'?draft=false&locale=en')).value,original);
 await evaluate(`${frame}.querySelector('#action-revert-to-published').click();true`);
 await wait(()=>evaluate(`!!${frame}.querySelector('#confirm-cancel')`),'native revert confirmation');
 await evaluate(`${frame}.querySelector('#confirm-cancel').click();true`);
 await wait(()=>evaluate(`!${frame}.querySelector('#confirm-cancel')`),'cancelled modal');
 assert.equal(await fld('#field-value'),'FICTIONAL REVERT TEST DRAFT');
 assert.equal((await json('/api/cms/site-copy/'+copyId+'?draft=true&locale=en')).value,'FICTIONAL REVERT TEST DRAFT');
 console.log('PASS cancel Revert leaves the saved unpublished draft intact and does not refresh/discard it');
 await evaluate(`${frame}.querySelector('#action-revert-to-published').click();true`);
 await wait(()=>evaluate(`!!${frame}.querySelector('#confirm-action')`),'reopen confirmation');
 await evaluate(`${frame}.querySelector('#confirm-action').click();true`);
 await wait(async()=>await editor()==='clean'&&await fld('#field-value')===original,'automatically restored published baseline without manual reload');
 assert.equal(await editorPath(),copyPath);assert.equal(await fullLink(),copyPath+'?locale=en');
 await wait(()=>evaluate('!document.querySelector(".ahoc-content-list").innerText.includes("FICTIONAL REVERT TEST DRAFT")'),'list automatically refreshed');
 assert.equal((await json('/api/cms/site-copy/'+copyId+'?draft=false&locale=en')).value,beforeEn.value);
 assert.equal((await json('/api/cms/site-copy/'+copyId+'?draft=true&locale=en')).value,beforeEn.value);
 assert.equal((await json('/api/cms/site-copy/'+copyId+'?draft=false&locale=am')).value,beforeAm.value);
 console.log('PASS confirmed native Revert restores the original value/form and list automatically, retains exact ID and English locale, published English and Amharic text unchanged');
 await click('Close editor');await click('Back to studio');
 }
 await wait(()=>evaluate(`!!${mainFrame}?.querySelector('header')`),'website preview');
 async function contrastProbe(){
  return evaluate(`(()=>{const d=${mainFrame},w=d.defaultView,h=d.querySelector('header'),f=d.querySelector('footer'),logo=h.querySelector('a[aria-label]'),word=logo.querySelector('span');const bg=w.getComputedStyle(h).backgroundColor,fg=w.getComputedStyle(word).color;const rgb=s=>s.match(/[0-9.]+/g).map(Number);const lum=s=>rgb(s).slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);const l=[lum(bg),lum(fg)].sort((a,b)=>b-a);return {bg,fg,ratio:(l[0]+.05)/(l[1]+.05),opaque:!bg.startsWith('rgba')||rgb(bg)[3]===1,sticky:w.getComputedStyle(h).position,footerTop:f.getBoundingClientRect().top,footerHeight:f.getBoundingClientRect().height,headerBottom:h.getBoundingClientRect().bottom,width:w.innerWidth,height:w.innerHeight,scrollY:w.scrollY,logoLoaded:!!logo.querySelector('img')?.naturalWidth}})()`);
 }
 await evaluate("document.querySelector('button[aria-label=\"Mobile preview\"]').click();true");await wait(()=>evaluate(`${mainFrame}?.defaultView?.innerWidth===390`),'mobile preview 390px');
 await evaluate(`${mainFrame}.defaultView.scrollTo({top:${mainFrame}.scrollingElement.scrollHeight,behavior:'instant'});true`);
 await delay(400);const mobile=await contrastProbe();assert.equal(mobile.sticky,'sticky');assert(mobile.opaque&&mobile.ratio>=4.5&&mobile.logoLoaded);assert(mobile.footerTop<mobile.headerBottom,'mobile footer really overlaps sticky header: '+JSON.stringify(mobile));
 console.log('PASS mobile footer behind sticky header; opaque surface and text contrast '+mobile.ratio.toFixed(2)+':1');
 await evaluate("document.querySelector('button[aria-label=\"Desktop preview\"]').click();true");await wait(()=>evaluate(`${mainFrame}?.defaultView?.innerWidth>800`),'desktop preview');
 await evaluate(`${mainFrame}.defaultView.scrollTo({top:${mainFrame}.scrollingElement.scrollHeight,behavior:'instant'});true`);
 await delay(250);const desktop=await contrastProbe();assert(desktop.opaque&&desktop.ratio>=4.5&&desktop.logoLoaded);assert.equal(desktop.sticky,'sticky');
 console.log('PASS desktop sticky header remains opaque with text contrast '+desktop.ratio.toFixed(2)+':1 after scrolling to footer');
 assert(!writes.some(w=>(w.url.includes('/api/cms/agent')||w.url.includes('/api/cms/design-release')||w.url.includes('/api/cms/public-launch'))&&/publish|apply|start|deploy|activate/i.test(w.action??'')),'no workspace publish/agent/design mutation');
 const eventWrites=writes.filter(w=>new URL(w.url).pathname.startsWith('/api/cms/events'));
 assert(eventWrites.every(w=>new URL(w.url).searchParams.get('draft')==='true'),'event never published');
 console.log(process.env.AHOC_POLISH_CONTRAST_ONLY==='1'?'PASS read-only contrast check; no CMS content or release/agent mutation':'PASS no Publish controls clicked or release/agent write requests; only synthetic event draft saves and explicit native revert to unchanged seeded published baseline');
}finally{if(ws)ws.close();child.kill('SIGTERM');}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
