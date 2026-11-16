import {aircraftShapes,aircraftLabelAnchors} from './aircraft-shapes.js?v=route-heading-centre';
import {metresFromFeet} from './tracking.js';

const AIRPORT={lat:-33.9461,lon:151.1772};
export function inbound(a,route){
 if(route?.destinationCode==='SYD'||route?.destinationCode==='YSSY')return true;
 if(route?.originCode==='SYD'||route?.originCode==='YSSY')return false;
 const rad=a.track*Math.PI/180;
 const east=(AIRPORT.lon-a.lon)*Math.cos(a.lat*Math.PI/180),north=AIRPORT.lat-a.lat;
 return Math.sin(rad)*east+Math.cos(rad)*north>=0;
}
export function fliesRight(aircraft, route, config) {
 if(config.crossingDirection==='heading'&&Number.isFinite(aircraft.track)){
  const across=Math.sin((aircraft.track-config.wallBearing)*Math.PI/180);
  if(Math.abs(across)>0.05)return across>0;
 }
 return inbound(aircraft,route);
}
export function youtubeId(input){
 try{const u=new URL(input);if(!['www.youtube.com','youtube.com','m.youtube.com','youtu.be','www.youtube-nocookie.com'].includes(u.hostname))return null;
 const id=u.hostname==='youtu.be'?u.pathname.slice(1).split('/')[0]:u.searchParams.get('v')||u.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];
 return /^[\w-]{11}$/.test(id||'')?id:null;
 }catch{return null;}
}
export const clockTimeZones=['UTC',...Intl.supportedValuesOf('timeZone')];

export const displayFonts={
 auto:null,
 diatype:'"Diatype Variable",Arial,sans-serif',
 nunito:'"Nunito Sans",Arial,sans-serif',
 arial:'Arial,Helvetica,sans-serif',
 georgia:'Georgia,serif',
 mono:'"Courier New",monospace'
};
export function displayFontFor(config){
 const key=config.fontFamily==='auto'?(config.source==='sample'?'diatype':'nunito'):config.fontFamily;
 return displayFonts[key]||displayFonts.nunito;
}

