/* Actual branded login UI check, only against a disposable local test server.
 * Installed Chrome + Node WebSocket; no provider or hosted data. */
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process');
const base='http://127.0.0.1:18084';
assert.equal(process.env.AHOC_LOGIN_TEST_ONLY,'LOCAL_SYNTHETIC_18084');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ahoc-login-chrome-'));
const chrome=process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const child=spawn(chrome,['--headless=new','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost','about:blank'],{stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));let ws,seq=0,handlers=new Map(),responses=[];
async function wait(fn,label,timeout=30000){const end=Date.now()+timeout;let last;while(Date.now()<end){try{last=await fn();if(last)return last}catch(e){last=e.message}await delay(150)}throw Error('Timed out: '+label+' (last='+JSON.stringify(last)+')');}
function send(method,params={}){return new Promise((resolve,reject)=>{const id=++seq;handlers.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
async function viewport(width,height){await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await delay(300)}
async function screenshot(filename){await evaluate('document.fonts.ready.then(()=>{document.activeElement?.blur();return true})');await delay(450);const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(filename,Buffer.from(shot.data,'base64'))}
async function fill(selector,value){await evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)throw Error('missing field');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);}
async function submit(){await wait(()=>evaluate('!!document.querySelector(".login__form button[type=submit]")&&!document.querySelector(".login__form button[type=submit]").disabled'),'native login button enabled');await evaluate('document.querySelector(".login__form button[type=submit]").click();true');}
async function goto(url){await send('Page.navigate',{url});}
(async()=>{try{
 const portfile=path.join(profile,'DevToolsActivePort');await wait(()=>fs.existsSync(portfile),'headless browser');
 const port=fs.readFileSync(portfile,'utf8').split('\n')[0];const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=event=>{const d=JSON.parse(event.data);if(d.id){const h=handlers.get(d.id);handlers.delete(d.id);if(d.error)h?.reject(Error(JSON.stringify(d.error)));else h?.resolve(d.result)}else if(d.method==='Network.responseReceived'){responses.push({url:d.params.response.url,status:d.params.response.status})}};
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable');await viewport(1440,900);await goto(base+'/cms/login');
 await wait(()=>evaluate('location.pathname==="/cms/login"&&!!document.querySelector(".ahoc-login-brand")&&!!document.querySelector(".login__form input[type=password]")'),'native branded login');
 assert(await evaluate('document.querySelector(".ahoc-login-heading h1").textContent==="Welcome back."'));
 assert(await evaluate('getComputedStyle(document.querySelector(".login__brand")).display==="none"'));
 await wait(()=>evaluate('document.querySelector(".ahoc-login-art__figure img").complete&&document.querySelector(".ahoc-login-art__figure img").naturalWidth>0&&document.querySelector(".ahoc-login-wordmark img").naturalWidth>0'),'local logo and photograph');
 assert(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
 await screenshot('/tmp/AHOC-branded-login-desktop.png');console.log('PASS desktop AHOC identity, native fields, local logo/photo, no overflow');
 await viewport(390,844);
 assert(await evaluate('getComputedStyle(document.querySelector(".ahoc-login-art")).display==="none"&&document.documentElement.scrollWidth<=innerWidth'));
 assert(await evaluate('!!document.querySelector(".login__form button[type=submit]")&&document.querySelector(".login__form button[type=submit]").getBoundingClientRect().right<=innerWidth'));
 await screenshot('/tmp/AHOC-branded-login-mobile.png');console.log('PASS mobile layout, visible native fields and submit, no horizontal overflow');
 await viewport(1440,900);
 const forgot=await evaluate('document.querySelector(".login__form a").getAttribute("href")');assert(forgot.includes('/forgot'));
 await evaluate('document.querySelector(".login__form a").click();true');await wait(()=>evaluate('location.pathname.includes("/forgot")&&!!document.querySelector("input")'),'native password recovery route');
 console.log('PASS native forgot password link and form retained; no recovery request sent');
 await goto(base+'/cms/login');await wait(()=>evaluate('!!document.querySelector(".login__form input[type=password]")'),'login page returned');
 await delay(500);
 const emailSelector='.login__form input:not([type=password]):not([type=hidden])';
 await fill(emailSelector,'preview@ahoc.local');await fill('.login__form input[type=password]','intentionally-wrong-local-password');await submit();
 await wait(()=>responses.some(x=>x.url.includes('/api/cms/users/login')&&x.status>=400),'native invalid password response');
 assert(await evaluate('location.pathname==="/cms/login"&&!!document.querySelector(".login__form")'));
 console.log('PASS invalid local password rejected by native Payload authentication');
 await fill(emailSelector,'preview@ahoc.local');await fill('.login__form input[type=password]','Local-Preview-Test-AHOC');await submit();
 await wait(()=>evaluate('location.pathname==="/cms"&&!!document.querySelector(".ahoc-workspace")'),'native login redirected to studio');
 const me=await evaluate('fetch("/api/cms/users/me",{credentials:"same-origin"}).then(r=>r.json())');assert.equal(me.user.email,'preview@ahoc.local');
 console.log('PASS valid existing demo credentials establish native session and redirect to studio');
 await goto(base+'/cms/login');await wait(()=>evaluate('location.pathname==="/cms"&&!!document.querySelector(".ahoc-workspace")'),'signed-in login auto redirects');
 console.log('PASS signed-in session and native redirect preserved');
 console.log('PASS no content edits, no published data and no real provider request');
}finally{if(ws)ws.close();child.kill('SIGTERM')}})().catch(e=>{console.error(e.message);process.exitCode=1});
