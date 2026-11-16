import {deployment} from './deployment.js?v=master-6';
import {candidates,metresFromFeet,liveAnimationTime,canStartLiveFlight} from './tracking.js?v=flight-timing-diagnostics';
import {defaults,cleanConfig,encodeConfig,decodeConfig,inbound,youtubeId,planeShape,planeSizeFor,flightLabelLayout,aircraftModelCode,fliesRight,clockTimeZones,displayFontFor} from './flight.js?v=font-stretch-5';
import {saveMedia,getMedia} from './media.js';
const metroDevelopment=/^\/dev\/metro(?:\/display)?\/?$/.test(location.pathname)||/^\/test(?:\/display)?\/?$/.test(location.pathname)||deployment.environment==='preview';
const sharedMode=!metroDevelopment;
let sharedClient=null,metroHandle=null,liveControls=null;
if(sharedMode&&document.body.classList.contains('projector'))document.body.classList.add('shared-pending');
const $=id=>document.getElementById(id),isProjector=document.body.classList.contains('projector'),KEY=metroDevelopment?'overhead-dev-metro-display':'overhead-display-v2';
const SAMPLE_KEY=metroDevelopment?'overhead-dev-metro-sample':'overhead-sample-display', DOCUMENT_KEY=metroDevelopment?'overhead-dev-metro-document':'overhead-document-display';
const REFRESH_KEY=metroDevelopment?'overhead-dev-metro-refresh':'overhead-refresh-screens';
function readSaved(key){
 try{return JSON.parse(localStorage.getItem(key));}catch{return null;}
}
function savedDisplay(source, legacy=readSaved(KEY)){
 return readSaved(source==='sample'?SAMPLE_KEY:DOCUMENT_KEY) ||
  (legacy?.source===source?legacy:null);
}
const saved=readSaved(KEY);
const fixedSample=isProjector&&(location.pathname.replace(/\/$/,'')==='/sample'||location.pathname.startsWith('/dev/metro/'));
const samplePreset=isProjector&&(fixedSample||new URLSearchParams(location.search).get('menu')==='sample');
const linked=sharedMode?null:decodeConfig(location.hash);
if(sharedMode&&location.hash)history.replaceState(null,'',location.pathname+location.search);
const source=samplePreset?'sample':linked?.source||saved?.source||(metroDevelopment?'sample':'document');
function displayConfig(source, settings){
 return cleanConfig({live:source==='sample',...settings,source});
}
let config=displayConfig(source,linked||savedDisplay(source,saved));

