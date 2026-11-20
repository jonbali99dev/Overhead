import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState,transition,publicState,ownsControl,LEASE_MS} from '../lib/control-state.js';
import {identityFor,requireSameOrigin} from '../api/control.js';
const a={clientId:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',leaseHash:'a'.repeat(64)};
const b={clientId:'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',leaseHash:'b'.repeat(64)};
const now=1800000000000;
const claim=(state,identity=a,extra={})=>transition(state,'claim',{label:'Controller',...extra},identity,now);
const save=(state,identity=a,extra={})=>transition(state,'save',{baseRevision:state.revision,settings:{source:'sample',fontFamily:'georgia'},metro:{enabled:true,opacity:40},...extra},identity,now+1000);
test('first claim reserves control without publishing local settings; deliberate save seeds shared state',()=>{
 const reserved=claim(initialState());assert.equal(reserved.settings,null);assert.equal(reserved.revision,0);
 const seeded=save(reserved);assert.equal(seeded.revision,1);assert.equal(seeded.settings.source,'sample');assert.equal(seeded.metro.opacity,40);
});
test('only one controller may write and explicit takeover invalidates the old session',()=>{
 const state=save(claim(initialState()));
 assert.throws(()=>claim(state,b),e=>e.status===423);
 const taken=claim(state,b,{takeover:true});
 assert.equal(ownsControl(taken,a,now+1),false);assert.equal(ownsControl(taken,b,now+1),true);
 assert.throws(()=>save(taken,a),e=>e.status===423);
 assert.equal(save(taken,b).revision,2);
});
test('revision checks reject stale writes without changing the shared record',()=>{
 const state=save(claim(initialState()));
 assert.throws(()=>save(state,a,{baseRevision:0}),e=>e.status===409);
 assert.equal(state.revision,1);assert.equal(state.settings.fontFamily,'georgia');
});
test('leases expire and stale heartbeats cannot reacquire or extend a different controller',()=>{
 const state=claim(initialState());
 assert.equal(ownsControl(state,a,now+LEASE_MS),false);
 const expired=transition(state,'heartbeat',{role:'controller'},a,now+LEASE_MS+1);
 assert.equal(ownsControl(expired,a,now+LEASE_MS+1),false);
 const taken=claim(state,b,{takeover:true});
 const ping=transition(taken,'heartbeat',{},a,now+1000);
 assert.equal(ping.lease.hash,b.leaseHash);assert.equal(ping.lease.expiresAt,taken.lease.expiresAt);
});
test('viewer heartbeats report presence while public responses never expose lease credentials',()=>{
 let state=claim(initialState());state=transition(state,'heartbeat',{label:'Venue projector',role:'projector'},b,now+1000);
 const view=publicState(state,now+1000);
 assert.equal(view.clients.length,2);assert.ok(!JSON.stringify(view).includes(a.leaseHash));assert.equal(view.controller.id,a.clientId);
 assert.equal(view.settings,null);assert.equal(publicState(state,now+LEASE_MS+1).controller,null);
});
test('remote commands are lease-gated, deduplicated and have monotonic sequence numbers',()=>{
 let state=claim(initialState());const command={type:'demo',id:'unique',aircraft:{t:'B738',flight:'QFA412',lat:-33,lon:151},freeze:true};
 assert.throws(()=>transition(state,'command',{command},b,now),e=>e.status===423);
 state=transition(state,'command',{command},a,now);assert.equal(state.commandSeq,1);assert.equal(state.commands[0].aircraft.t,'B738');
 assert.equal(transition(state,'command',{command},a,now).commandSeq,1);
 assert.equal(publicState(state,now+30001).commands.length,0);
});
test('same-origin JSON writes and valid per-page identities are required',()=>{
 const req={headers:{origin:'https://overhead-flight.vercel.app',host:'overhead-flight.vercel.app','content-type':'application/json','sec-fetch-site':'same-origin','x-overhead-client':a.clientId,'x-overhead-lease':a.clientId+a.clientId}};
 assert.doesNotThrow(()=>requireSameOrigin(req));const identity=identityFor(req);assert.equal(identity.leaseHash.length,64);
 assert.throws(()=>requireSameOrigin({...req,headers:{...req.headers,origin:'https://other.example'}}),e=>e.status===403);
 assert.throws(()=>requireSameOrigin({...req,headers:{...req.headers,'content-type':'text/plain'}}),e=>e.status===415);
 assert.throws(()=>identityFor({...req,headers:{...req.headers,'x-overhead-client':'invalid'}}),e=>e.status===400);
});


test('device-local media cannot be published as an active shared background',()=>{
 const state=claim(initialState());
 assert.throws(()=>save(state,a,{settings:{source:'document',backgroundType:'upload',mediaId:'local-file'}}),e=>e.status===422);
 const result=save(state,a,{settings:{source:'document',backgroundType:'upload',mediaId:'cloud:aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'}});
 assert.ok(result.settings.mediaId.startsWith('cloud:'));
});

test('explicit publish needs no lease, stores its time and refreshes every projector',()=>{
 const first=transition(initialState(),'publish',{settings:{source:'sample',fontFamily:'georgia'},metro:{enabled:true}},a,now);
 assert.equal(first.updatedAt,now);assert.equal(first.refreshVersion,1);assert.equal(first.lease,null);
 const second=transition(first,'publish',{settings:{source:'sample',fontFamily:'arial'},metro:{enabled:false}},b,now+1000);
 assert.equal(second.settings.fontFamily,'arial');assert.equal(second.updatedAt,now+1000);assert.equal(second.refreshVersion,2);
 assert.equal(first.settings.fontFamily,'georgia');
 const reconnect=publicState(second,now+60000);assert.equal(reconnect.commands.length,0);assert.equal(reconnect.refreshVersion,2);
 const refreshed=transition(second,'refresh',{},a,now+70000);
 assert.equal(refreshed.updatedAt,second.updatedAt);assert.equal(refreshed.revision,second.revision);assert.deepEqual(refreshed.settings,second.settings);assert.equal(refreshed.refreshVersion,3);
});
test('publishing fences legacy autosave sessions and rejects local-only media',()=>{
 const old=claim(initialState());
 const published=transition(old,'publish',{settings:{source:'sample'}},b,now+1000);
 assert.throws(()=>save(published,a),e=>e.status===423);
 assert.throws(()=>transition(published,'publish',{settings:{source:'document',backgroundType:'upload',mediaId:'local-file'}},b,now+2000),e=>e.status===422);
});

test('published Metro wall layout keeps independent positions and direction counts',()=>{
 const state=transition(initialState(),'publish',{settings:{source:'sample'},metro:{enabled:true,combined:true,tallawongPosition:15,bankstownPosition:85,tallawongCount:1,bankstownCount:5,leftInset:3,rightInset:4,bottomInset:2,textScale:150,logoLocked:false,groupGap:2}},a,now);
 const saved=publicState(state,now).metro;
 assert.equal(saved.tallawongPosition,15);assert.equal(saved.bankstownPosition,85);assert.equal(saved.tallawongCount,1);assert.equal(saved.bankstownCount,5);assert.equal(saved.textScale,150);assert.equal(saved.leftInset,3);assert.equal(saved.rightInset,4);assert.equal(saved.bottomInset,2);assert.equal(saved.logoLocked,false);assert.equal(saved.groupGap,2);
});
