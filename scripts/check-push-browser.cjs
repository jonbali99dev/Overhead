const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
(async()=>{
const server=spawn(process.execPath,['server.mjs','--port','3210'],{cwd:require('node:path').resolve(__dirname,'..'),env:{...process.env,OVERHEAD_LOCAL_SYNC:'1'},stdio:'ignore'});
for(let i=0;i<30;i++){try{await fetch('http://127.0.0.1:3210/api/control');break;}catch{await new Promise(r=>setTimeout(r,100));}}
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try{
const contexts=[];const errors=[];
async function device(){const c=await browser.newContext({viewport:{width:1440,height:1080}});contexts.push(c);await c.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname!=='127.0.0.1')return route.fulfill({contentType:'text/html',body:'<body style="background:#f2f0e8">Sample menu fixture</body>'});if(u.pathname==='/api/aircraft')return route.fulfill({json:{observedAt:Date.now(),aircraft:[]}});if(u.pathname==='/api/metro')return route.fulfill({json:{observedAt:Date.now(),departures:[]}});if(u.pathname==='/api/sample-revision')return route.fulfill({json:{revision:'a'.repeat(64)}});return route.continue();});return c;}
const ca=await device(),cp=await device(),cb=await device(),ct=await device();
const a=await ca.newPage(),p=await cp.newPage(),b=await cb.newPage(),t=await ct.newPage();
for(const page of [a,p,b,t])page.on('pageerror',e=>errors.push(e.message));

await a.goto('http://127.0.0.1:3210/');
await a.waitForFunction(()=>!document.querySelector('#save-settings').disabled&&document.querySelectorAll('.settings-block').length>5);
assert.equal(await a.locator('.header-actions > *').count(),2);assert.equal(await a.locator('#export,.shared-control-panel').count(),0);
await a.selectOption('[data-setting=source]','sample');
await a.locator('#font-settings > summary').click();await a.selectOption('#display-font','georgia');
const metro=a.locator('.settings-block').filter({has:a.locator('#metro-enabled')});assert.equal(await metro.evaluate(e=>e.open),false);
await a.check('#metro-enabled');assert.equal(await metro.evaluate(e=>e.open),false);
const clock=a.locator('.settings-block').filter({has:a.locator('[data-setting=clockEnabled]')});await a.check('[data-setting=clockEnabled]');assert.equal(await clock.evaluate(e=>e.open),false);
await a.waitForTimeout(3500);assert.equal((await a.evaluate(()=>fetch('/api/control').then(r=>r.json()))).settings,null);
await a.click('#save-settings');await a.waitForFunction(()=>document.querySelector('#last-edited').textContent!=='—');
await p.goto('http://127.0.0.1:3210/sample');await p.waitForFunction(()=>getComputedStyle(document.getElementById('stage')).fontFamily.includes('Georgia'));
assert.equal(await p.locator('button,input,select').count(),0);
await b.goto('http://127.0.0.1:3210/control');await b.waitForFunction(()=>!document.querySelector('#save-settings').disabled);
await b.locator('#font-settings > summary').click();await b.selectOption('#display-font','arial');await b.waitForTimeout(3500);
assert.ok((await p.locator('#stage').evaluate(e=>getComputedStyle(e).fontFamily)).includes('Georgia'));
let reloads=0;p.on('framenavigated',f=>{if(f===p.mainFrame())reloads++});
await b.click('#save-settings');await p.waitForFunction(()=>getComputedStyle(document.getElementById('stage')).fontFamily.startsWith('Arial'));await p.waitForTimeout(1200);assert.ok(reloads>=1);
await a.waitForFunction(()=>document.querySelector('#display-font').value==='arial');
await a.selectOption('#display-font','mono');await b.selectOption('#display-font','georgia');await b.click('#save-settings');
await p.waitForFunction(()=>getComputedStyle(document.getElementById('stage')).fontFamily.includes('Georgia'));await a.waitForTimeout(3500);assert.equal(await a.locator('#display-font').inputValue(),'mono');
const before=await a.evaluate(()=>fetch('/api/control').then(r=>r.json()));const oldReloads=reloads;assert.equal(await a.locator('#refresh-screens').count(),0);assert.ok(await a.locator('.manual-refresh-hint').isVisible());await p.reload();
await p.waitForTimeout(4000);assert.ok(reloads>oldReloads);const after=await a.evaluate(()=>fetch('/api/control').then(r=>r.json()));assert.equal(after.settings.fontFamily,'georgia');assert.equal(after.updatedAt,before.updatedAt);
await a.click('#save-settings');await p.waitForFunction(()=>getComputedStyle(document.getElementById('stage')).fontFamily.includes('Courier'));
let reads=0;for(const page of [a,p,b])page.on('request',request=>{const url=new URL(request.url());if(url.pathname==='/api/control'&&request.method()==='GET')reads++;});await a.waitForTimeout(500);const idleStart=reads;await a.waitForTimeout(7500);assert.equal(reads,idleStart,'idle screens must not poll settings');
await a.setViewportSize({width:390,height:844});await a.waitForTimeout(300);assert.ok(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await a.screenshot({path:'/tmp/overhead-publish-mobile.png',fullPage:true});
assert.deepEqual(errors,[]);console.log('PASS: draft isolation, two editors, last publication wins, automatic projector reload, manual browser refresh preserves draft, idle settings reads stay zero, saved timestamp, collapsed Metro/Clock toggles, passive projector, mobile layout.');
}finally{for(const context of browser.contexts())for(const page of context.pages())await page.unrouteAll({behavior:'ignoreErrors'});await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exit(1)});
