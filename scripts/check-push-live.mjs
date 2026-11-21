// Live read-only subscriber. A separate SQL probe may send a harmless event on this isolated topic.
import {RealtimeClient} from '@supabase/realtime-js';
import {pushConfig} from '../public/push-config.js';
const topic=process.argv[2];if(!topic?.startsWith('overhead-push-probe-'))throw Error('An isolated probe topic is required');
const client=new RealtimeClient(`${pushConfig.url}/realtime/v1`,{params:{apikey:pushConfig.key},logLevel:'error'});
let done=false;
const finish=async(ok,message)=>{if(done)return;done=true;clearTimeout(timeout);console.log(JSON.stringify({ok,message}));await client.removeAllChannels();client.disconnect();process.exitCode=ok?0:1;};
const timeout=setTimeout(()=>finish(false,'No probe received before the verification deadline'),Number(process.env.OVERHEAD_PROBE_TIMEOUT_MS)||60000);
client.channel(topic,{config:{private:false}}).on('broadcast',{event:'changed'},message=>{
 const payload=message.payload;
 if(payload?.revision===17&&payload?.refreshVersion===9&&payload?.generation===42)finish(true,'Database-trigger broadcast received; metadata only');
 else finish(false,'Unexpected probe payload');
}).subscribe(status=>{if(status==='SUBSCRIBED')console.log(JSON.stringify({subscribed:true,topic}));else if(['CHANNEL_ERROR','TIMED_OUT'].includes(status))finish(false,'Push subscription unavailable');});
