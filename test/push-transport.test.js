import {test} from 'node:test';
import assert from 'node:assert/strict';
import {connectPush} from '../public/push.js';
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('an unexpected closed channel is recreated with cancellable backoff and rejoins before catchup',async t=>{
 const channels=[];let ready=0,changed=0,disconnected=0;
 class RealtimeClient{
  channel(){const channel={on(type,filter,callback){this.event=callback;return this;},subscribe(callback){this.status=callback;return this;}};channels.push(channel);return channel;}
  async removeChannel(){} disconnect(){disconnected++;}
 }
 t.mock.timers.enable({apis:['setTimeout']});
 const stop=connectPush({onChange:()=>changed++,onReady:()=>ready++,onStatus(){}},{environment:'production',config:{url:'https://public.test',key:'sb_publishable_test',topic:'test'},loadClient:async()=>({RealtimeClient})});
 await flush();assert.equal(channels.length,1);channels[0].status('CLOSED');t.mock.timers.tick(999);await flush();assert.equal(channels.length,1);
 t.mock.timers.tick(1);await flush();assert.equal(channels.length,2);assert.equal(ready,0);channels[1].status('SUBSCRIBED');assert.equal(ready,1);
 channels[0].event({});assert.equal(changed,0);channels[1].event({});assert.equal(changed,1);
 channels[1].status('CLOSED');stop();t.mock.timers.tick(60000);await flush();assert.equal(channels.length,2);assert.equal(disconnected,1);
});
