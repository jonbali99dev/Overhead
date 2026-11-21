import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SharedControl} from '../public/shared-control.js';
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function browser(t){
 const originals=Object.fromEntries(['document','window','localStorage','fetch'].map(key=>[key,globalThis[key]]));
 const document=Object.assign(new EventTarget(),{hidden:false,getElementById:()=>null,body:{classList:{remove(){}}}});
 const window=new EventTarget(),requests=[],applied=[],commands=[];let publication=1,holdNext=false;const pending=[];
 globalThis.document=document;globalThis.window=window;
 globalThis.localStorage={getItem:()=>null,setItem(){}};
 globalThis.fetch=async(url,options)=>{
  requests.push({url,method:options.method||'GET'});
  const version=publication;
  if(holdNext){holdNext=false;await new Promise(resolve=>pending.push(resolve));}
  return {ok:true,json:async()=>({storeVersion:version,revision:version,settings:{source:'sample',publication:version},metro:{enabled:true},refreshVersion:version-1,commandSeq:0,commands:[],release:'test',serverTime:Date.now()})};
 };
 t.mock.timers.enable({apis:['Date','setTimeout'],now:1800000000000});
 t.after(()=>{for(const[key,value]of Object.entries(originals)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}});
 const client=new SharedControl({projector:true,getSnapshot:()=>({}),applySnapshot:settings=>applied.push(settings),setEditable(){},onCommand:command=>commands.push(command),isBusy:()=>false});
 const visibility=hidden=>{document.hidden=hidden;document.dispatchEvent(new Event('visibilitychange'));};
 return {client,document,window,requests,applied,commands,visibility,publish:()=>{publication++;},holdNext:()=>{holdNext=true;},release:()=>pending.shift()()};
}
test('visible display keeps three-second fresh reads without presence writes',async t=>{
 const b=browser(t);await flush();
 assert.deepEqual(b.requests.map(r=>r.method),['GET']);assert.equal(b.applied.length,1);
 t.mock.timers.tick(2999);await flush();assert.equal(b.requests.length,1);
 t.mock.timers.tick(1);await flush();assert.equal(b.requests.length,2);assert.ok(b.requests.every(r=>r.method==='GET'));
 t.mock.timers.tick(12000);await flush();assert.ok(b.requests.every(r=>r.method==='GET'));
});
test('hidden tabs stop sync requests and catch up immediately when visible again',async t=>{
 const b=browser(t);await flush();const initial=b.requests.length;
 b.visibility(true);t.mock.timers.tick(60000);await flush();assert.equal(b.requests.length,initial);
 b.window.dispatchEvent(new Event('online'));await flush();assert.equal(b.requests.length,initial);
 b.visibility(false);await flush();assert.equal(b.requests.length,initial+1);assert.equal(b.client.connected,true);
});
test('page restored from browser back-forward cache resumes sync',async t=>{
 const b=browser(t);await flush();const initial=b.requests.length;
 b.window.dispatchEvent(new Event('pagehide'));t.mock.timers.tick(60000);await flush();assert.equal(b.requests.length,initial);
 const restored=new Event('pageshow');Object.defineProperty(restored,'persisted',{value:true});b.window.dispatchEvent(restored);await flush();assert.equal(b.requests.length,initial+1);
});

test('returning tab receives a publication and durable refresh missed while hidden',async t=>{
 const b=browser(t);await flush();b.visibility(true);b.publish();t.mock.timers.tick(60000);await flush();
 assert.equal(b.applied.length,1);assert.equal(b.commands.filter(c=>c.type==='refresh').length,0);
 b.visibility(false);await flush();assert.equal(b.applied.at(-1).publication,2);assert.equal(b.commands.filter(c=>c.type==='refresh').length,1);
});

test('resume starts a fresh read immediately even if an old read is still pending',async t=>{
 const b=browser(t);await flush();b.holdNext();t.mock.timers.tick(3000);await flush();assert.equal(b.requests.length,2);
 b.visibility(true);b.publish();b.visibility(false);await flush();
 assert.equal(b.requests.length,3);assert.equal(b.applied.at(-1).publication,2);assert.equal(b.commands.filter(c=>c.type==='refresh').length,1);
 b.release();await flush();assert.equal(b.applied.at(-1).publication,2);assert.equal(b.client.connected,true);
});
