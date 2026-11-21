import {deployment} from './deployment.js?v=push-10';
import {pushConfig} from './push-config.js?v=push-10';
// Events are untrusted hints. SharedControl fetches authoritative saved state.
export function connectPush({onChange,onReady,onStatus},{environment=deployment.environment,config=pushConfig,loadClient=()=>import('./vendor/realtime.js?v=push-10'),EventSourceImpl=globalThis.EventSource}={}){
 let closed=false,client,channel,source,retryTimer,generation=0,attempts=0;
 if(environment==='preview')return ()=>{};
 if(environment==='local'){
  source=new EventSourceImpl('/api/control-events');
  source.onopen=()=>{if(!closed)onReady();};
  source.addEventListener('changed',()=>{if(!closed)onChange();});
  source.onerror=()=>{if(!closed)onStatus('CHANNEL_ERROR');};
 }else{
  loadClient().then(({RealtimeClient})=>{
   if(closed)return;
   client=new RealtimeClient(`${config.url}/realtime/v1`,{params:{apikey:config.key},logLevel:'error'});
   const join=()=>{
    if(closed)return;
    const current=++generation,previous=channel;
    if(previous)client.removeChannel(previous).catch(()=>{});
    channel=client.channel(config.topic,{config:{private:false,broadcast:{self:false}}});
    channel.on('broadcast',{event:'changed'},()=>{if(!closed&&current===generation)onChange();}).subscribe(status=>{
     if(closed||current!==generation)return;
     if(status==='SUBSCRIBED'){attempts=0;onReady();}
     else{
      onStatus(status);
      // The SDK retries connection errors, but CLOSED removes its channel.
      if(status==='CLOSED'&&!retryTimer)retryTimer=setTimeout(()=>{retryTimer=null;join();},Math.min(30000,1000*2**Math.min(attempts++,5)));
     }
    });
   };
   join();
  }).catch(()=>{if(!closed)onStatus('CHANNEL_ERROR');});
 }
 return ()=>{closed=true;generation++;clearTimeout(retryTimer);source?.close();if(client){client.removeChannel(channel).catch(()=>{});client.disconnect();}};
}
