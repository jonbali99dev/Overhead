import {cleanConfig} from '../public/config.js';
import {cleanMetro} from '../public/metro-settings.js';
export const LEASE_MS=45000;
export function initialState(){return {revision:0,settings:null,metro:null,lease:null,commandSeq:0,commands:[],clients:{},updatedAt:null,refreshVersion:0};}
export class ControlError extends Error{constructor(message,status=409){super(message);this.status=status;}}
export function ownsControl(state,identity,now=Date.now()){
 return Boolean(identity?.leaseHash&&state.lease?.hash===identity.leaseHash&&state.lease?.id===identity.clientId&&state.lease.expiresAt>now);
}
export function publicState(state,now=Date.now()){
 const controller=state.lease?.expiresAt>now?{id:state.lease.id,label:state.lease.label,expiresAt:state.lease.expiresAt}:null;
 return {updatedAt:state.updatedAt||null,refreshVersion:state.refreshVersion||0,revision:state.revision,settings:state.settings,metro:state.metro,controller,commandSeq:state.commandSeq,commands:state.commands.filter(c=>now-c.at<30000),clients:Object.values(state.clients).filter(c=>now-c.lastSeen<60000),serverTime:now};
}
export function transition(original,action,payload,identity,now=Date.now()){
 const state=structuredClone(original);
 const touch=()=>{
  state.clients=Object.fromEntries(Object.entries(state.clients).filter(([,v])=>now-v.lastSeen<120000));
  state.clients[identity.clientId]={id:identity.clientId,label:String(payload.label||'Display').slice(0,60),role:payload.role==='controller'?'controller':'projector',lastSeen:now,release:String(payload.release||'').slice(0,60)};
 };
 if(action==='heartbeat'){
  touch();
  if(ownsControl(state,identity,now))state.lease.expiresAt=now+LEASE_MS;
  return state;
 }

 if(action==='publish'){
  const settings=cleanConfig(payload.settings||{});
  if(settings.source!=='sample'&&settings.backgroundType==='upload'&&!/^cloud:[a-f0-9-]{36}$/i.test(settings.mediaId))throw new ControlError('Upload this background to shared storage before publishing',422);
  state.settings=settings;state.metro=cleanMetro(payload.metro);state.revision++;
  state.updatedAt=Math.max(now,(state.updatedAt||0)+1);state.refreshVersion=(state.refreshVersion||0)+1;
  state.lease=null;
  const command={type:'refresh',id:`publish-${state.revision}`,seq:state.commandSeq+1,at:now};
  state.commandSeq=command.seq;state.commands=[...state.commands.filter(c=>now-c.at<30000),command].slice(-20);touch();return state;
 }
 if(action==='refresh'){
  state.refreshVersion=(state.refreshVersion||0)+1;
  const command={type:'refresh',id:`refresh-${state.refreshVersion}-${now}`,seq:state.commandSeq+1,at:now};
  state.commandSeq=command.seq;state.commands=[...state.commands.filter(c=>now-c.at<30000),command].slice(-20);return state;
 }
 if(action==='claim'){
  if(!identity.leaseHash)throw new ControlError('A control session is required',400);
  if(state.lease?.expiresAt>now&&!ownsControl(state,identity,now)&&payload.takeover!==true)throw new ControlError('Another device is controlling this display',423);
  state.lease={id:identity.clientId,hash:identity.leaseHash,label:String(payload.label||'Controller').slice(0,60),expiresAt:now+LEASE_MS};touch();return state;
 }
 if(!ownsControl(state,identity,now))throw new ControlError('Control has moved to another session. Take control before editing.',423);
 if(action==='release'){state.lease=null;return state;}
 if(action==='save'){
  if(payload.baseRevision!==state.revision)throw new ControlError('Newer settings exist. Reload the shared settings before editing.',409);
  const settings=cleanConfig(payload.settings||{});
  if(settings.source!=='sample'&&settings.backgroundType==='upload'&&!/^cloud:[a-f0-9-]{36}$/i.test(settings.mediaId))throw new ControlError('Upload this background to shared storage before publishing',422);
  state.settings=settings;state.metro=cleanMetro(payload.metro);state.revision++;state.updatedAt=now;state.lease.expiresAt=now+LEASE_MS;
  return state;
 }
 if(action==='command'){
  if(!['demo','clear','refresh'].includes(payload.command?.type))throw new ControlError('Unknown display command',400);
  const command={type:payload.command.type,id:String(payload.command.id||'').slice(0,80),seq:state.commandSeq+1,at:now};
  if(state.commands.some(c=>c.id===command.id))return state;
  if(command.type==='demo'){
   const a=payload.command.aircraft||{},r=payload.command.route;
   command.aircraft={hex:'demo',flight:String(a.flight||'Demo').slice(0,20),r:String(a.r||'').slice(0,20),t:/^[A-Z0-9]{2,4}$/.test(a.t||'')?a.t:'B738'};
   for(const k of ['lat','lon','track','gs','alt_baro','closestDistance'])if(Number.isFinite(a[k]))command.aircraft[k]=a[k];
   command.aircraft.closestDirection=['overhead','north','south','east','west'].includes(a.closestDirection)?a.closestDirection:'overhead';
   command.route=r?Object.fromEntries(['origin','destination','originCode','destinationCode'].map(k=>[k,String(r[k]||'').slice(0,80)])):null;
   command.freeze=payload.command.freeze===true;
  }
  state.commandSeq=command.seq;state.commands=[...state.commands.filter(c=>now-c.at<30000),command].slice(-20);return state;
 }
 throw new ControlError('Unknown control operation',400);
}
