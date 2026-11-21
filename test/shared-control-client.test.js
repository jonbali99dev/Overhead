import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SharedControl} from '../public/shared-control.js';
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function browser(t,{projector=true}={}){
 const originals=Object.fromEntries(['document','window','localStorage','fetch','location'].map(key=>[key,globalThis[key]]));
 const document=Object.assign(new EventTarget(),{hidden:false,getElementById:()=>null,body:{classList:{remove(){}}}});
 const window=new EventTarget(),requests=[],applied=[],commands=[],links=[];let publication=1,release='test',holdNext=false,busy=false,reloads=0;const pending=[];
 Object.assign(globalThis,{document,window,localStorage:{getItem:()=>null,setItem(){}},location:{reload:()=>{reloads++;}}});
 globalThis.fetch=async(url,options)=>{
  requests.push({url,method:options.method||'GET'});const version=publication,build=release;
  if(holdNext){holdNext=false;await new Promise(resolve=>pending.push(resolve));}
  return {ok:true,json:async()=>({storeVersion:version,revision:version,settings:{source:'sample',publication:version},metro:{enabled:true},refreshVersion:version-1,commandSeq:0,commands:[],release:build,serverTime:Date.now()})};
 };
 t.mock.timers.enable({apis:['Date','setTimeout'],now:1800000000000});
 t.after(()=>{for(const[key,value]of Object.entries(originals)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}});
 const pushConnector=callbacks=>{const link={callbacks,closed:false};links.push(link);return()=>{link.closed=true;};};
 const client=new SharedControl({projector,pushConnector,getSnapshot:()=>({}),applySnapshot:settings=>applied.push(settings),setEditable(){},onCommand:command=>commands.push(command),isBusy:()=>busy});
 const visibility=hidden=>{document.hidden=hidden;document.dispatchEvent(new Event('visibilitychange'));};
 return {client,document,window,requests,applied,commands,links,visibility,publish:()=>{publication++;},holdNext:()=>{holdNext=true;},release:()=>pending.shift()(),signal:(name,...args)=>links.at(-1).callbacks[name](...args),setBusy:value=>{busy=value;},setRelease:value=>{release=value;},reloads:()=>reloads};
}
test('idle visible screens make no periodic settings reads or presence writes',async t=>{
 const b=browser(t);await flush();assert.deepEqual(b.requests.map(r=>r.method),['GET']);
 t.mock.timers.tick(86400000);await flush();assert.equal(b.requests.length,1);assert.equal(b.applied.length,1);
});
test('push joins and change notifications fetch authoritative state and refresh versions',async t=>{
 const b=browser(t);await flush();b.signal('onReady');await flush();assert.equal(b.requests.length,2);
 b.publish();b.signal('onChange',{settings:{source:'untrusted'}});await flush();
 assert.equal(b.applied.at(-1).source,'sample');assert.equal(b.applied.at(-1).publication,2);assert.equal(b.commands.filter(c=>c.type==='refresh').length,1);
});
test('hidden screens disconnect and immediately catch up when visible again',async t=>{
 const b=browser(t);await flush();b.visibility(true);assert.equal(b.links[0].closed,true);const initial=b.requests.length;
 b.publish();t.mock.timers.tick(60000);await flush();b.window.dispatchEvent(new Event('online'));await flush();assert.equal(b.requests.length,initial);
 b.visibility(false);await flush();assert.equal(b.requests.length,initial+1);assert.equal(b.links.length,2);assert.equal(b.applied.at(-1).publication,2);
});
test('browser back-forward restoration reopens push and refreshes saved settings',async t=>{
 const b=browser(t);await flush();b.window.dispatchEvent(new Event('pagehide'));assert.equal(b.links[0].closed,true);
 b.publish();const restored=new Event('pageshow');Object.defineProperty(restored,'persisted',{value:true});b.window.dispatchEvent(restored);await flush();
 assert.equal(b.links.length,2);assert.equal(b.applied.at(-1).publication,2);
});
test('returning tab starts a fresh read even while an older request is unresolved',async t=>{
 const b=browser(t);await flush();b.holdNext();b.signal('onChange');await flush();b.visibility(true);b.publish();b.visibility(false);await flush();
 assert.equal(b.requests.length,3);assert.equal(b.applied.at(-1).publication,2);b.release();await flush();assert.equal(b.applied.at(-1).publication,2);
});
test('push arriving during a read is coalesced into a follow-up fresh read',async t=>{
 const b=browser(t);await flush();b.holdNext();b.signal('onChange');await flush();b.publish();b.signal('onChange');b.signal('onChange');b.release();await flush();await flush();
 assert.equal(b.requests.length,3);assert.equal(b.applied.at(-1).publication,2);assert.equal(b.commands.filter(c=>c.type==='refresh').length,1);
});
test('push failure does not silently restart settings polling; reconnect still catches up',async t=>{
 const b=browser(t);await flush();b.signal('onStatus','CHANNEL_ERROR');t.mock.timers.tick(60000);await flush();assert.equal(b.requests.length,1);
 b.publish();b.signal('onReady');await flush();assert.equal(b.applied.at(-1).publication,2);
});
test('unsaved editor drafts survive push notifications from another editor',async t=>{
 const b=browser(t,{projector:false});await flush();b.client.queueSave();b.publish();b.signal('onChange');await flush();assert.equal(b.applied.length,1);assert.equal(b.client.dirty,true);
});
test('a deployment refresh waits locally for the animation without periodic server reads',async t=>{
 const b=browser(t);await flush();b.setBusy(true);b.setRelease('next-build');b.signal('onChange');await flush();assert.equal(b.reloads(),0);
 b.setBusy(false);t.mock.timers.tick(1000);await flush();assert.equal(b.reloads(),1);assert.equal(b.requests.length,2);
});

test('a delayed publish response reconciles newer saved settings already accepted during the save',async t=>{
 const b=browser(t,{projector:false});await flush();const read=globalThis.fetch;let complete;
 globalThis.fetch=async(url,options)=>options.method==='POST'?new Promise(resolve=>{complete=resolve;}):read(url,options);
 const saving=b.client.publish();await flush();b.publish();b.publish();b.signal('onChange');await flush();assert.equal(b.client.record.revision,3);
 complete({ok:true,json:async()=>({storeVersion:2,revision:2,settings:{source:'sample',publication:2},metro:{enabled:true},refreshVersion:1,commandSeq:0,commands:[],release:'test',serverTime:Date.now()})});
 await saving;await flush();assert.equal(b.applied.at(-1).publication,3);assert.equal(b.client.appliedRevision,3);assert.equal(b.client.dirty,false);
});
