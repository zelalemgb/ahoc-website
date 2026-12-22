/* No publish operations: local synthetic fixture only. Installed Chrome/Node. */
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process');
const base='http://127.0.0.1:18086';assert.equal(process.env.AHOC_NAV_TEST_ONLY,'LOCAL_SYNTHETIC_18086');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ahoc-nav-chrome-'));
const chrome=process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const child=spawn(chrome,['--headless=new','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost','about:blank'],{stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));let ws,seq=0,handlers=new Map(),publishRequests=[];
async function wait(fn,label,timeout=30000){const end=Date.now()+timeout;let last;while(Date.now()<end){try{last=await fn();if(last)return last}catch(e){last=e.message}await delay(150)}throw Error('Timed out: '+label+' (last='+JSON.stringify(last)+')');}
function send(method,params={}){return new Promise((resolve,reject)=>{const id=++seq;handlers.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
const frame="document.querySelector('iframe[title=\"AHOC website preview\"]')";
const doc=frame+'.contentDocument';
async function clickExpr(expr,label){await wait(()=>evaluate(`!!(${expr})&&(${expr}).offsetParent!==null&&!((${expr}).disabled)`),label);await evaluate(`(${expr}).click();true`)}
async function button(name){await clickExpr(`[...document.querySelectorAll('button')].find(x=>x.offsetParent!==null&&(x.textContent.trim()===${JSON.stringify(name)}||x.getAttribute('aria-label')===${JSON.stringify(name)}))`,name)}
async function pathState(p,label){await wait(()=>evaluate(`${frame}.contentWindow.location.pathname===${JSON.stringify(p)}&&${doc}.querySelector('[data-ahoc-rendered-path]')?.getAttribute('data-ahoc-rendered-path')===${JSON.stringify(p)}&&document.querySelector('select[aria-label="Website page"]').value===${JSON.stringify(p)}&&!document.querySelector('select[aria-label="Website page"]').disabled`),label)}
async function assertAway(){await wait(()=>evaluate('!![...document.querySelectorAll("button")].find(x=>x.textContent.trim()==="Return to draft page")&&!([...document.querySelectorAll("button")].some(x=>x.textContent.trim()==="Publish reviewed change"&&!x.disabled))&&document.body.innerText.includes("Saved draft for Home · English")'),'away from reviewed draft: publish unavailable')}
async function assertHome(){await wait(()=>evaluate(`${doc}.body.innerText.includes('TRANSITION REVIEW DRAFT')&&[...document.querySelectorAll('button')].some(x=>x.textContent.trim()==='Publish reviewed change'&&!x.disabled)`),'correct review target restores approval control')}
async function fill(selector,value){await evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return true})()`)}
async function json(p,method='GET',body){return evaluate(`fetch(${JSON.stringify(p)},{method:${JSON.stringify(method)},credentials:'same-origin',headers:{'Content-Type':'application/json'},body:${body?JSON.stringify(JSON.stringify(body)):'undefined'}}).then(async r=>{const j=await r.json();if(!r.ok)throw Error(JSON.stringify(j));return j})`)}
async function capture(file){const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(file,Buffer.from(shot.data,'base64'))}
(async()=>{try{
 const portfile=path.join(profile,'DevToolsActivePort');await wait(()=>fs.existsSync(portfile),'headless Chrome');
 const port=fs.readFileSync(portfile,'utf8').split('\n')[0];const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){const h=handlers.get(d.id);handlers.delete(d.id);if(d.error)h?.reject(Error(JSON.stringify(d.error)));else h?.resolve(d.result)}else if(d.method==='Network.requestWillBeSent'&&d.params.request.method==='POST'&&/\/api\/cms\/(agent|design-release)$/.test(d.params.request.url)){try{if(JSON.parse(d.params.request.postData).action==='publish')publishRequests.push(d.params.request.url)}catch{}}};
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable');await send('Emulation.setDeviceMetricsOverride',{width:1480,height:900,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:base+'/cms/login'});await wait(()=>evaluate('location.origin==='+JSON.stringify(base)+'&&document.querySelector("input")!==null'),'local sign-in');
 assert((await json('/api/cms/users/login','POST',{email:'preview@ahoc.local',password:'Local-Preview-Test-AHOC'})).user);
 await send('Page.navigate',{url:base+'/cms'});
 await wait(()=>evaluate('!!document.querySelector(".ahoc-workspace")&&document.querySelector(".ahoc-credit")?.textContent.includes("$")'),'hydrated studio');
 const original=(await json('/api/cms/site-copy?where[key][equals]=home.featured.emptyTitle&locale=en&draft=false')).docs[0].value;
 await fill('textarea[aria-label="Message the website agent"]','Change the hero text to TRANSITION REVIEW DRAFT');await button('Send request');await assertHome();await pathState('/en','Home draft');
 console.log('PASS exact Home draft review is visible and approval control enabled (not clicked)');
 // Monitor every paint, not merely a final poll. Also deliberately intercept
 // one click after the capture guard, simulating a router that leaves the
 // old page displayed while the new request has not committed yet.
 await evaluate(`(()=>{window.__reviewTrace=[];window.__reviewMonitoring=true;const sample=()=>{if(!window.__reviewMonitoring)return;const f=${frame},d=f?.contentDocument,actual=f?.contentWindow?.location.pathname,rendered=d?.querySelector('[data-ahoc-rendered-path]')?.getAttribute('data-ahoc-rendered-path'),select=document.querySelector('select[aria-label="Website page"]'),publish=[...document.querySelectorAll('button')].some(x=>x.textContent.trim()==='Publish reviewed change'&&x.offsetParent!==null&&!x.disabled);if(publish&&(actual!=='/en'||rendered!=='/en'))window.__reviewTrace.push({actual,rendered,selected:select?.value,publish});if(actual&&rendered===actual&&select&&!select.disabled&&select.value!==actual)window.__reviewTrace.push({actual,rendered,selected:select.value,publish});requestAnimationFrame(sample)};requestAnimationFrame(sample);return true})()`);
 const immediate=await evaluate(`(()=>{const a=${doc}.querySelector('header nav a[href="/en/spaces"]');a.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation()},{once:true});a.click();return ![...document.querySelectorAll('button')].some(x=>x.textContent.trim()==='Publish reviewed change'&&x.offsetParent!==null&&!x.disabled)&&document.querySelector('select[aria-label="Website page"]').disabled})()`);
 assert(immediate,'capture-phase guard must disarm synchronously on navigation click');
 await delay(750);assert(await evaluate(`${frame}.contentWindow.location.pathname==='/en'&&document.querySelector('select[aria-label="Website page"]').disabled&&![...document.querySelectorAll('button')].some(x=>x.textContent.trim()==='Publish reviewed change'&&!x.disabled)`),'must stay disarmed while old document remains');
 await button('Return to draft page');await pathState('/en','recover from interrupted transition');await assertHome();
 console.log('PASS synchronous capture guard disarms immediately and stays disarmed through an interrupted/delayed transition');
 await clickExpr(`${doc}.querySelector('header nav a[href="/en/whats-on"]')`,'desktop What’s On');await pathState('/en/whats-on','selector follows desktop navigation');await assertAway();
 assert(await evaluate('document.querySelector(".ahoc-composer-context").textContent.includes("Events · English")'));await clickExpr(`${doc}.querySelector('header nav a[href="/en/spaces"]')`,'desktop Spaces');await pathState('/en/spaces','selector follows Spaces');await assertAway();
 await clickExpr(`${doc}.querySelector('header a[href="/en"]')`,'logo home');await pathState('/en','return via logo');await assertHome();
 console.log('PASS desktop selector and composer follow navigation; approval unavailable away, restored only on exact Home draft');
 await button('Mobile preview');await wait(()=>evaluate(`${frame}.contentWindow.innerWidth===390&&!!${doc}.querySelector('header button[aria-label="Menu"]')`),'mobile frame and menu');
 await clickExpr(`${doc}.querySelector('header button[aria-label="Menu"]')`,'open mobile menu');
 assert(await evaluate(`!!${doc}.querySelector('nav[aria-label="Menu"]:not([hidden]) a[href="/en/whats-on"]')&&!!${doc}.querySelector('nav[aria-label="Menu"]:not([hidden]) a[href="/en/spaces"]')`));await capture('/tmp/AHOC-mobile-navigation-review.png');
 await evaluate(`(()=>{const w=${frame}.contentWindow;${doc}.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));return true})()`);
 await wait(()=>evaluate(`!!${doc}.querySelector('header button[aria-label="Menu"][aria-expanded="false"]')`),'Escape closes menu');
 await clickExpr(`${doc}.querySelector('header button[aria-label="Menu"]')`,'reopen mobile menu');
 await clickExpr(`${doc}.querySelector('nav[aria-label="Menu"]:not([hidden]) a[href="/en/whats-on"]')`,'mobile What’s On');await pathState('/en/whats-on','mobile selector');await assertAway();
 assert(await evaluate(`!!${doc}.querySelector('header button[aria-label="Menu"][aria-expanded="false"]')`));
 await button('Return to draft page');await pathState('/en','return button');await assertHome();
 console.log('PASS mobile navigation visible, keyboard closes it, links navigate and close disclosure, return-to-draft works');
 await clickExpr(`${doc}.querySelector('header button[lang="am"]')`,'switch Amharic');await pathState('/am','selector follows locale switch');await assertAway();
 assert(await evaluate('document.querySelector(".ahoc-composer-context").textContent.includes("Home · Amharic")'));
 assert(await evaluate(`document.querySelector('select[aria-label="Website page"]').selectedOptions[0].textContent==="Home"&&document.querySelector('[aria-label="Preview language"]').textContent==="Amharic"&&document.body.innerText.includes("Saved draft · other language")&&!document.body.innerText.includes("Saved draft · different page")`));
 console.log('PASS locale selector stays Home, separate Amharic language label and other-language draft status');
 await clickExpr(`${doc}.querySelector('header button[aria-label="ማውጫ"]')`,'Amharic mobile menu');
 await clickExpr(`${doc}.querySelector('nav[aria-label="ማውጫ"]:not([hidden]) a[href="/am/spaces"]')`,'Amharic Spaces');await pathState('/am/spaces','Amharic Spaces selector');await assertAway();
 await button('Return to draft page');await pathState('/en','language-specific review return');await assertHome();
 assert.equal((await json('/api/cms/site-copy?where[key][equals]=home.featured.emptyTitle&locale=en&draft=false')).docs[0].value,original);
 console.log('PASS Amharic mobile menu/context and locale-specific review guard; English draft preserved');
 await evaluate('window.__reviewMonitoring=false');
 const trace=await evaluate('window.__reviewTrace');assert.deepEqual(trace,[],'no frame may show approval or stale enabled selector on the wrong rendered path');
 console.log('PASS frame-by-frame monitor observed zero stale approval or enabled selector mismatches');
 assert.equal(publishRequests.length,0);console.log('PASS no publishing requests made');
}finally{if(ws)ws.close();child.kill('SIGTERM')}})().catch(e=>{console.error(e.message);process.exitCode=1});
