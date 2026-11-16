const LAST_KNOWN='overhead-shared-last-known-v1';
export class SharedControl{
 constructor({projector,getSnapshot,applySnapshot,setEditable,onCommand,isBusy,prepareSnapshot}){
  Object.assign(this,{projector,getSnapshot,applySnapshot,setEditable,onCommand,isBusy,prepareSnapshot});
  this.id=crypto.randomUUID();this.token=crypto.randomUUID()+crypto.randomUUID();
  this.label=`${projector?'Projector':'Controller'} · ${navigator.platform||'Browser'} · ${this.id.slice(0,4)}`;
  this.record=null;this.connected=false;this.isController=false;this.dirty=false;this.saving=false;this.appliedRevision=-1;
  this.release=null;this.lastSequence=null;this.lastHeartbeat=0;this.error='';this.polling=false;this.stopped=false;
  if(!projector)this.makePanel();
  this.setEditable(false);
  try{const cached=JSON.parse(localStorage.getItem(LAST_KNOWN));if(cached?.settings){this.applySnapshot(cached.settings,cached.metro);document.body.classList.remove('shared-pending');}}catch{}
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.poll();});
  window.addEventListener('online',()=>this.poll());
  window.addEventListener('pagehide',()=>{this.stopped=true;clearTimeout(this.timer);clearTimeout(this.saveTimer);});
  this.poll();
 }
 makePanel(){
  const panel=document.createElement('section');panel.className='shared-control-panel';
  panel.innerHTML='<div><strong>Live master control</strong><p class="shared-status" role="status">Connecting to the shared display…</p><p class="shared-clients"></p></div><div class="shared-actions"><button type="button" class="primary shared-claim">Take control</button><a class="button" href="/test" target="_blank" rel="noopener">Open isolated test mode</a></div>';
  document.querySelector('header').after(panel);this.panel=panel;
  panel.querySelector('.shared-claim').onclick=()=>this.isController?this.releaseControl():this.claim();
 }
 async request(action,payload={}){
  const options={cache:'no-store',signal:AbortSignal.timeout(12000)};
  if(action){options.method='POST';options.headers={'Content-Type':'application/json','x-overhead-client':this.id,'x-overhead-lease':this.token};options.body=JSON.stringify({action,label:this.label,role:this.projector?'projector':'controller',release:this.release,...payload});}
  const endpoint=!action&&this.record?.settings?`/api/control?revision=${this.record.revision}`:'/api/control';
  const response=await fetch(endpoint,options);const result=await response.json();
  if(!response.ok){const error=new Error(result.error||'Shared display unavailable');error.status=response.status;throw error;}
  return result.unchanged&&this.record?{...result,settings:this.record.settings,metro:this.record.metro}:result;
 }
 accept(record){
  if(this.record&&record.storeVersion<this.record.storeVersion)return;
  const previousController=this.isController;
  this.record=record;this.connected=true;
  this.isController=!this.projector&&record.controller?.id===this.id;
  if(previousController&&!this.isController){this.dirty=false;clearTimeout(this.saveTimer);this.error='Control moved or expired. Shared settings have been loaded.';}
  if(record.settings&&!this.dirty&&!this.saving&&record.revision!==this.appliedRevision){
   this.applySnapshot(record.settings,record.metro);this.appliedRevision=record.revision;
   try{localStorage.setItem(LAST_KNOWN,JSON.stringify({settings:record.settings,metro:record.metro}));}catch{}
  }
  if(this.lastSequence===null)this.lastSequence=record.commandSeq;
  else if(this.projector){
   for(const command of record.commands||[]){if(command.seq>this.lastSequence&&record.serverTime-command.at<30000)this.onCommand(command);}
   this.lastSequence=Math.max(this.lastSequence,record.commandSeq);
  }
  if(this.projector&&!record.controller)this.onCommand({type:'lease-ended'});
  if(this.release&&record.release!==this.release)this.updatePending=true;
  this.release=record.release;
  document.body.classList.remove('shared-pending');this.updateUI();
  if(this.updatePending&&!this.dirty&&!this.saving&&!this.isBusy())location.reload();
 }
 updateUI(){
  const editable=this.connected&&!this.updatePending&&(this.isController||(!this.record?.settings&&!this.record?.controller));
  this.setEditable(editable);
  if(!this.panel)return;
  const other=this.record?.controller&&!this.isController;
  let message=this.error;
  if(!message)message=this.updatePending?'A display update is ready. Reloading when the current animation finishes.':!this.connected?'Disconnected — keeping the last shared settings. Editing is paused.':this.record?.settings?(this.isController?(this.dirty?'Saving shared settings…':'You are controlling the live display. Changes sync automatically.'):(other?`Read-only. ${this.record.controller.label} has control.`:'Read-only. Take control to edit the live display.')):'No shared settings yet. Choose the right local settings, then publish this device’s setup.';
  this.panel.querySelector('.shared-status').textContent=message;
  const clients=this.record?.clients||[];
  this.panel.querySelector('.shared-clients').textContent=clients.length?`Connected: ${clients.map(c=>c.label).join(' · ')}`:'';
  const claim=this.panel.querySelector('.shared-claim');
  claim.textContent=this.isController?'Release control':!this.record?.settings?'Publish this device’s settings':other?'Take over control':'Take control';
  claim.disabled=!this.connected||this.claiming||this.saving||this.updatePending;
  this.panel.dataset.connected=String(this.connected);
  const saved=document.getElementById('save-status');if(saved)saved.textContent=!this.connected?'Offline':this.validationError?'Not published':this.dirty||this.saving?'Saving shared settings…':this.record?.settings?`Shared settings v${this.record.revision}`:'Local setup only';
 }
 async poll(){
  clearTimeout(this.timer);if(this.stopped||this.polling)return;this.polling=true;
  try{
   const state=await this.request();if(!this.validationError)this.error='';this.accept(state);
   if(Date.now()-this.lastHeartbeat>10000){this.lastHeartbeat=Date.now();const heartbeat=await this.request('heartbeat');this.accept(heartbeat);}
   if(this.dirty&&this.isController)this.queueSave();
  }catch(error){this.connected=false;this.isController=false;this.error=error.message;document.body.classList.remove('shared-pending');this.updateUI();}
  finally{this.polling=false;if(!this.stopped)this.timer=setTimeout(()=>this.poll(),document.hidden?15000:3000);}
 }
 async claim(){
  if(this.claiming)return;this.claiming=true;this.updateUI();
  try{
   const record=await this.request('claim',{takeover:Boolean(this.record?.controller)});
   this.error='';this.accept(record);
   if(!record.settings){
    if(this.prepareSnapshot)await this.prepareSnapshot();
    this.queueSave();await this.flush();
   }
  }catch(error){this.error=error.message;if(error.status!==422)this.isController=false;else this.validationError=true;}
  finally{this.claiming=false;this.updateUI();}
 }
 async releaseControl(){
  try{await this.flush();this.accept(await this.request('release'));this.error='';}catch(error){this.error=error.message;}
  this.updateUI();
 }
 queueSave(){
  if(!this.connected||!this.isController||this.updatePending)return false;
  this.validationError=false;this.error='';this.dirty=true;clearTimeout(this.saveTimer);this.saveTimer=setTimeout(()=>this.flush(),500);this.updateUI();return true;
 }
 async flush(){
  clearTimeout(this.saveTimer);
  if(this.saving||!this.dirty||!this.isController||!this.connected)return;
  this.saving=true;this.dirty=false;
  try{
   if(this.prepareSnapshot)await this.prepareSnapshot();
   const snapshot=this.getSnapshot();
   const result=await this.request('save',{baseRevision:this.record.revision,...snapshot});
   this.accept(result);if(this.record.revision===result.revision)this.appliedRevision=result.revision;this.error='';
   try{localStorage.setItem(LAST_KNOWN,JSON.stringify({settings:this.record.settings,metro:this.record.metro}));}catch{}
  }catch(error){
   this.dirty=false;this.error=error.message;
   if(error.status===422){this.validationError=true;}
   else if(error.status===409||error.status===423){this.isController=false;this.appliedRevision=-1;try{this.accept(await this.request());}catch{this.connected=false;}}
   else{this.appliedRevision=-1;this.connected=false;this.isController=false;}
  }finally{this.saving=false;this.updateUI();if(this.dirty)this.saveTimer=setTimeout(()=>this.flush(),500);}
 }
 async command(command){
  if(!this.connected||!this.isController){this.error='Take control before sending commands to the live display.';this.updateUI();return;}
  try{const result=await this.request('command',{command:{...command,id:crypto.randomUUID()}});this.accept(result);}
  catch(error){this.error=error.message;this.updateUI();}
 }
}
