import {deployment} from '../public/deployment.js';
import {initialState,transition,ControlError,ownsControl} from './control-state.js';
let memory={generation:0,value:initialState()};
const localEnabled=()=>process.env.OVERHEAD_LOCAL_SYNC==='1'&&!process.env.VERCEL_ENV&&deployment.environment==='local';
export function configured(){return Boolean(process.env.OVERHEAD_SYNC_URL&&process.env.OVERHEAD_SYNC_SECRET)||localEnabled();}
export async function relay(action,payload={}){
 const response=await fetch(process.env.OVERHEAD_SYNC_URL,{
  method:'POST',headers:{'Content-Type':'application/json','x-overhead-server-key':process.env.OVERHEAD_SYNC_SECRET},
  body:JSON.stringify({action,...payload}),signal:AbortSignal.timeout(10000)
 });
 if(!response.ok)throw new Error('Shared display store unavailable');
 return response.json();
}
export async function readState(){
 if(localEnabled())return structuredClone(memory);
 if(!configured())throw new ControlError('Shared control is not configured',503);
 return relay('read');
}
async function compareSwap(generation,value){
 if(localEnabled()){
  if(memory.generation!==generation)return false;
  memory={generation:generation+1,value:structuredClone(value)};return true;
 }
 return relay('compare-swap',{generation,value});
}
export async function updateState(action,payload,identity){
 for(let retry=0;retry<5;retry++){
  const record=await readState();
  // Presence is no longer displayed. Old tabs must not rewrite the singleton
  // merely to report themselves; only a legacy lease owner needs renewal.
  if(action==='heartbeat'&&!ownsControl(record.value,identity))return record;
  const next=transition(record.value,action,payload,identity);
  if(await compareSwap(record.generation,next))return {value:next,generation:record.generation+1};
 }
 throw new ControlError('The display is busy syncing. Retry shortly.',409);
}
