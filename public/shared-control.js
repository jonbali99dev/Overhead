import {connectPush} from './push.js?v=push-10';
const LAST_KNOWN='overhead-shared-last-known-v1';
const sydneyTime=new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Sydney',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const sydneyDate=new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Sydney',day:'2-digit',month:'2-digit',year:'numeric'});
export class SharedControl{
 constructor({projector,getSnapshot,applySnapshot,setEditable,onCommand,isBusy,prepareSnapshot,pushConnector=connectPush}){
  Object.assign(this,{projector,getSnapshot,applySnapshot,setEditable,onCommand,isBusy,prepareSnapshot,pushConnector});
  this.id=crypto.randomUUID();this.token=crypto.randomUUID()+crypto.randomUUID();
  this.label=`${projector?'Projector':'Editor'} · ${navigator.platform||'Browser'} · ${this.id.slice(0,4)}`;
  this.record=null;this.connected=false;this.isController=false;this.dirty=false;this.saving=false;this.appliedRevision=-1;
  this.release=null;this.lastSequence=null;this.lastRefresh=null;this.error='';this.polling=false;this.stopped=false;this.pollGeneration=0;this.pollAbort=null;this.refreshAgain=false;this.pushStop=null;this.pushGeneration=0;
  this.button=document.getElementById('save-settings');
  if(!projector&&this.button)this.button.onclick=()=>this.publish();
  this.setEditable(false);
  try{const cached=JSON.parse(localStorage.getItem(LAST_KNOWN));if(cached?.settings){this.applySnapshot(cached.settings,cached.metro);document.body.classList.remove('shared-pending');}}catch{}
  document.addEventListener('visibilitychange',()=>{this.suspend();if(!document.hidden)this.resume();});
  window.addEventListener('online',()=>{if(!document.hidden){this.suspend();this.resume();}});
  window.addEventListener('pagehide',()=>{this.stopped=true;this.suspend();});
  window.addEventListener('pageshow',event=>{if(event.persisted){this.stopped=false;this.suspend();this.resume();}});
  this.resume();
 }
 async request(action,payload={},signal){
  const timeout=AbortSignal.timeout(12000);
  const options={cache:'no-store',signal:signal?AbortSignal.any([signal,timeout]):timeout};
  if(action){options.method='POST';options.headers={'Content-Type':'application/json','x-overhead-client':this.id,'x-overhead-lease':this.token};options.body=JSON.stringify({action,label:this.label,role:this.projector?'projector':'controller',release:this.release,...payload});}
  const endpoint=!action&&this.record?.settings?`/api/control?revision=${this.record.revision}`:'/api/control';
  const response=await fetch(endpoint,options);const result=await response.json();
  if(!response.ok){const error=new Error(result.error||'Shared display unavailable');error.status=response.status;throw error;}
  return result.unchanged&&this.record?{...result,settings:this.record.settings,metro:this.record.metro}:result;
 }
 accept(record){
  if(this.record&&record.storeVersion<this.record.storeVersion)return;
  this.record=record;this.connected=true;this.isController=!this.projector;
  if(record.settings&&!this.dirty&&!this.saving&&record.revision!==this.appliedRevision){
   this.applySnapshot(record.settings,record.metro);this.appliedRevision=record.revision;
   this.cache(record);
  }
  const refresh=record.refreshVersion||0;
  const shouldRefresh=this.projector&&this.lastRefresh!==null&&refresh>this.lastRefresh;
  this.lastRefresh=refresh;
  if(this.lastSequence===null)this.lastSequence=record.commandSeq;
  else if(this.projector){
   for(const command of record.commands||[]){
    if(command.seq>this.lastSequence&&record.serverTime-command.at<30000&&command.type!=='refresh')this.onCommand(command);
   }
   this.lastSequence=Math.max(this.lastSequence,record.commandSeq);
  }
  if(this.projector&&!record.controller)this.onCommand({type:'lease-ended'});
  if(this.release&&record.release!==this.release)this.updatePending=true;
  this.release=record.release;
  document.body.classList.remove('shared-pending');this.updateUI();
  if(shouldRefresh)this.onCommand({type:'refresh'});
  else this.maybeReload();
 }
 cache(record){try{localStorage.setItem(LAST_KNOWN,JSON.stringify({settings:record.settings,metro:record.metro}));}catch{}}
 message(text,error=false){
  const toast=document.getElementById('save-toast');if(!toast)return;
  toast.textContent=text;toast.dataset.error=String(error);clearTimeout(this.toastTimer);
  this.toastTimer=setTimeout(()=>{toast.textContent='';},error?8000:4000);
 }
 updateUI(){
  this.setEditable(this.connected&&!this.saving);
  if(this.projector)return;
  if(this.button){this.button.disabled=!this.connected||this.saving;this.button.textContent=this.saving?'Publishing…':'Publish Changes';}
  const edited=document.getElementById('last-edited');
  if(edited){
   edited.textContent=this.record?.updatedAt?`${sydneyTime.format(this.record.updatedAt)} · ${sydneyDate.format(this.record.updatedAt)}`:'—';
   if(this.record?.updatedAt)edited.dateTime=new Date(this.record.updatedAt).toISOString();else edited.removeAttribute('datetime');
   edited.title='Last published settings · Sydney time';
  }
 }
 maybeReload(){
  clearTimeout(this.releaseTimer);
  if(!this.updatePending||this.dirty||this.saving||this.stopped||document.hidden)return;
  if(this.isBusy())this.releaseTimer=setTimeout(()=>this.maybeReload(),1000);else location.reload();
 }
 suspend(){
  this.invalidatePoll();clearTimeout(this.releaseTimer);this.pushGeneration++;
  const stop=this.pushStop;this.pushStop=null;stop?.();
 }
 resume(){
  if(this.stopped||document.hidden)return;
  this.poll();this.startPush();
 }
 startPush(){
  if(this.pushStop||this.stopped||document.hidden)return;
  const generation=++this.pushGeneration;
  const current=()=>generation===this.pushGeneration&&!this.stopped&&!document.hidden;
  this.pushStop=this.pushConnector({
   onChange:()=>{if(current())this.requestRefresh();},
   onReady:()=>{if(current()){this.pushWarned=false;this.requestRefresh();}},
   onStatus:status=>{if(current()&&['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)&&!this.pushWarned){this.pushWarned=true;this.message('Live updates unavailable. Refresh projector screens manually if needed.',true);}}
  });
 }
 requestRefresh(){
  if(this.stopped||document.hidden)return;
  if(this.polling)this.refreshAgain=true;else this.poll();
 }
 invalidatePoll(){
  this.pollGeneration++;this.pollAbort?.abort();this.pollAbort=null;this.polling=false;this.refreshAgain=false;
 }
 async poll(){
  if(this.stopped||document.hidden||this.polling)return;
  const generation=this.pollGeneration,controller=new AbortController();this.polling=true;this.pollAbort=controller;
  try{
   const record=await this.request(undefined,{},controller.signal);
   if(generation!==this.pollGeneration)return;
   this.accept(record);
  }catch(error){
   if(generation!==this.pollGeneration||controller.signal.aborted)return;
   this.connected=false;this.isController=false;document.body.classList.remove('shared-pending');this.updateUI();
   if(!this.projector&&this.error!==error.message){this.error=error.message;this.message('Connection unavailable. Your draft is kept; reconnect to publish.',true);}
  }finally{
   if(generation===this.pollGeneration){
    this.polling=false;this.pollAbort=null;
    if(this.refreshAgain&&!this.stopped&&!document.hidden){this.refreshAgain=false;this.poll();}
   }
  }
 }
 queueSave(){
  if(this.projector||this.saving)return false;
  this.dirty=true;this.error='';this.updateUI();return true;
 }
 async publish(){
  if(this.saving||!this.connected||this.projector)return;
  this.saving=true;this.updateUI();let published=false;
  try{
   if(this.prepareSnapshot)await this.prepareSnapshot();
   const snapshot=this.getSnapshot();
   const result=await this.request('publish',snapshot);
   this.dirty=false;this.accept(result);this.appliedRevision=result.revision;this.cache(this.record);this.error='';published=true;
   this.message('Changes published. Connected projectors are updating.');
  }catch(error){this.dirty=true;this.error=error.message;this.message(error.message,true);}
  finally{this.saving=false;if(published)this.accept(this.record);this.updateUI();this.maybeReload();}
 }
 async command(command){
  if(!this.connected){this.message('Reconnect before refreshing projectors.',true);return;}
  try{this.accept(await this.request(command.type==='refresh'?'refresh':'command',{command:{...command,id:crypto.randomUUID()}}));if(command.type==='refresh')this.message('Projector refresh requested.');}
  catch(error){this.message(error.message,true);}
 }
}