const sampleMenuUrl='https://sampleroastery.cargo.site/';
const sampleWidth=1440,sampleHeight=1080;
const displayAspect=()=>config.source==='sample'?'4:3':config.aspect;
let channel;try{if(!sharedMode)channel=new BroadcastChannel(metroDevelopment?'overhead-dev-metro':'overhead-display');}catch{}
let mediaKey='',mediaUrl='',mediaVersion=0,mediaRefreshTimer,activeAnimation=null,activeFlight=null,frozen=false,liveTimer,liveGeneration=0,feed=[],feedTime=0,failures=0,busy=false;
const DIAGNOSTICS_KEY=metroDevelopment?'overhead-dev-metro-diagnostics':'overhead-tracking-diagnostics';
const diagnostics=Array.isArray(readSaved(DIAGNOSTICS_KEY))?readSaved(DIAGNOSTICS_KEY).slice(-2000):[];
function saveDiagnostics(){
 try{
  const saved=readSaved(DIAGNOSTICS_KEY);
  const entries=[...(Array.isArray(saved)?saved:[]),...diagnostics];
  const merged=[...new Map(entries.map(entry=>[JSON.stringify(entry),entry])).values()]
   .sort((a,b)=>String(a.time).localeCompare(String(b.time))).slice(-2000);
  diagnostics.splice(0,diagnostics.length,...merged);
  localStorage.setItem(DIAGNOSTICS_KEY,JSON.stringify(diagnostics));
 }catch{}
}
setInterval(saveDiagnostics,10000);
window.addEventListener('pagehide',saveDiagnostics);
const diagnosticReasons=new Map();
function recordTracking(a,reason,extra={}){
 const key=a.hex||'feed';
 if(diagnosticReasons.get(key)===reason)return;
 diagnosticReasons.set(key,reason);
 const entry={time:new Date().toISOString(),hex:a.hex,callsign:a.flight?.trim(),reason,...extra};
 diagnostics.push(entry);
 if(diagnostics.length>2000)diagnostics.shift();
 if(diagnosticReasons.size>2000)diagnosticReasons.delete(diagnosticReasons.keys().next().value);
 console.info('[Overhead tracking]',entry);
}
// Read/export bounded diagnostics from the display's browser console.
window.overheadDiagnostics={entries:()=>diagnostics.map(entry=>({...entry})),export:()=>JSON.stringify(diagnostics,null,2)};
const seen=new Map(),routes=new Map(),pendingRoutes=new Set();
const names={QFA:'Qantas',VOZ:'Virgin Australia',JST:'Jetstar',RXA:'Rex',UAE:'Emirates',SIA:'Singapore Airlines',ANZ:'Air New Zealand',QTR:'Qatar Airways',CPA:'Cathay Pacific',ETD:'Etihad',THA:'Thai Airways',ANA:'ANA',JAL:'Japan Airlines',UAL:'United Airlines',DAL:'Delta Air Lines',CSN:'China Southern',CES:'China Eastern',CCA:'Air China',SCO:'Scoot',QLK:'QantasLink'},models={B738:'Boeing 737-800',B789:'Boeing 787-9',B788:'Boeing 787-8',B77W:'Boeing 777-300ER',A388:'Airbus A380',A320:'Airbus A320',A321:'Airbus A321',A359:'Airbus A350-900',DH8D:'Dash 8',SF34:'Saab 340',B744:'Boeing 747-400',E190:'Embraer E190'};
const airlineCodes={QFA:'QF',VOZ:'VA',JST:'JQ',RXA:'ZL',UAE:'EK',SIA:'SQ',ANZ:'NZ',QTR:'QR',CPA:'CX',ETD:'EY',THA:'TG',ANA:'NH',JAL:'JL',UAL:'UA',DAL:'DL',CSN:'CZ',CES:'MU',CCA:'CA',SCO:'TR',QLK:'QF'};
function notice(message,error=false){if($('save-status')){$('save-status').textContent=message;$('save-status').style.color=error?'#b04c35':'';}}
function projectorUrl(){if(metroDevelopment)return `${location.origin}/test/display#${encodeConfig(config)}`;return `${location.origin}/sample`;}
function persist(){
 let saved=true;
 try{
  const settings=JSON.stringify(config);
  localStorage.setItem(config.source==='sample'?SAMPLE_KEY:DOCUMENT_KEY,settings);
  localStorage.setItem(KEY,settings);
  notice(sharedMode?'Local fallback saved':'Saved in this browser');
 }catch{
  saved=false;
  notice('Could not save. Export settings to keep them.',true);
 }
 if(sharedMode){const queued=sharedClient?.queueSave();notice(queued?'Saving shared settings…':'Read-only / local setup. Take control to publish.');}
 channel?.postMessage({type:'config',config});
 if($('open-projector'))$('open-projector').href=projectorUrl();
 return saved;
}
function fit(){const wrap=isProjector?document.querySelector('.projection'):document.querySelector('.canvas-wrap');const stage=$('stage');let w=wrap.clientWidth-(isProjector?0:36),h=isProjector?wrap.clientHeight:Math.min(innerHeight*.72,820);if(!isProjector&&innerWidth<850)h=480;
 const aspect=displayAspect();
 const [width,height]=aspect.split(':').map(Number);
 const ratio=aspect==='fill'?w/h:width/height;if(w/h>ratio)w=h*ratio;else h=w/ratio;stage.style.width=`${w}px`;stage.style.height=`${h}px`;stage.style.setProperty('--sample-scale',Math.min(w/sampleWidth,h/sampleHeight));if($('preview-ratio'))$('preview-ratio').textContent=aspect==='fill'?'Fill':aspect;}
function renderDocument(rebuild=false){const doc=$('document');doc.style.gridTemplateColumns=`repeat(${config.columns}, minmax(0,1fr))`;doc.style.gap=`${config.gap}cqw`;doc.style.padding=`${config.padding}cqw`;doc.style.fontSize=`${config.fontSize}cqw`;doc.style.lineHeight=config.lineHeight;doc.style.color=config.color;doc.style.textAlign=config.align;
 if(rebuild||doc.children.length!==config.columns){doc.replaceChildren();for(let i=0;i<config.columns;i++){const col=document.createElement('div');col.className='doc-column';col.textContent=config.text[i];if(!isProjector){col.contentEditable=(!sharedMode||sharedClient?.isController||(!sharedClient?.record?.settings&&!sharedClient?.record?.controller&&sharedClient?.connected))?'plaintext-only':'false';col.setAttribute('role','textbox');col.setAttribute('aria-readonly',String(col.contentEditable==='false'));col.setAttribute('aria-label',`Document column ${i+1}`);col.setAttribute('aria-multiline','true');col.spellcheck=false;col.addEventListener('input',()=>{config.text[i]=col.innerText.slice(0,20000);persist();});}doc.append(col);}}
}
function renderSampleMenu(){
 const active=config.source==='sample';
 const menu=$('sample-menu');
 menu.hidden=!active;
 $('document').hidden=active;
 for(const id of ['canvas-color','document-background','document-controls']){
  const controls=$(id);
  if(controls) controls.hidden=active;
 }
 const note=$('sample-source-note');
 if(note) note.hidden=!active;
 if(!active){
  menu.replaceChildren();
  return;
 }
 if(menu.firstElementChild) return;
 const frame=document.createElement('iframe');
 frame.title='Sample Roastery Menu';
 frame.src=sampleMenuUrl;
 frame.allow='autoplay; encrypted-media; fullscreen';
 frame.width=sampleWidth;
 frame.height=sampleHeight;
 frame.setAttribute('scrolling','no');
 menu.append(frame);
}

