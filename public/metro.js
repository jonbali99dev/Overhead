import {destinations,departureLabel,upcoming,demoDepartures} from './metro-data.js';
const key='overhead-metro-development-settings';
export function mountMetro(){
 let settings={enabled:true,mode:'live'};
 try{settings=clean(JSON.parse(localStorage.getItem(key)));}catch{}
 if(new URLSearchParams(location.search).get('metro')==='demo')settings.mode='demo';
 function clean(raw){return {enabled:raw?.enabled!==false,mode:raw?.mode==='demo'?'demo':'live'};}
 const stage=document.getElementById('stage');
 const projector=document.body.classList.contains('projector');
 const bar=document.createElement('section');bar.className='metro-bar';bar.setAttribute('aria-label','Sydenham Metro departures');
 bar.innerHTML=`<div class="metro-identity"><svg viewBox="0 0 100 100" role="img" aria-label="Metro"><circle cx="50" cy="50" r="48" fill="#008e90"/><path d="M23 71V29h10l17 24 17-24h10v42H65V49L50 69 35 49v22z" fill="white"/></svg></div>`;
 const blocks=destinations.map((destination,index)=>{
  const block=document.createElement('div');block.className='metro-direction';
  block.innerHTML=`<span class="metro-arrow" aria-hidden="true">${index?'↓':'↑'}</span><div><p class="metro-destination">${destination}</p><div class="metro-subtitle"></div></div><div class="metro-next"><span></span><small class="metro-following"></small></div>`;
  block.setAttribute('aria-label',`${destination}, ${index?'down':'up'}`);bar.append(block);
  return {destination,subtitle:block.querySelector('.metro-subtitle'),next:block.querySelector('.metro-next span'),following:block.querySelector('small')};
 });
 stage.append(bar);
 let data=null,error='',timer,controller,generation=0,failures=0,demoStart=Date.now();
 let enabledInput,modeInput;
 if(!projector){
  const section=document.createElement('section');section.className='metro-settings';
  section.innerHTML=`<h2>Metro departures</h2><p class="metro-dev-note">Development route · Sydenham</p><label class="switch"><input id="metro-enabled" type="checkbox"> Show bottom bar</label><label>Departure source<select id="metro-mode"><option value="live">Live · Transport for NSW</option><option value="demo">Demo · simulated times</option></select></label><p>Tallawong ↑ · Bankstown ↓<br>Next departure and two following services.</p><p>Live data: Transport for NSW. Scheduled times are marked. Demo times are simulated.</p><a href="https://transportnsw.info/" target="_blank" rel="noopener">Check transport updates ↗</a>`;
  document.querySelector('.sidebar').prepend(section);
  enabledInput=section.querySelector('input');modeInput=section.querySelector('select');
  enabledInput.onchange=()=>change({...settings,enabled:enabledInput.checked});
  modeInput.onchange=()=>change({...settings,mode:modeInput.value});
 }else{
  const controls=document.createElement('div');controls.className='metro-controls';
  const toggle=document.createElement('button');toggle.textContent='Metro bar (M)';toggle.onclick=()=>change({...settings,enabled:!settings.enabled});controls.append(toggle);document.body.append(controls);
  document.addEventListener('keydown',event=>{if(event.key.toLowerCase()==='m'&&!event.ctrlKey&&!event.metaKey&&!event.altKey)change({...settings,enabled:!settings.enabled});});
 }
 function change(next){settings=clean(next);try{localStorage.setItem(key,JSON.stringify(settings));}catch{};restart();}
 window.addEventListener('storage',event=>{if(event.key===key){try{settings=clean(JSON.parse(event.newValue));restart();}catch{}}});
 function draw(){
  bar.hidden=!settings.enabled;stage.classList.toggle('metro-visible',settings.enabled);
  if(enabledInput){enabledInput.checked=settings.enabled;modeInput.value=settings.mode;}
  if(!settings.enabled)return;
  const now=Date.now(),demo=settings.mode==='demo';
  const stale=!demo&&(!data||now-data.observedAt>90000);
  const departures=demo?demoDepartures(demoStart+Math.floor((now-demoStart)/720000)*720000):(!stale?data.departures:[]);
  bar.dataset.status=demo?'demo':stale?'unavailable':'live';
  for(const block of blocks){
   const services=upcoming(departures,block.destination,now),first=services[0];
   block.subtitle.textContent=demo?'Sydenham · DEMO':stale?(error||'Sydenham · Connecting…'):`Sydenham · ${first?.realtime?'Live':'Scheduled'} · TfNSW`;
   block.next.textContent=first?departureLabel(first.time,now):'—';
   block.following.textContent=services.slice(1).map(d=>`${departureLabel(d.time,now)}${!demo&&!d.realtime?' sched.':''}`).join(' · ')||(!stale&&!demo?'No upcoming services':'');
  }
 }
 async function poll(run){
  if(run!==generation||!settings.enabled||settings.mode!=='live'||document.hidden)return;
  controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),14000);
  try{
   const response=await fetch('/api/metro',{signal:controller.signal});const result=await response.json();
   if(run!==generation)return;
   if(!response.ok){error=result.code==='NOT_CONFIGURED'?'Live times not configured':'Times unavailable';throw new Error('unavailable');}
   if(!Array.isArray(result.departures)||!Number.isFinite(result.observedAt)||Math.abs(Date.now()-result.observedAt)>90000)throw new Error('invalid');
   data=result;error='';failures=0;
  }catch{if(run!==generation)return;failures++;if(!error)error='Times unavailable';}
  finally{clearTimeout(timeout);}
  if(run!==generation)return;
  draw();timer=setTimeout(()=>poll(run),Math.min(120000,30000*2**Math.min(failures,2)));
 }
 function restart(){generation++;clearTimeout(timer);controller?.abort();data=null;error='';failures=0;draw();poll(generation);}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){generation++;clearTimeout(timer);controller?.abort();}else restart();});
 setInterval(()=>{if(!document.hidden)draw();},1000);
 restart();
}