export const defaults={version:3,lat:-33.912661,lon:151.166547,radius:0.9,offsetKm:0,offsetBearing:67.5,wallBearing:67.5,crossingDirection:'flight',altitudeMeters:1524,lead:15,duration:20,opacity:80,blur:10,thickness:50,planeSize:100,flightInfoScale:100,planeSizes:{},aircraftSizes:{},clockEnabled:false,clockBackground:false,clockColor:'#ffffff',clockShadow:true,clockTimeZone:'Australia/Sydney',clockCorner:'top-right',clockSize:4,aspect:'3:4',source:'document',columns:1,gap:6,padding:9,fontSize:5,fontFamily:'auto',lineHeight:1.5,align:'left',color:'#262722',background:'#f2f0e8',backgroundType:'solid',youtube:'',mediaId:'',mediaName:'',text:['Sample Coffee\n\nCoffee\n\nMarrickville','',''],live:false};
export function cleanConfig(raw={}){
 const s={...defaults};
 for(const [key,min,max] of [['lat',-85,85],['lon',-180,180],['radius',.2,5],['offsetKm',0,5],['offsetBearing',0,360],['wallBearing',0,360],['lead',0,60],['duration',8,45],['opacity',0,100],['blur',0,40],['thickness',0,100],['planeSize',60,150],['flightInfoScale',40,160],['columns',1,3],['gap',0,20],['padding',0,25],['fontSize',1,12],['clockSize',1,12],['lineHeight',.8,3]])if(Number.isFinite(Number(raw[key])))s[key]=Math.max(min,Math.min(max,Number(raw[key])));
 const altitudeMeters = raw.altitudeMeters ?? (
  Number.isFinite(Number(raw.altitude)) ? metresFromFeet(Number(raw.altitude)) : defaults.altitudeMeters
 );
 if (Number.isFinite(Number(altitudeMeters))) {
  s.altitudeMeters = Math.max(152.4, Math.min(4572, Number(altitudeMeters)));
 }
 s.planeSizes={};
 for(const key of ['narrowbody',...Object.keys(profiles)]){
  const size=raw.planeSizes?.[key];
  if(typeof size==='number'&&Number.isFinite(size)){
   s.planeSizes[key]=Math.max(60,Math.min(150,size));
  }
 }
 s.aircraftSizes={};
 for(const [type,size] of Object.entries(raw.aircraftSizes ?? {})){
  const code=aircraftModelCode(type);
  if(code&&typeof size==='number'&&Number.isFinite(size)){
   s.aircraftSizes[code]=Math.max(60,Math.min(150,size));
  }
 }
 s.clockBackground=raw.clockBackground===true;
 s.clockShadow=raw.clockShadow!==false;
 if(clockTimeZones.includes(raw.clockTimeZone))s.clockTimeZone=raw.clockTimeZone;
 s.columns=Math.round(s.columns);
 for(const [key,values]of [['fontFamily',Object.keys(displayFonts)],['clockCorner',['top-left','top-right','bottom-left','bottom-right']],['crossingDirection',['flight','heading']],['aspect',['3:4','4:3','16:9','fill']],['source',['document','sample']],['align',['left','center','right']],['backgroundType',['solid','youtube','upload']]])if(values.includes(raw[key]))s[key]=raw[key];
 for(const key of ['color','background','clockColor'])if(/^#[a-f0-9]{6}$/i.test(raw[key]||''))s[key]=raw[key];
 s.text=Array.from({length:3},(_,i)=>String(raw.text?.[i]??defaults.text[i]).slice(0,20000));
 s.youtube=typeof raw.youtube==='string'?raw.youtube.slice(0,1000):'';
 s.mediaId=typeof raw.mediaId==='string'?raw.mediaId.slice(0,100):'';s.mediaName=typeof raw.mediaName==='string'?raw.mediaName.slice(0,200):'';s.live=raw.live===true;s.clockEnabled=raw.clockEnabled===true;
 return s;
}
export function encodeConfig(s){const bytes=new TextEncoder().encode(JSON.stringify(s));let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);}
export function decodeConfig(hash){try{return cleanConfig(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(hash.replace(/^#/,'')),x=>x.charCodeAt(0)))));}catch{return null;}}


// Legacy family size settings remain compatible with saved projector links.
const profiles = {regional: {}, widebody: {}, jumbo: {}, fourEngine: {}, turboprop: {}};

export function silhouetteKey(type) {
 const code = typeof type === 'string' ? type.trim().toUpperCase() : '';
 if (code === 'A388') return 'jumbo';
 if (/^(B74|A34)/.test(code)) return 'fourEngine';
 if (/^(A30|A310|A33|A35|B76|B77|B78|MD11|DC10)/.test(code)) return 'widebody';
 if (/^(AT[47]|DH8|SF34|E120|JS[34]|F50|D228|D328)/.test(code)) return 'turboprop';
 if (/^(E1[3479]|E2[79]|CRJ|F70|F100|BCS)/.test(code)) return 'regional';
 return 'narrowbody';
}

export function aircraftModelCode(type) {
 const code=typeof type==='string'?type.trim().toUpperCase():'';
 return /^[A-Z0-9]{2,4}$/.test(code)?code:'';
}

export function planeSizeFor(config, aircraftType) {
 return config.aircraftSizes?.[aircraftModelCode(aircraftType)] ??
  config.planeSizes?.[silhouetteKey(aircraftType)] ?? config.planeSize;
}

// Missing variants use a related airframe, never an invented exact contour.
export const aircraftShapeAliases = {
 E175:'E170', E75L:'E170', E75S:'E170', E190:'E195', E290:'E195', E295:'E195',
 AT43:'AT45', AT44:'AT45', AT46:'AT45', AT72:'AT75', AT73:'AT75', AT76:'AT75',
 DH8A:'DH8C', DH8B:'DH8C', B736:'B737', B37M:'B38M', B3XM:'B39M',
 A319:'A318', A330:'A333', A350:'A359', B777:'B772', B787:'B789',
 F70:'E170', F100:'E195', E135:'CRJ2', E145:'CRJ2', E140:'CRJ2', E120:'SF34'
};
export function aircraftShapeCode(type) {
 const code=aircraftModelCode(type);
 return Object.hasOwn(aircraftShapes,code)?code:aircraftShapeAliases[code]||'B738';
}
export function planeShape(thickness, aircraftType) {
 const code=aircraftShapeCode(aircraftType);
 return {
  code, outline:aircraftShapes[code],
  // Small contour expansion keeps the existing control without distorting
  // wingspan, engines, or the proportions of the fuselage.
  strokeWidth:Math.max(0,Math.min(100,Number(thickness)||0))*0.12
 };
}

export function flightLabelLayout(config,aircraftType,right=true) {
 const planeScale=planeSizeFor(config,aircraftType)/100;
 const anchor=aircraftLabelAnchors[aircraftShapeCode(aircraftType)];
 return {
  left:50+(anchor-500)/10*planeScale*(right?1:-1),
  scale:planeScale*(config.flightInfoScale??100)/100
 };
}