function errorMedia(text=''){$('media-error').hidden=!text;$('media-error').textContent=text;}
async function renderBackground(){
 $('stage').style.background=config.background;
 const key=config.source==='sample'?'sample':[config.backgroundType,config.youtube,config.mediaId].join('|');if(key===mediaKey)return;mediaKey=key;const run=++mediaVersion;
 clearTimeout(mediaRefreshTimer);
 const container=$('background-media');container.replaceChildren();if(mediaUrl){URL.revokeObjectURL(mediaUrl);mediaUrl='';}errorMedia();
 if(config.source==='sample') return;
 if(config.backgroundType==='youtube'){const id=youtubeId(config.youtube);if(!id){errorMedia('Add a valid YouTube link in the editor.');return;}const iframe=document.createElement('iframe');iframe.title='Looping background video';iframe.allow='autoplay; encrypted-media; picture-in-picture';iframe.referrerPolicy='strict-origin-when-cross-origin';iframe.src=`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&playsinline=1&rel=0&disablekb=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;container.append(iframe);}
 if(config.backgroundType==='upload'){
 try{const cloud=config.mediaId.startsWith('cloud:');const file=cloud?await sharedMediaUrl(config.mediaId.slice(6)):await getMedia(config.mediaId);if(run!==mediaVersion)return;if(!file){errorMedia('Background file is not on this device. Upload it in the editor.');return;}if(!cloud)mediaUrl=URL.createObjectURL(file);const el=document.createElement(file.type.startsWith('video/')?'video':'img');el.src=cloud?file.url:mediaUrl;if(cloud)mediaRefreshTimer=setTimeout(()=>{mediaKey='';renderBackground();},2700000);if(el.tagName==='VIDEO'){el.muted=true;el.autoplay=true;el.loop=true;el.playsInline=true;el.addEventListener('error',()=>errorMedia('This browser cannot play this video. Try an MP4 with H.264 video.'));el.addEventListener('canplay',()=>el.play().catch(()=>errorMedia('Click the screen to start the video.')));}else{el.alt='Background';el.onerror=()=>errorMedia('This image format is not supported.');}container.append(el);}catch{if(run===mediaVersion)errorMedia('Browser storage is unavailable. Use a YouTube background or enable storage.');}}
}
function selectedModel(){
 const model=$('demo-aircraft')?.value;
 return aircraftModelCode(model==='other'?$('custom-aircraft').value:model);
}
function syncSizeControls(){
 const preview=$('demo-aircraft');
 if(!preview)return;
 $('custom-aircraft-label').hidden=preview.value!=='other';
 const model=selectedModel();
 const override=config.aircraftSizes[model];
 const size=planeSizeFor(config,model);
 $('plane-size-override').disabled=!model;
 $('plane-size-override').checked=override!==undefined;
 $('silhouette-size').disabled=override===undefined;
 $('silhouette-size').value=size;
 $('silhouette-size-value').textContent=size;
}

function syncControls(){syncSizeControls();document.querySelectorAll('[data-setting]').forEach(el=>{el.setAttribute('aria-label',(el.type==='checkbox'?el.closest('label')?.textContent.trim():el.closest('label')?.childNodes[0]?.textContent.trim())||el.dataset.setting);const key=el.dataset.setting;
 if(key==='aspect')el.disabled=config.source==='sample';
 const value=key==='aspect'?displayAspect():config[key];if(el.type==='checkbox')el.checked=value;else el.value=value;});document.querySelectorAll('[data-output]').forEach(el=>el.textContent=config[el.dataset.output]);if($('youtube-url'))$('youtube-url').value=config.youtube;if($('media-status'))$('media-status').textContent=config.mediaName?`${config.mediaName} · ${sharedMode?'shared display':'this browser only'}`:sharedMode?'Shared with projectors when published. Maximum 250 MB.':'Stored on this device. Maximum 250 MB.';if($('youtube-controls'))$('youtube-controls').hidden=config.backgroundType!=='youtube';if($('upload-controls'))$('upload-controls').hidden=config.backgroundType!=='upload';}
const clock=$('display-clock');
const clockZoneSelect=$('clock-time-zone');
if(clockZoneSelect){
 for(const zone of clockTimeZones){
  clockZoneSelect.add(new Option(zone.replaceAll('_',' ').replaceAll('/',' / '),zone));
 }
}
let clockTimer,clockFormat;
function updateClock(){
 const now=new Date();
 clock.textContent=clockFormat.format(now);
 clock.dateTime=now.toISOString();
 clockTimer=setTimeout(updateClock,60000-(now.getTime()%60000));
}
function renderClock(){
 clock.hidden=!config.clockEnabled;
 clock.classList.toggle('has-background',config.clockBackground);
 clock.classList.toggle('has-text-shadow',config.clockShadow);
 clock.style.color=config.clockColor;
 clock.dataset.corner=config.clockCorner;
 clock.style.fontSize=`${config.clockSize}cqw`;
 clearTimeout(clockTimer);
 if(config.clockEnabled){
  if(clockFormat?.resolvedOptions().timeZone!==config.clockTimeZone){
   clockFormat=new Intl.DateTimeFormat('en-AU',{
    timeZone:config.clockTimeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'
   });
  }
  updateClock();
 }
}
function render(rebuild=false){$('stage').style.fontFamily=displayFontFor(config);$('stage').style.setProperty('--display-font',displayFontFor(config));fit();renderClock();renderDocument(rebuild);renderSampleMenu();renderBackground();syncControls();if($('open-projector'))$('open-projector').href=projectorUrl();}
function receive(next,{authoritative=false}={}){
 if(!authoritative&&isProjector&&next.source!==config.source)return;
 const previous=config;
 config=cleanConfig(next);
 if(!sharedMode&&isProjector&&(!fixedSample||location.hash))history.replaceState(null,'',`#${encodeConfig(config)}`);
 render(true);
 if(previous.live!==config.live||previous.lat!==config.lat||previous.lon!==config.lon)restartTracking();
 if(activeFlight && (
  previous.flightInfoScale!==config.flightInfoScale || previous.opacity!==config.opacity || previous.blur!==config.blur || previous.thickness!==config.thickness ||
  planeSizeFor(previous,activeFlight.a.t)!==planeSizeFor(config,activeFlight.a.t)
 )){
  updateShadow($('flyover').querySelector('.plane-shadow'),activeFlight.a.t);
 }
}
channel?.addEventListener('message',e=>{if(e.data?.type==='config')receive(e.data.config);if(e.data?.type==='demo'){fly(e.data.aircraft,e.data.route,true,e.data.freeze);}});
window.addEventListener('storage',e=>{if(!sharedMode&&e.key===KEY&&e.newValue){try{receive(JSON.parse(e.newValue));}catch{}}});
window.addEventListener('hashchange',()=>{if(sharedMode)return;const value=decodeConfig(location.hash);if(value)receive(value);});
window.addEventListener('resize',fit);new ResizeObserver(fit).observe(isProjector?document.querySelector('.projection'):document.querySelector('.canvas-wrap'));
function updateShadow(shadow, aircraftType){
 const shape=planeShape(config.thickness,aircraftType);
 shadow.parentElement.style.setProperty('--plane-size',planeSizeFor(config,aircraftType)/100);
 const layout=flightLabelLayout(config,aircraftType,!shadow.classList.contains('reverse'));
 shadow.parentElement.style.setProperty('--flight-label-left',`${layout.left}%`);
 shadow.parentElement.style.setProperty('--flight-label-scale',layout.scale);
 shadow.style.opacity=config.opacity/100;
 shadow.querySelector('feGaussianBlur').setAttribute('stdDeviation',config.blur);
 const contour=shadow.querySelector('[data-aircraft]');
 contour.setAttribute('d',shape.outline);
 contour.setAttribute('stroke-width',shape.strokeWidth);
 shadow.setAttribute('aria-label',`${aircraftModelCode(aircraftType)||'Generic'} aircraft shadow`);
}

const shadowMarkup=`<svg class="plane-shadow" viewBox="0 0 1000 680" preserveAspectRatio="xMidYMid meet" aria-label="Aircraft shadow" role="img">
 <defs><filter id="soft-shadow" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB"><feGaussianBlur/></filter></defs>
 <path data-aircraft stroke="#141812" stroke-linejoin="round"/>
</svg>`;
function stopFlight(){activeAnimation?.cancel();activeAnimation=null;activeFlight=null;busy=false;frozen=false;$('flyover').hidden=true;$('attribution').hidden=true;if($('freeze'))$('freeze').textContent='Freeze at centre';}
function fly(a,route,demo=false,freeze=false){
 stopFlight();busy=true;const layer=$('flyover');layer.replaceChildren();layer.hidden=false;const group=document.createElement('div');group.className='flying-group';group.innerHTML=shadowMarkup;const shadow=group.querySelector('svg');const right=fliesRight(a,route,config);shadow.classList.toggle('reverse',!right);updateShadow(shadow,a.t);
 const label=document.createElement('div');
 label.className='flight-label';
 group.append(label);
 layer.append(group);
 activeFlight={a,route,demo,label};
 updateFlightLabel();
 if(!demo&&!route)loadRoute(a);
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const travel=Math.max(90,35+planeSizeFor(config,a.t)/2);
 activeAnimation=group.animate(reduce?[{transform:'translateX(0)'},{transform:'translateX(0)'}]:[{transform:`translateX(${right?-travel:travel}%)`},{transform:`translateX(${right?travel:-travel}%)`}],{duration:config.duration*1000,easing:'linear',fill:'forwards'});
 if(!demo)activeAnimation.currentTime=liveAnimationTime(a.triggerSeconds,config.duration);
 const animation=activeAnimation;animation.finished.then(()=>{if(activeAnimation===animation)stopFlight();}).catch(()=>{});
 if(freeze){animation.pause();animation.currentTime=config.duration*500;frozen=true;if($('freeze'))$('freeze').textContent='Clear preview';}
}
function demo(arriving=true,freeze=false){const a={hex:'demo',flight:arriving?'QFA412':'VOZ859',r:'VH-VYK',t:selectedModel()||'B738',lat:config.lat,lon:config.lon,track:arriving?160:340,gs:184,alt_baro:2400,closestDistance:0.45,closestDirection:arriving?'north':'south'};const route=arriving?{origin:'Melbourne',destination:'Sydney',originCode:'MEL',destinationCode:'SYD'}:{origin:'Sydney',destination:'Melbourne',originCode:'SYD',destinationCode:'MEL'};fly(a,route,true,freeze);if(sharedMode)sharedClient?.command({type:'demo',aircraft:a,route,freeze});else channel?.postMessage({type:'demo',aircraft:a,route,freeze});}
function startBackground(){const media=$('background-media');media.querySelector('video')?.play().then(()=>errorMedia()).catch(()=>{});media.querySelector('iframe')?.contentWindow?.postMessage(JSON.stringify({event:'command',func:'playVideo',args:[]}), 'https://www.youtube-nocookie.com');}
$('stage').addEventListener('click',startBackground);
function feedStatus(text){if($('feed-status'))$('feed-status').textContent=text;}
function updateFlightLabel(){
 const {a,route,demo,label}=activeFlight;
 const reportedCallsign=a.flight?.trim();
 const callsign=reportedCallsign&&!/^@+$/.test(reportedCallsign)?reportedCallsign:a.r||'Aircraft';
 const prefix=callsign.slice(0,3).toUpperCase();
 const airline=route?.airline||names[prefix];
 const code=route?.airlineCode||airlineCodes[prefix];
 const company=document.createElement('p');
 company.className='flight-company';
 if(airline){
  const badge=document.createElement('span');
  badge.className='airline-badge';
  badge.setAttribute('aria-hidden','true');
  badge.textContent=code||airline.split(/\s+/).slice(0,2).map(word=>word[0]).join('');
  if(/^[A-Z0-9]{2}$/.test(code||'')){
   const logo=document.createElement('img');
   logo.alt='';
   logo.referrerPolicy='no-referrer';
   logo.hidden=true;
   logo.addEventListener('load',()=>{
    logo.hidden=false;
    badge.replaceChildren(logo);
   },{once:true});
   logo.src=`https://images.kiwi.com/airlines/64/${code}.png`;
   badge.append(logo);
  }
  company.append(badge,airline);
 }else{
  company.textContent='Aircraft overhead';
 }
 const heading=document.createElement('h2');
 heading.textContent=route?`${route.origin} → ${route.destination}`:callsign;
 const details=document.createElement('div');
 details.className='flight-details';
 label.replaceChildren(company,heading,details);
 const rows=[
  ['flight-model',models[a.t]||a.t],
  ['flight-metric',Number.isFinite(a.alt_baro)?`Altitude ${Math.round(metresFromFeet(a.alt_baro)).toLocaleString('en-AU')} m`:null],
  ['flight-metric',Number.isFinite(a.closestDistance)?`Distance ${Math.round(a.closestDistance*1000).toLocaleString('en-AU')} m ${a.closestDirection||''}`.trim():null],
  ['flight-demo',demo?'Simulated flight':null]
 ];
 for(const [className,text] of rows){
  if(!text)continue;
  const row=document.createElement('p');
  row.className=className;
  row.textContent=text;
  details.append(row);
 }
 const attribution=$('attribution');
 attribution.textContent=route?.source==='adsbdb'?'adsb.lol · ODbL · adsbdb.com':'adsb.lol · ODbL';
 attribution.hidden=demo;
}

async function loadRoute(a){
 const key=a.flight?.trim();
 if(!key||pendingRoutes.has(key))return;
 const existing=routes.get(key);
 if(existing&&Date.now()-existing.time<(existing.value?600000:20000))return;

 pendingRoutes.add(key);
 let route=null;
 try{
  const query=new URLSearchParams({callsign:key,lat:a.lat,lon:a.lon});
  const response=await fetch(`/api/route?${query}`,{signal:AbortSignal.timeout(9000)});
  if(response.ok)route=(await response.json()).route||null;
 }catch{
  // Retry briefly while the aircraft is still approaching.
 }finally{
  pendingRoutes.delete(key);
 }
 routes.set(key,{time:Date.now(),value:route});
 if(route&&activeFlight&&!activeFlight.demo&&activeFlight.a.hex===a.hex&&activeFlight.a.flight?.trim()===key){
  activeFlight.route=route;
  updateFlightLabel();
 }
}
async function poll(run){if(!config.live||run!==liveGeneration)return;if(document.hidden){liveTimer=setTimeout(()=>poll(run),10000);return;}
 try{const r=await fetch(`/api/aircraft?lat=${config.lat}&lon=${config.lon}`,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error();const data=await r.json();if(!Array.isArray(data.aircraft)||Math.abs(Date.now()-data.observedAt)>25000)throw Error();if(run!==liveGeneration)return;feed=data.aircraft;feedTime=data.observedAt;failures=0;feedStatus(`${feed.filter(a=>Number.isFinite(a.alt_baro)&&a.alt_baro>150).length} airborne nearby`);
 const upcoming=candidates(feed.map(a=>({...a,observedAt:feedTime})),{...config,lead:90}).slice(0,3);upcoming.forEach(a=>loadRoute(a));
 }catch{if(run!==liveGeneration)return;feed=[];feedTime=0;failures++;feedStatus('Feed unavailable. Retrying.');}if(config.live&&run===liveGeneration)liveTimer=setTimeout(()=>poll(run),Math.min(120000,10000*2**Math.min(failures,4)));}
function restartTracking(){liveGeneration++;if(sharedMode&&!isProjector){feedStatus('Live tracking runs on projector screens');return;}clearTimeout(liveTimer);feed=[];feedTime=0;failures=0;if(config.live){feedStatus('Connecting');poll(liveGeneration);}else feedStatus('Tracking off');}
setInterval(()=>{
 if((sharedMode&&!isProjector)||!config.live||document.hidden)return;
 if(Date.now()-feedTime>25000){recordTracking({},'feed-stale-or-unavailable');return;}
 diagnosticReasons.delete('feed');
 const now=Date.now();
 for(const [hex,t]of seen)if(now-t>1800000)seen.delete(hex);
 const eligible=candidates(feed.map(a=>({...a,observedAt:feedTime})),{...config,lead:Math.min(config.lead,config.duration/2)},now,recordTracking);
 for(const a of eligible){
  if(seen.has(a.hex)){recordTracking(a,'already-displayed');continue;}
  if(!canStartLiveFlight(activeFlight,activeAnimation?.currentTime||0,activeAnimation?.effect.getTiming().duration/1000||config.duration)){
   recordTracking(a,'waiting-for-animation-centre',{triggerSeconds:a.triggerSeconds});
   break;
  }
  seen.set(a.hex,now);
  const cached=routes.get(a.flight?.trim());
  const route=cached&&now-cached.time<600000?cached.value:null;
  fly(a,route,false);
  recordTracking(a,'displayed',{triggerSeconds:a.triggerSeconds,predictedPass:new Date(now+a.triggerSeconds*1000).toISOString(),animationTime:activeAnimation.currentTime});
  break;
 }
},1000);
if(!isProjector){
 document.querySelectorAll('[data-setting]').forEach(el=>el.addEventListener('input',()=>{if(el.type==='number'&&!el.checkValidity())return;const key=el.dataset.setting;const old=config;
 if(key==='source'){
  const settings=savedDisplay(el.value);
  config=displayConfig(el.value,settings||{...config,live:el.value==='sample'});
 }else config=cleanConfig({...config,[key]:el.type==='checkbox'?el.checked:['range','number'].includes(el.type)?Number(el.value):el.value});render(key==='columns'||key==='source');persist();if(old.live!==config.live||old.lat!==config.lat||old.lon!==config.lon)restartTracking();if(frozen&&activeFlight){const f=activeFlight;fly(f.a,f.route,f.demo,true);}else if(activeFlight&&['planeSize','flightInfoScale','opacity','blur','thickness'].includes(key)){updateShadow($('flyover').querySelector('.plane-shadow'),activeFlight.a.t);}}));
 $('apply-youtube').onclick=()=>{const url=$('youtube-url').value;if(!youtubeId(url)){notice('Enter a valid YouTube video link.',true);return;}config.youtube=url;config.backgroundType='youtube';render();persist();};
 $('media-upload').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;if(!/^(video|image)\//.test(file.type)){notice('Choose a video or image.',true);return;}if(file.size>250*1024*1024){notice('Choose a file under 250 MB.',true);return;}notice('Saving background');try{const id=sharedMode&&sharedClient?.isController?await uploadSharedFile(file):await saveMedia(file);config.mediaId=id;config.mediaName=file.name;config.backgroundType='upload';render();persist();}catch{notice('Could not store file. Try a smaller video or allow browser storage.',true);}e.target.value='';};
 $('copy-link').onclick=async()=>{try{await navigator.clipboard.writeText(projectorUrl());notice('Projector link copied');}catch{notice('Open projector, then copy its address.',true);}};
 let toastTimer;
 function showToast(message){
  const toast=$('save-toast');
  toast.textContent=message;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{toast.textContent='';},2400);
 }
 $('save-settings').onclick=()=>showToast(persist()?'Saved':'Could not save');
 $('refresh-screens').onclick=()=>{
  if(sharedMode){sharedClient?.command({type:'refresh'});showToast('Refresh sent to connected projectors');return;}
  try{
   localStorage.setItem(REFRESH_KEY,crypto.randomUUID?.()||String(Date.now()));
  }catch{
   if(!channel){
    showToast('Could not request refresh');
    return;
   }
   channel.postMessage({type:'refresh'});
  }
  showToast('Refresh requested');
 };
 function saveModelSize(value){
  const model=selectedModel();
  if(!model)return;
  const aircraftSizes={...config.aircraftSizes};
  if(value===null)delete aircraftSizes[model];
  else aircraftSizes[model]=value;
  config=cleanConfig({...config,aircraftSizes});
  syncSizeControls();
  persist();
  if(activeFlight)updateShadow($('flyover').querySelector('.plane-shadow'),activeFlight.a.t);
 }
 $('plane-size-override').onchange=e=>saveModelSize(e.target.checked?planeSizeFor(config,selectedModel()):null);
 $('silhouette-size').oninput=e=>saveModelSize(Number(e.target.value));
 function changeDemoAircraft(){
  syncSizeControls();
  if(frozen&&activeFlight?.demo)demo(inbound(activeFlight.a,activeFlight.route),true);
 }
 $('demo-aircraft').onchange=changeDemoAircraft;
 $('custom-aircraft').oninput=changeDemoAircraft;
 $('demo-in').onclick=()=>demo(true);$('demo-out').onclick=()=>demo(false);$('freeze').onclick=()=>{if(frozen){stopFlight();if(sharedMode)sharedClient?.command({type:'clear'});else channel?.postMessage({type:'stop'});}else demo(true,true);};
 $('export-diagnostics').onclick=()=>{
  saveDiagnostics();
  const url=URL.createObjectURL(new Blob([JSON.stringify(diagnostics,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='overhead-flight-diagnostics.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 $('export').onclick=()=>{const blob=new Blob([JSON.stringify({...config,metro:metroHandle?.getSettings(),sharedBackupVersion:1},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='overhead-settings.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 $('import').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>200000)throw Error();const raw=JSON.parse(await file.text());if(!raw||!Array.isArray(raw.text))throw Error();receive(raw);if(raw.metro&&typeof raw.metro==='object')metroHandle?.applySettings(raw.metro);persist();}catch{notice('Could not read this settings file.',true);}e.target.value='';};
}
channel?.addEventListener('message',e=>{if(e.data?.type==='stop')stopFlight();});
let menuRevision;
async function refreshSampleMenu(){
 const frame=$('sample-menu').querySelector('iframe');
 if(document.hidden||busy||!frame)return;
 try{
  const response=await fetch('/api/sample-revision',{signal:AbortSignal.timeout(10000)});
  if(!response.ok)return;
  const {revision}=await response.json();
  if(!/^[a-f0-9]{64}$/.test(revision)||!frame.isConnected||busy)return;
  if(menuRevision&&menuRevision!==revision){
   const updatedUrl=new URL(sampleMenuUrl);
   updatedUrl.searchParams.set('overheadRevision',revision);
   frame.src=updatedUrl.href;
  }
  menuRevision=revision;
 }catch{
  // Keep the current menu visible if a revision check fails.
 }
}
render(true);restartTracking();
if(isProjector){
 refreshSampleMenu();
 setInterval(refreshSampleMenu,60000);
}


{
 if(sharedMode&&!isProjector){
  liveControls=document.createElement('fieldset');liveControls.className='live-controls';liveControls.disabled=true;
  const sidebar=document.querySelector('.sidebar');liveControls.append(...sidebar.childNodes);sidebar.append(liveControls);
 }else if(!sharedMode&&!isProjector){
  const banner=document.createElement('div');banner.className='isolated-test-banner';banner.textContent='Isolated test mode — changes and demos here never affect the live display.';document.querySelector('header').after(banner);notice('Isolated test mode — saved locally');
 }
 const setEditable=value=>{
  if(liveControls)liveControls.disabled=!value;
  document.querySelectorAll('.doc-column[role=textbox]').forEach(col=>{col.contentEditable=value?'plaintext-only':'false';col.setAttribute('aria-readonly',String(!value));});
  metroHandle?.setEditable(value);
 };
 import('./metro.js?v=master-6').then(async module=>{
  metroHandle=module.mountMetro({development:metroDevelopment,external:sharedMode,onChange:()=>sharedClient?.queueSave()});
  if(sharedMode){
   const {SharedControl}=await import('./shared-control.js?v=master-6');
   sharedClient=new SharedControl({projector:isProjector,getSnapshot:()=>({settings:config,metro:metroHandle.getSettings()}),
    applySnapshot:(settings,metro)=>{receive(settings,{authoritative:true});metroHandle.applySettings(metro);try{localStorage.setItem(KEY,JSON.stringify(config));localStorage.setItem(config.source==='sample'?SAMPLE_KEY:DOCUMENT_KEY,JSON.stringify(config));}catch{}},
    setEditable,isBusy:()=>busy&&!frozen,prepareSnapshot:async()=>{await prepareSharedMedia();},
    onCommand:command=>{if(command.type==='demo')fly(command.aircraft,command.route,true,command.freeze);if(command.type==='clear'||(command.type==='lease-ended'&&activeFlight?.demo))stopFlight();if(command.type==='refresh')location.reload();}
   });
  }
 }).catch(()=>notice('Shared display could not load. Refresh this page.',true));
}


async function sharedMediaUrl(path){
 const response=await fetch(`/api/shared-media?path=${encodeURIComponent(path)}`,{cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error('Shared background unavailable');return response.json();
}
async function uploadSharedFile(file){
 if(!sharedClient?.isController)throw Error('Take control before uploading shared media');
 const response=await fetch('/api/shared-media',{method:'POST',headers:{'Content-Type':'application/json','x-overhead-client':sharedClient.id,'x-overhead-lease':sharedClient.token},body:JSON.stringify({size:file.size,type:file.type,name:file.name}),signal:AbortSignal.timeout(15000)});
 const upload=await response.json();if(!response.ok)throw Error(upload.error||'Upload unavailable');
 const result=await fetch(upload.url,{method:'PUT',headers:{'Content-Type':file.type},body:file});
 if(!result.ok)throw Error('Shared background upload failed');
 return `cloud:${upload.path}`;
}
async function prepareSharedMedia(){
 if(config.source==='sample'||config.backgroundType!=='upload'||config.mediaId.startsWith('cloud:'))return;
 if(!config.mediaId){const error=Error('Choose a background file before publishing this background mode.');error.status=422;throw error;}
 const file=await getMedia(config.mediaId);
 if(!file){const error=Error('This browser does not have the saved background. Upload it here or select another background before publishing.');error.status=422;throw error;}
 const id=await uploadSharedFile(file);config=cleanConfig({...config,mediaId:id});mediaKey='';renderBackground();
}
