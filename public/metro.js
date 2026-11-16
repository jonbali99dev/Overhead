import {destinations,departureLabel,upcoming,demoDepartures,departureUrgent} from './metro-data.js?v=departure-4';
export function mountMetro({development=false}={}){
 const key=development?'overhead-metro-development-settings':'overhead-metro-settings';
 let settings={enabled:development,mode:'live',resize:true,stretch:false,opacity:85};
 try{settings=clean(JSON.parse(localStorage.getItem(key)));}catch{}
 if(new URLSearchParams(location.search).get('metro')==='demo')settings.mode='demo';
 function clean(raw){return {enabled:typeof raw?.enabled==='boolean'?raw.enabled:development,mode:raw?.mode==='demo'?'demo':'live',resize:raw?.resize!==false,stretch:raw?.stretch===true,opacity:typeof raw?.opacity==='number'&&Number.isFinite(raw.opacity)?Math.max(0,Math.min(100,raw.opacity)):85};}
 const stage=document.getElementById('stage');
 const projector=document.body.classList.contains('projector');
 const content=document.createElement('div');content.className='display-content';
 content.append(...stage.childNodes);stage.append(content);
 const bar=document.createElement('section');bar.className='metro-bar';bar.setAttribute('aria-label','Sydenham Metro departures');
 bar.innerHTML=`<div class="metro-identity"><svg viewBox="0 0 100 100" role="img" aria-label="Metro"><circle cx="50" cy="50" r="48" fill="#008e90"/><path d="M23 71V29h10l17 24 17-24h10v42H65V49L50 69 35 49v22z" fill="white"/></svg></div>`;
 const blocks=destinations.map(destination=>{
  const block=document.createElement('div');block.className='metro-direction';
  block.innerHTML=`<span class="metro-destination">${destination==='Tallawong'?'Tallawong (City)':destination}</span><span class="metro-times"><span class="metro-next"></span><span class="metro-separator" aria-hidden="true">·</span><span class="metro-following"></span></span><span class="metro-subtitle"></span>`;
  block.setAttribute('aria-label',destination);bar.append(block);
  return {destination,subtitle:block.querySelector('.metro-subtitle'),next:block.querySelector('.metro-next'),separator:block.querySelector('.metro-separator'),element:block,following:block.querySelector('.metro-following')};
 });
 stage.append(bar);
 let data=null,error='',timer,controller,generation=0,failures=0,demoStart=Date.now();
 let enabledInput,modeInput,resizeInput,stretchInput,opacityInput,opacityOutput;
 if(!projector){
  const section=document.createElement('section');section.className='metro-settings';
  section.innerHTML=`<h2>Metro departures</h2><p>Sydenham · Tallawong (City) · Bankstown</p><label class="switch"><input id="metro-enabled" type="checkbox"> Show bottom bar</label><label class="switch"><input id="metro-resize" type="checkbox"> Resize main screen above bar</label><label class="switch"><input id="metro-stretch" type="checkbox"> Stretch resized screen to fill width</label><label>Bar background opacity <output id="metro-opacity-value"></output><input id="metro-opacity" type="range" min="0" max="100" step="5"></label><label>Departure source<select id="metro-mode"><option value="live">Live · Transport for NSW</option><option value="demo">Demo · simulated times</option></select></label><p>Resize keeps the whole screen visible above the bar. Turn it off to overlay the bar.</p><p>Live data: Transport for NSW. Scheduled times are marked. Demo times are simulated.</p><a href="https://transportnsw.info/" target="_blank" rel="noopener">Check transport updates ↗</a>`;
  const sidebar=document.querySelector('.sidebar');sidebar.insertBefore(section,sidebar.querySelector('#export')?.closest('section')||sidebar.lastElementChild);
  enabledInput=section.querySelector('#metro-enabled');modeInput=section.querySelector('select');resizeInput=section.querySelector('#metro-resize');
  stretchInput=section.querySelector('#metro-stretch');stretchInput.onchange=()=>change({...settings,stretch:stretchInput.checked});
  opacityInput=section.querySelector('#metro-opacity');opacityOutput=section.querySelector('#metro-opacity-value');
  opacityInput.oninput=()=>change({...settings,opacity:Number(opacityInput.value)});
  resizeInput.onchange=()=>change({...settings,resize:resizeInput.checked});
  enabledInput.onchange=()=>change({...settings,enabled:enabledInput.checked});
  modeInput.onchange=()=>change({...settings,mode:modeInput.value});
 }else{
  const controls=document.createElement('div');controls.className='metro-controls';
  const toggle=document.createElement('button');toggle.textContent='Metro bar (M)';toggle.onclick=()=>change({...settings,enabled:!settings.enabled});controls.append(toggle);document.body.append(controls);
  document.addEventListener('keydown',event=>{if(event.key.toLowerCase()==='m'&&!event.ctrlKey&&!event.metaKey&&!event.altKey)change({...settings,enabled:!settings.enabled});});
 }
 function apply(next){const previous=settings;settings=clean(next);if(previous.enabled!==settings.enabled||previous.mode!==settings.mode)restart();else draw();}
 function change(next){apply(next);try{localStorage.setItem(key,JSON.stringify(settings));}catch{}}
 window.addEventListener('storage',event=>{if(event.key===key){try{apply(JSON.parse(event.newValue));}catch{}}});
 function layout(){
  const resizing=settings.enabled&&settings.resize;
  stage.classList.toggle('metro-resize',resizing);
  const height=stage.clientHeight;
  const scale=resizing&&height?Math.max(0,(height-bar.getBoundingClientRect().height)/height):1;
  content.style.transform=`scale(${resizing&&settings.stretch?1:scale},${scale})`;
 }
 new ResizeObserver(layout).observe(stage);
 function draw(){
  bar.style.setProperty('--metro-background-opacity',String(settings.opacity/100));
  bar.hidden=!settings.enabled;stage.classList.toggle('metro-visible',settings.enabled);
  layout();
  if(enabledInput){enabledInput.checked=settings.enabled;modeInput.value=settings.mode;resizeInput.checked=settings.resize;resizeInput.disabled=!settings.enabled;stretchInput.checked=settings.stretch;stretchInput.disabled=!settings.enabled||!settings.resize;opacityInput.value=settings.opacity;opacityOutput.textContent=`${settings.opacity}%`;}
  if(!settings.enabled)return;
  const now=Date.now(),demo=settings.mode==='demo';
  const stale=!demo&&(!data||now-data.observedAt>90000);
  const departures=demo?demoDepartures(demoStart+Math.floor((now-demoStart)/720000)*720000):(!stale?data.departures:[]);
  bar.dataset.status=demo?'demo':stale?'unavailable':'live';
  for(const block of blocks){
   const services=upcoming(departures,block.destination,now),first=services[0];
   block.subtitle.textContent=demo?'DEMO':first&&!first.realtime?'sched.':'';
   block.next.textContent=first?departureLabel(first.time,now):(stale?(error==='Live times not configured'?'Not configured':error?'Unavailable':'Connecting…'):'No services');
   block.following.textContent=services.slice(1).map(d=>`${departureLabel(d.time,now)}${!demo&&!d.realtime?' sched.':''}`).join(' · ');
   block.separator.hidden=services.length<2;
   block.element.classList.toggle('metro-urgent',Boolean(first)&&departureUrgent(block.destination,first.time,now));
   const status=demo?'Simulated times':stale?(error||'Connecting'):first?.realtime?'Live times · Transport for NSW':'Scheduled times · Transport for NSW';
   block.element.title=`Sydenham to ${block.destination}: ${status}`;
   block.element.setAttribute('aria-label',`Sydenham to ${block.destination}, ${block.next.textContent}, ${status}. Following: ${block.following.textContent}`);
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
