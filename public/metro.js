import {cleanMetro} from './metro-settings.js?v=wall-8';
import {placeMetroGroups,moveMetroGroup} from './metro-layout.js?v=wall-8';
import {destinations,departureLabel,upcoming,demoDepartures,departureUrgent} from './metro-data.js?v=wall-8';
export function mountMetro({development=false,external=false,onChange=()=>{}}={}){
 let editable=!external;
 const key=development?'overhead-metro-development-settings':'overhead-metro-settings';
 const clean=raw=>cleanMetro(raw,development);
 let settings=clean();
 if(!external)try{settings=clean(JSON.parse(localStorage.getItem(key)));}catch{}
 if(!external&&new URLSearchParams(location.search).get('metro')==='demo')settings.mode='demo';
 const stage=document.getElementById('stage');
 const projector=document.body.classList.contains('projector');
 const content=document.createElement('div');content.className='display-content';
 content.append(...stage.childNodes);stage.append(content);
 const bar=document.createElement('section');bar.className='metro-bar';bar.setAttribute('aria-label','Sydenham Metro departures');
 bar.innerHTML=`<div class="metro-identity"><svg viewBox="0 0 100 100" role="img" aria-label="Metro"><circle cx="50" cy="50" r="48" fill="#008e90"/><path d="M23 71V29h10l17 24 17-24h10v42H65V49L50 69 35 49v22z" fill="white"/></svg></div>`;
 const identity=bar.querySelector('.metro-identity');
 const track=document.createElement('div');track.className='metro-directions';bar.append(track);
 const blocks=destinations.map(destination=>{
  const block=document.createElement('div');block.className='metro-direction';
  block.innerHTML=`<span class="metro-destination">${destination==='Tallawong'?'Tallawong (City)':destination}</span><span class="metro-times"><span class="metro-next"></span><span class="metro-separator" aria-hidden="true">·</span><span class="metro-following"></span></span><span class="metro-subtitle"></span>`;
  block.setAttribute('aria-label',destination);track.append(block);
  return {destination,subtitle:block.querySelector('.metro-subtitle'),next:block.querySelector('.metro-next'),separator:block.querySelector('.metro-separator'),element:block,following:block.querySelector('.metro-following')};
 });
 stage.append(bar);
 let data=null,error='',timer,controller,generation=0,failures=0,demoStart=Date.now();
 let enabledInput,modeInput,resizeInput,stretchInput,opacityInput,opacityOutput,layoutNote;
 const controls=new Map();
 const sliderSpecs=[
  ['textScale','Text size',75,200,5,'%'],
  ['groupGap','Destination–time spacing',0,8,.25,'% of width'],
  ['tallawongPosition','Tallawong position',0,100,1,'%'],
  ['bankstownPosition','Bankstown position',0,100,1,'%'],
  ['leftInset','Left wall cushion',0,25,.5,'% of width'],
  ['rightInset','Right wall cushion',0,25,.5,'% of width'],
  ['bottomInset','Bottom wall cushion',0,10,.5,'% of width'],
  ['tallawongCount','Tallawong departures shown',1,5,1,''],
  ['bankstownCount','Bankstown departures shown',1,5,1,'']
 ];
 const controlId=key=>'metro-'+key.replace(/[A-Z]/g,letter=>'-'+letter.toLowerCase());
 if(!projector){
  const section=document.createElement('section');section.className='metro-settings';
  section.innerHTML=`<h2>Metro departures</h2><p>Sydenham · Tallawong (City) · Bankstown</p><label class="switch"><input id="metro-enabled" type="checkbox"> Show bottom bar</label><label class="switch"><input id="metro-resize" type="checkbox"> Resize main screen above bar</label><label class="switch"><input id="metro-stretch" type="checkbox"> Stretch resized screen to fill width</label><label>Bar background opacity <output id="metro-opacity-value"></output><input id="metro-opacity" type="range" min="0" max="100" step="5"></label><label>Departure source<select id="metro-mode"><option value="live">Live · Transport for NSW</option><option value="demo">Demo · simulated times</option></select></label><p>Resize keeps the whole screen visible above the bar. Turn it off to overlay the bar.</p><p>Live data: Transport for NSW. Scheduled times are marked. Demo times are simulated.</p><a href="https://transportnsw.info/" target="_blank" rel="noopener">Check transport updates ↗</a>`;
  const layoutControls=document.createElement('div');layoutControls.className='metro-layout-controls';
  layoutControls.innerHTML=`<label class="switch"><input id="metro-combined" type="checkbox"> Keep destination and times together</label><label class="switch"><input id="metro-logo-locked" type="checkbox"> Lock Metro logo on the left</label>`;
  for(const key of ['combined','logoLocked']){
   const input=layoutControls.querySelector('#'+controlId(key));controls.set(key,{input});
   input.onchange=()=>change({...settings,[key]:input.checked});
  }
  for(const [key,label,min,max,step,unit] of sliderSpecs){
   const row=document.createElement('label');row.textContent=label+' ';
   const output=document.createElement('output'),input=document.createElement('input');
   input.type='range';input.id=controlId(key);input.min=min;input.max=max;input.step=step;output.htmlFor=input.id;
   row.append(output,input);layoutControls.append(row);controls.set(key,{input,output,unit});
   input.oninput=()=>change({...settings,[key]:Number(input.value)});
  }
  const help=document.createElement('p');help.textContent='Positions move each combined group independently from left to right, stopping before they overlap. Wall cushions and spacing are percentages of the projected screen width.';layoutControls.append(help);
  layoutNote=document.createElement('p');layoutNote.id='metro-layout-note';layoutNote.setAttribute('role','status');layoutControls.append(layoutNote);
  section.querySelector('#metro-opacity').closest('label').after(layoutControls);
  const sidebar=document.querySelector('.live-controls')||document.querySelector('.sidebar');sidebar.insertBefore(section,sidebar.querySelector('#settings-import')||sidebar.lastElementChild);
  enabledInput=section.querySelector('#metro-enabled');modeInput=section.querySelector('select');resizeInput=section.querySelector('#metro-resize');
  stretchInput=section.querySelector('#metro-stretch');stretchInput.onchange=()=>change({...settings,stretch:stretchInput.checked});
  opacityInput=section.querySelector('#metro-opacity');opacityOutput=section.querySelector('#metro-opacity-value');
  opacityInput.oninput=()=>change({...settings,opacity:Number(opacityInput.value)});
  resizeInput.onchange=()=>change({...settings,resize:resizeInput.checked});
  enabledInput.onchange=()=>change({...settings,enabled:enabledInput.checked});
  modeInput.onchange=()=>change({...settings,mode:modeInput.value});
 }
 function apply(next){const previous=settings;settings=clean(next);if(previous.enabled!==settings.enabled||previous.mode!==settings.mode)restart();else draw();}
 function change(next){
  if(!editable)return;
  if(settings.combined&&bar.dataset.stacked!=='true'){
   const keys=['tallawongPosition','bankstownPosition'],index=keys.findIndex(key=>next[key]!==settings[key]);
   if(index!==-1){
    const trackBox=track.getBoundingClientRect(),boxes=blocks.map(block=>block.element.getBoundingClientRect());
    const positions=moveMetroGroup(track.clientWidth,boxes.map(box=>box.width),boxes.map(box=>box.left-trackBox.left),index,next[keys[index]],stage.clientWidth*.01);
    keys.forEach((key,i)=>{next[key]=Math.max(0,Math.min(100,positions[i]));});
   }
  }
  apply(next);try{localStorage.setItem(key,JSON.stringify(settings));}catch{};onChange();}
 window.addEventListener('storage',event=>{if(!external&&event.key===key){try{apply(JSON.parse(event.newValue));}catch{}}});
 function syncLayoutControls(){
  for(const [key,{input,output,unit}] of controls){
   if(input.type==='checkbox')input.checked=settings[key];else input.value=settings[key];
   input.disabled=!editable||(!settings.combined&&['groupGap','tallawongPosition','bankstownPosition'].includes(key));
   if(output)output.textContent=`${Number(settings[key].toFixed(1))}${unit?' '+unit:''}`;
  }
 }
 function setFollowing(block,count){
  block.visibleFollowing=count;
  block.following.textContent=block.labels.slice(0,count).join(' · ');
  block.separator.hidden=count===0;
  block.element.dataset.visibleCount=String(block.hasFirst?count+1:0);
 }
 function fitGroups(maxFollowing=Infinity){
  const width=track.clientWidth,combined=settings.combined;
  bar.dataset.stacked='false';
  for(const block of blocks){block.element.style.left='';block.element.style.width='';setFollowing(block,Math.min(block.labels.length,maxFollowing));}
  const naturalWidths=()=>blocks.map(block=>block.element.scrollWidth);
  const gap=stage.clientWidth*.01;
  let stacked=false,hidden=false;
  if(combined){
   // Remove the furthest following departure first, keeping each soonest one.
   while(naturalWidths().reduce((a,b)=>a+b,0)+gap>width&&blocks.some(b=>b.visibleFollowing)){
    const block=blocks.filter(b=>b.visibleFollowing).sort((a,b)=>b.followingTimes[b.visibleFollowing-1]-a.followingTimes[a.visibleFollowing-1])[0];
    setFollowing(block,block.visibleFollowing-1);hidden=true;
   }
   const placement=placeMetroGroups(width,naturalWidths(),[settings.tallawongPosition,settings.bankstownPosition],gap);
   stacked=placement.stacked;
   if(!stacked)blocks.forEach((block,index)=>{block.element.style.left=`${placement.lefts[index]}px`;block.element.style.width=`${placement.widths[index]}px`;});
  }else{
   for(const block of blocks){
    while(block.element.scrollWidth>block.element.clientWidth+1&&block.visibleFollowing){setFollowing(block,block.visibleFollowing-1);hidden=true;}
    if(block.element.scrollWidth>block.element.clientWidth+1)stacked=true;
   }
  }
  bar.dataset.stacked=String(stacked);
  if(stacked){
   hidden=false;
   for(const block of blocks){
    block.element.style.left='';block.element.style.width='';setFollowing(block,Math.min(block.labels.length,maxFollowing));
    while(block.element.scrollWidth>block.element.clientWidth+1&&block.visibleFollowing){setFollowing(block,block.visibleFollowing-1);hidden=true;}
   }
  }
  if(layoutNote)layoutNote.textContent=stacked?'Directions stacked to keep the soonest departures readable. Reduce text size or wall cushions to fit one row.':hidden?'Some following departures are hidden to fit. Reduce text size, spacing or wall cushions to show more.':'';
 }
 function layout(){
  if(!settings.enabled)return;
  // Restore requested sizing before measuring; a prior narrow layout must not
  // leave the bar permanently shrunk after the canvas grows again.
  bar.style.setProperty('--metro-scale',String(settings.textScale/100));
  bar.style.setProperty('--metro-bottom-inset',`${settings.bottomInset}cqw`);
  fitGroups();
  const height=stage.clientHeight,maxBarHeight=height*.8;
  let barHeight=bar.getBoundingClientRect().height;
  if(height>0&&barHeight>maxBarHeight){
   // Optional departures go first. Extreme Fill ratios can still need less
   // padding/text size to keep both soonest departures and some main content.
   fitGroups(0);barHeight=bar.getBoundingClientRect().height;
   if(barHeight>maxBarHeight){
    bar.style.setProperty('--metro-bottom-inset',`${Math.min(settings.bottomInset*stage.clientWidth/100,height*.25)}px`);
    fitGroups(0);barHeight=bar.getBoundingClientRect().height;
    let scale=settings.textScale/100;
    for(let attempt=0;attempt<30&&barHeight>maxBarHeight;attempt++){
     scale*=.9;bar.style.setProperty('--metro-scale',String(scale));fitGroups(0);barHeight=bar.getBoundingClientRect().height;
    }
   }
   if(layoutNote)layoutNote.textContent='Layout fitted to screen height to keep both soonest departures and the main display visible. Reduce text size, wall cushions or departures for more space.';
  }
  const resizing=settings.resize;
  stage.classList.toggle('metro-resize',resizing);
  stage.style.setProperty('--metro-bar-height',`${barHeight}px`);
  const scale=resizing&&height?Math.max(0,(height-barHeight)/height):1;
  content.style.transform=`scale(${resizing&&settings.stretch?1:scale},${scale})`;
 }
 new ResizeObserver(layout).observe(stage);
 document.fonts?.ready.then(()=>{if(settings.enabled)layout();});
 function draw(){
  bar.style.setProperty('--metro-background-opacity',String(settings.opacity/100));
  bar.style.setProperty('--metro-scale',String(settings.textScale/100));
  for(const [key,css] of [['groupGap','gap'],['leftInset','left-inset'],['rightInset','right-inset'],['bottomInset','bottom-inset']])bar.style.setProperty('--metro-'+css,`${settings[key]}cqw`);
  bar.dataset.combined=String(settings.combined);bar.dataset.logoLocked=String(settings.logoLocked);
  if(settings.logoLocked){if(identity.parentElement!==bar)bar.prepend(identity);}else if(identity.parentElement!==blocks[0].element)blocks[0].element.prepend(identity);
  bar.hidden=!settings.enabled;stage.classList.toggle('metro-visible',settings.enabled);
  if(enabledInput){enabledInput.checked=settings.enabled;modeInput.value=settings.mode;resizeInput.checked=settings.resize;resizeInput.disabled=!editable||!settings.enabled;enabledInput.disabled=!editable;modeInput.disabled=!editable;opacityInput.disabled=!editable;stretchInput.checked=settings.stretch;stretchInput.disabled=!editable||!settings.enabled||!settings.resize;opacityInput.value=settings.opacity;opacityOutput.textContent=`${settings.opacity}%`;}
  syncLayoutControls();
  if(!settings.enabled){stage.classList.remove('metro-resize');content.style.transform='scale(1,1)';stage.style.setProperty('--metro-bar-height','0px');return;}
  const now=Date.now(),demo=settings.mode==='demo';
  const stale=!demo&&(!data||now-data.observedAt>90000);
  const departures=demo?demoDepartures(demoStart+Math.floor((now-demoStart)/720000)*720000,5):(!stale?data.departures:[]);
  bar.dataset.status=demo?'demo':stale?'unavailable':'live';
  for(const block of blocks){
   const count=settings[block.destination==='Tallawong'?'tallawongCount':'bankstownCount'];
   const services=upcoming(departures,block.destination,now,count),first=services[0];
   block.subtitle.textContent=demo?'DEMO':first&&!first.realtime?'sched.':'';
   block.next.textContent=first?departureLabel(first.time,now):(stale?(error==='Live times not configured'?'Not configured':error?'Unavailable':'Connecting…'):'No services');
   block.hasFirst=Boolean(first);
   block.labels=services.slice(1).map(d=>`${departureLabel(d.time,now)}${!demo&&!d.realtime?' sched.':''}`);
   block.followingTimes=services.slice(1).map(d=>Date.parse(d.time));
   block.element.classList.toggle('metro-urgent',Boolean(first)&&departureUrgent(block.destination,first.time,now));
   const status=demo?'Simulated times':stale?(error||'Connecting'):first?.realtime?'Live times · Transport for NSW':'Scheduled times · Transport for NSW';
   block.element.title=`Sydenham to ${block.destination}: ${status}`;
   block.element.setAttribute('aria-label',`Sydenham to ${block.destination}, ${block.next.textContent}, ${status}. Following: ${block.labels.join(', ')}`);
  }
  layout();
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
 return {getSettings:()=>({...settings}),applySettings:next=>{apply(next);try{localStorage.setItem(key,JSON.stringify(settings));}catch{}},setEditable:value=>{editable=value;draw();}};
}
