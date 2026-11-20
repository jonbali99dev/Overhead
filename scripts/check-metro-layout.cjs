// Requires Playwright and Chromium. Set PLAYWRIGHT_MODULE_PATH / CHROMIUM_PATH if installed outside this project.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
(async()=>{
 const server=spawn(process.execPath,['server.mjs','--port','3214'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,OVERHEAD_LOCAL_SYNC:'1'},stdio:'ignore'});
 let browser;
 try{
  for(let i=0;i<50;i++){try{await fetch('http://127.0.0.1:3214/api/control');break;}catch{await new Promise(r=>setTimeout(r,100));}}
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const errors=[];let unavailable=false;
  async function device(){
   const ctx=await browser.newContext({viewport:{width:1440,height:1080}});
   await ctx.route('**/*',route=>{
    const u=new URL(route.request().url());if(u.hostname!=='127.0.0.1')return route.fulfill({contentType:'text/html',body:'<body>Sample menu fixture</body>'});
    if(u.pathname==='/api/metro'&&unavailable)return route.fulfill({status:503,json:{code:'NOT_CONFIGURED',error:'Metro live times are not configured'}});
    if(u.pathname==='/api/metro')return route.fulfill({json:{observedAt:Date.now(),departures:['Tallawong','Bankstown'].flatMap((destination,n)=>[1,4,8,12,16].map(minutes=>({destination,time:new Date(Date.now()+(minutes+n)*60000).toISOString(),realtime:true})))}});
    if(u.pathname==='/api/aircraft')return route.fulfill({json:{observedAt:Date.now(),aircraft:[]}});
    if(u.pathname==='/api/sample-revision')return route.fulfill({json:{revision:'a'.repeat(64)}});
    return route.continue();
   });const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));return page;
  }
  const a=await device(),p=await device();
  await a.goto('http://127.0.0.1:3214/');await a.waitForFunction(()=>!document.querySelector('#save-settings').disabled);
  await a.selectOption('[data-setting=source]','sample');await a.locator('.metro-settings > summary').click();await a.check('#metro-enabled');
  assert.equal(await a.locator('#metro-combined').count(),1,'combined Metro controls exist');
  const slider=async(id,value)=>{await a.locator('#'+id).fill(String(value));await a.locator('#'+id).dispatchEvent('input');};
  await a.check('#metro-combined');await slider('metro-tallawong-count',1);await slider('metro-bankstown-count',1);
  await a.waitForFunction(()=>/^(Due|[0-9]+ min)$/.test(document.querySelector('.metro-next')?.textContent||''));
  const geometry=()=>a.evaluate(()=>[...document.querySelectorAll('.metro-direction')].map(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height,top:r.top};}));
  const start=await geometry();await slider('metro-tallawong-position',25);const movedA=await geometry();assert.ok(movedA[0].left>start[0].left+10);assert.ok(Math.abs(movedA[1].left-start[1].left)<1);
  await slider('metro-bankstown-position',75);const movedB=await geometry();assert.ok(movedB[1].left<movedA[1].left-10);assert.ok(Math.abs(movedB[0].left-movedA[0].left)<1);
  assert.ok(movedB[0].right<=movedB[1].left);
  await slider('metro-tallawong-position',100);const contactA=await geometry();assert.ok(Math.abs(contactA[1].left-movedB[1].left)<1,'moving Tallawong into Bankstown must not move Bankstown');
  await slider('metro-bankstown-position',0);const contactB=await geometry();assert.ok(Math.abs(contactB[0].left-contactA[0].left)<1,'moving Bankstown into Tallawong must not move Tallawong');
  const originalHeight=await a.locator('.metro-bar').evaluate(e=>e.getBoundingClientRect().height);
  await slider('metro-text-scale',160);assert.ok(await a.locator('.metro-bar').evaluate((e,h)=>e.getBoundingClientRect().height>h*1.5,originalHeight));
  await slider('metro-left-inset',3);await slider('metro-right-inset',4);await slider('metro-bottom-inset',2);
  const logo=await a.locator('.metro-identity').boundingBox();await slider('metro-tallawong-position',50);const logo2=await a.locator('.metro-identity').boundingBox();assert.ok(Math.abs(logo.x-logo2.x)<1,'locked logo stays left');
  await a.uncheck('#metro-logo-locked');assert.equal(await a.locator('.metro-direction .metro-identity').count(),1);
  await a.check('#metro-logo-locked');await slider('metro-text-scale',100);await slider('metro-tallawong-position',0);await slider('metro-bankstown-position',100);await slider('metro-left-inset',0);await slider('metro-right-inset',0);
  await slider('metro-tallawong-count',2);await slider('metro-bankstown-count',4);
  assert.equal(await a.locator('.metro-direction').nth(0).getAttribute('data-visible-count'),'2');assert.equal(await a.locator('.metro-direction').nth(1).getAttribute('data-visible-count'),'4');
  const before=await a.evaluate(()=>fetch('/api/control').then(r=>r.json()));assert.equal(before.settings,null,'draft stays unpublished');
  const fresh=await a.context().newPage();fresh.on('pageerror',e=>errors.push(e.message));await fresh.goto('http://127.0.0.1:3214/sample');await fresh.waitForFunction(()=>!document.body.classList.contains('shared-pending'));
  assert.equal(await fresh.locator('.metro-bar').isVisible(),false,'a fresh same-browser projector must not show unpublished Metro draft settings');await fresh.close();
  await a.click('#save-settings');await a.waitForFunction(()=>document.querySelector('#last-edited').textContent!=='—');
  await p.goto('http://127.0.0.1:3214/sample');await p.waitForFunction(()=>document.querySelector('.metro-bar')?.dataset.combined==='true'&&!document.body.classList.contains('shared-pending'));
  assert.equal(await p.locator('button,input,select').count(),0);
  const state=await a.evaluate(()=>fetch('/api/control').then(r=>r.json()));assert.equal(state.metro.bankstownCount,4);assert.equal(state.metro.bottomInset,2);
  await slider('metro-text-scale',200);await slider('metro-left-inset',25);await slider('metro-right-inset',25);await slider('metro-group-gap',8);await slider('metro-tallawong-count',5);await slider('metro-bankstown-count',5);
  const crowded=await geometry();assert.ok(crowded[0].right<=crowded[1].left+1||crowded[0].top+crowded[0].height<=crowded[1].top+1,'groups never overlap');
  assert.ok(await a.locator('.metro-next').evaluateAll(es=>es.every(e=>e.getBoundingClientRect().width>0)));
  const resized=await a.evaluate(()=>{const bar=document.querySelector('.metro-bar').getBoundingClientRect(),content=document.querySelector('.display-content').getBoundingClientRect(),stage=document.querySelector('#stage').getBoundingClientRect();return {barTop:bar.top,contentBottom:content.bottom,stageBottom:stage.bottom,barBottom:bar.bottom};});assert.ok(resized.contentBottom<=resized.barTop+1);assert.ok(resized.barBottom<=resized.stageBottom+1);
  // A valid ultrawide Fill setup must preserve real text and main-content height.
  await a.selectOption('[data-setting=source]','document');await a.selectOption('[data-setting=aspect]','fill');await a.locator('#font-settings > summary').click();await a.selectOption('#display-font','mono');await slider('metro-bottom-inset',10);await p.setViewportSize({width:1920,height:540});await Promise.all([p.waitForEvent('framenavigated',frame=>frame===p.mainFrame()),a.click('#save-settings')]);
  await p.waitForFunction(()=>document.querySelector('.metro-bar')?.style.getPropertyValue('--metro-bottom-inset')&&!document.body.classList.contains('shared-pending')&&getComputedStyle(document.querySelector('#stage')).fontFamily.includes('Courier'));
  const wide=await p.evaluate(()=>{const stage=document.querySelector('#stage').getBoundingClientRect(),bar=document.querySelector('.metro-bar').getBoundingClientRect(),content=document.querySelector('.display-content').getBoundingClientRect();return {stageHeight:stage.height,barHeight:bar.height,contentHeight:content.height,textVisible:[...document.querySelectorAll('.metro-destination,.metro-next')].every(e=>{const r=e.getBoundingClientRect();return r.top>=stage.top-1&&r.bottom<=stage.bottom+1;})};});
  assert.ok(wide.barHeight<wide.stageHeight&&wide.contentHeight>0&&wide.textVisible,'ultrawide layout keeps both first departures and main content on screen');
  await a.locator('#font-settings > summary').click();
  await a.setViewportSize({width:390,height:844});await a.waitForTimeout(300);assert.ok(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await a.screenshot({path:'/tmp/metro-layout-mobile.png',fullPage:true});
  await a.setViewportSize({width:1440,height:1080});await slider('metro-text-scale',140);await slider('metro-left-inset',3);await slider('metro-right-inset',3);await slider('metro-group-gap',1);await slider('metro-tallawong-count',2);await slider('metro-bankstown-count',2);
  // The default split layout and disabled bar must keep the main display usable too.
  await a.uncheck('#metro-combined');assert.equal(await a.locator('#metro-tallawong-position').isDisabled(),true);
  await a.uncheck('#metro-enabled');assert.equal(await a.locator('.display-content').evaluate(e=>getComputedStyle(e).transform),'matrix(1, 0, 0, 1, 0, 0)');
  await a.check('#metro-enabled');await a.check('#metro-combined');
  await a.selectOption('#metro-mode','demo');assert.equal(await a.locator('.metro-bar').getAttribute('data-status'),'demo');
  await a.locator('#font-settings > summary').click();await a.selectOption('#display-font','georgia');await a.waitForTimeout(1200);
  await a.check('[data-setting=clockEnabled]');const clockSettings=a.locator('.settings-block').filter({has:a.locator('[data-setting=clockEnabled]')});await clockSettings.locator('summary').click();await a.selectOption('[data-setting=clockCorner]','bottom-left');
  await a.uncheck('#metro-resize');
  assert.ok(await a.evaluate(()=>document.querySelector('#display-clock').getBoundingClientRect().bottom<=document.querySelector('.metro-bar').getBoundingClientRect().top));
  await a.check('#metro-resize');await a.check('#metro-stretch');
  assert.ok(await a.evaluate(()=>Math.abs(document.querySelector('.display-content').getBoundingClientRect().width-document.querySelector('#stage').getBoundingClientRect().width)<1));
  unavailable=true;await a.selectOption('#metro-mode','live');await a.waitForFunction(()=>document.querySelector('.metro-next').textContent==='Not configured');
  const missing=await geometry();assert.ok(missing[0].right<=missing[1].left+1||missing[0].top+missing[0].height<=missing[1].top+1);
  unavailable=false;await a.selectOption('#metro-mode','demo');
  await a.locator('.stage').screenshot({path:'/tmp/metro-layout-preview.png'});
  assert.deepEqual(errors,[]);console.log('PASS: independent positioning, logo lock, text/bar sizing, wall padding, per-direction counts, overflow protection, draft/publication/projector sync and mobile layout.');
 }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
