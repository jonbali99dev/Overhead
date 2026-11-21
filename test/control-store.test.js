import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {initialState} from '../lib/control-state.js';
import {updateState} from '../lib/control-store.js';
import handler from '../api/control.js';
const a={clientId:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',leaseHash:'a'.repeat(64)};
const b={clientId:'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',leaseHash:'b'.repeat(64)};
const response=()=>({headers:{},setHeader(k,v){this.headers[k]=v;},status(code){this.code=code;return this;},json(body){this.body=body;return this;}});
test('shared compare-and-swap resolves concurrent controllers and API responses fence stale sessions',async()=>{
 const originalFetch=global.fetch;
 const original=Object.fromEntries(['OVERHEAD_SYNC_URL','OVERHEAD_SYNC_SECRET','OVERHEAD_LOCAL_SYNC','VERCEL_ENV'].map(k=>[k,process.env[k]]));
 let record={generation:0,value:initialState()},calls=0;
 try{
  process.env.OVERHEAD_SYNC_URL='https://relay.test';process.env.OVERHEAD_SYNC_SECRET='test-secret';process.env.OVERHEAD_LOCAL_SYNC='1';process.env.VERCEL_ENV='production';
  global.fetch=async(url,options)=>{
   calls++;assert.equal(options.headers['x-overhead-server-key'],'test-secret');const body=JSON.parse(options.body);let result;
   if(body.action==='read')result=structuredClone(record);
   else if(body.action==='compare-swap'){
    result=record.generation===body.generation;
    if(result)record={generation:record.generation+1,value:structuredClone(body.value)};
   }else throw Error('Unexpected action');
   return {ok:true,json:async()=>result};
  };
  const claims=await Promise.allSettled([updateState('claim',{label:'A'},a),updateState('claim',{label:'B'},b)]);
  assert.equal(claims.filter(r=>r.status==='fulfilled').length,1);assert.equal(claims.filter(r=>r.status==='rejected'&&r.reason.status===423).length,1);
  assert.ok(calls>2,'production must use the durable relay even if a local-test variable is accidentally set');
  const winner=record.value.lease.id===a.clientId?a:b;
  await updateState('save',{baseRevision:0,settings:{source:'sample'},metro:{enabled:true}},winner);
  let res=response();await handler({method:'GET',query:{},headers:{}},res);
  assert.equal(res.code,200);assert.equal(res.headers['Cache-Control'],'no-store');assert.equal(res.body.storeVersion,record.generation);assert.ok(!JSON.stringify(res.body).includes(winner.leaseHash));
  res=response();await handler({method:'GET',query:{revision:'1'},headers:{}},res);assert.equal(res.body.unchanged,true);assert.equal(res.body.settings,undefined);
  const token='cccccccc-cccc-4ccc-cccc-cccccccccccc'.repeat(2);const id='cccccccc-cccc-4ccc-cccc-cccccccccccc';
  const req={method:'POST',headers:{host:'display.test',origin:'https://display.test','content-type':'application/json','sec-fetch-site':'same-origin','x-overhead-client':id,'x-overhead-lease':token},body:{action:'claim',takeover:true}};
  res=response();await handler(req,res);assert.equal(res.code,200);assert.equal(record.value.lease.hash,createHash('sha256').update(token).digest('hex'));
  res=response();await handler({...req,body:{action:'save',baseRevision:0,settings:{}}},res);assert.equal(res.code,409);
  res=response();await handler({...req,headers:{...req.headers,origin:'https://attacker.test'}},res);assert.equal(res.code,403);
  const previousCalls=calls;process.env.VERCEL_ENV='preview';res=response();await handler(req,res);assert.equal(res.code,503);assert.equal(calls,previousCalls,'preview may never reach the live store');
 }finally{
  global.fetch=originalFetch;for(const[k,v]of Object.entries(original)){if(v===undefined)delete process.env[k];else process.env[k]=v;}
 }
});

test('obsolete presence heartbeats do not write the shared store; active legacy leases still renew',async()=>{
 const originalFetch=global.fetch;
 const names=['OVERHEAD_SYNC_URL','OVERHEAD_SYNC_SECRET','OVERHEAD_LOCAL_SYNC','VERCEL_ENV'];
 const original=Object.fromEntries(names.map(k=>[k,process.env[k]]));
 let record={generation:1,value:initialState()},actions=[];
 try{
  process.env.OVERHEAD_SYNC_URL='https://relay.test';process.env.OVERHEAD_SYNC_SECRET='test-secret';process.env.VERCEL_ENV='production';
  global.fetch=async(url,options)=>{
   const body=JSON.parse(options.body);actions.push(body.action);
   if(body.action==='read')return {ok:true,json:async()=>structuredClone(record)};
   if(body.action==='compare-swap'){record={generation:record.generation+1,value:body.value};return {ok:true,json:async()=>true};}
   throw Error('Unexpected relay action');
  };
  const idle=await updateState('heartbeat',{role:'projector'},b);
  assert.deepEqual(actions,['read']);assert.equal(idle.generation,1);
  record.value.lease={id:a.clientId,hash:a.leaseHash,expiresAt:Date.now()+10000,label:'Legacy editor'};
  actions=[];await updateState('heartbeat',{},b);assert.deepEqual(actions,['read']);
  actions=[];await updateState('heartbeat',{},a);assert.deepEqual(actions,['read','compare-swap']);assert.ok(record.value.lease.expiresAt>Date.now()+30000);
 }finally{global.fetch=originalFetch;for(const[k,v]of Object.entries(original)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
