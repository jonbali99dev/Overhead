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

export const defaults={version:3,lat:-33.912661,lon:151.166547,radius:0.9,offsetKm:0,offsetBearing:67.5,wallBearing:67.5,crossingDirection:'flight',altitudeMeters:1524,lead:15,duration:20,opacity:80,blur:10,thickness:50,planeSize:100,planeSizes:{},aircraftSizes:{},clockEnabled:false,clockBackground:false,clockColor:'#ffffff',clockShadow:true,clockTimeZone:'Australia/Sydney',clockCorner:'top-right',clockSize:4,aspect:'3:4',source:'document',columns:1,gap:6,padding:9,fontSize:5,lineHeight:1.5,align:'left',color:'#262722',background:'#f2f0e8',backgroundType:'solid',youtube:'',mediaId:'',mediaName:'',text:['Sample Coffee\n\nCoffee\n\nMarrickville','',''],live:false};
export function cleanConfig(raw={}){
 const s={...defaults};
 for(const [key,min,max] of [['lat',-85,85],['lon',-180,180],['radius',.2,5],['offsetKm',0,5],['offsetBearing',0,360],['wallBearing',0,360],['lead',0,60],['duration',8,45],['opacity',0,100],['blur',0,40],['thickness',0,100],['planeSize',60,150],['columns',1,3],['gap',0,20],['padding',0,25],['fontSize',1,12],['clockSize',1,12],['lineHeight',.8,3]])if(Number.isFinite(Number(raw[key])))s[key]=Math.max(min,Math.min(max,Number(raw[key])));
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
 for(const [key,values]of [['clockCorner',['top-left','top-right','bottom-left','bottom-right']],['crossingDirection',['flight','heading']],['aspect',['3:4','4:3','16:9','fill']],['source',['document','sample']],['align',['left','center','right']],['backgroundType',['solid','youtube','upload']]])if(values.includes(raw[key]))s[key]=raw[key];
 for(const key of ['color','background','clockColor'])if(/^#[a-f0-9]{6}$/i.test(raw[key]||''))s[key]=raw[key];
 s.text=Array.from({length:3},(_,i)=>String(raw.text?.[i]??defaults.text[i]).slice(0,20000));
 s.youtube=typeof raw.youtube==='string'?raw.youtube.slice(0,1000):'';
 s.mediaId=typeof raw.mediaId==='string'?raw.mediaId.slice(0,100):'';s.mediaName=typeof raw.mediaName==='string'?raw.mediaName.slice(0,200):'';s.live=raw.live===true;s.clockEnabled=raw.clockEnabled===true;
 return s;
}
export function encodeConfig(s){const bytes=new TextEncoder().encode(JSON.stringify(s));let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);}
export function decodeConfig(hash){try{return cleanConfig(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(hash.replace(/^#/,'')),x=>x.charCodeAt(0)))));}catch{return null;}}


const slimOutline = 'M980 340 C972 324 936 315 885 312 L603 306 L364 31 Q352 18 334 18 L294 18 L421 307 L191 317 L88 223 L45 223 L103 329 Q108 335 108 340 Q108 345 103 351 L45 457 L88 457 L191 363 L421 373 L294 662 L334 662 Q352 662 364 649 L603 374 L885 368 C936 365 972 356 980 340 Z';
const wideOutline = 'M980 340 C980 287 924 238 832 238 L630 238 L385 37 Q367 20 349 20 L306 20 L411 238 L237 238 L101 151 L50 151 L118 315 Q125 329 125 340 Q125 351 118 365 L50 529 L101 529 L237 442 L411 442 L306 660 L349 660 Q367 660 385 643 L630 442 L832 442 C924 442 980 393 980 340 Z';
const wideCoordinates = wideOutline.match(/\d+/g).map(Number);

// Profiles share the same canvas so the flight label stays centred.
const profiles = {
 regional: {
  tailX: 64, noseX: 936, slimTop: 315, wideTop: 246,
  wing: 'M610 340 L418 111 Q404 96 386 96 L365 96 L447 340 Z',
  tail: 'M286 340 L139 242 Q131 236 118 236 L101 236 L144 340 Z',
  engines: [[444,213,85,31,13]]
 },
 widebody: {
  tailX: 27, noseX: 990, slimTop: 304, wideTop: 233,
  wing: 'M658 340 C555 270 416 139 335 34 Q312 13 294 16 L272 20 C314 96 369 223 415 340 Z',
  tail: 'M283 340 L123 199 Q109 186 89 186 L72 187 L135 340 Z',
  engines: [[474,155,116,50,20]]
 },
 jumbo: {
  tailX: 22, noseX: 995, slimTop: 298, wideTop: 226,
  wing: 'M684 340 L349 30 Q334 17 310 18 L282 20 L409 340 Z',
  tail: 'M288 340 L122 191 Q111 182 95 182 L77 182 L133 340 Z',
  engines: [[493,180,110,45,18],[399,93,103,39,16]]
 },
 fourEngine: {
  tailX: 28, noseX: 980, slimTop: 305, wideTop: 236,
  wing: 'M644 340 L315 42 Q296 26 276 30 L253 33 L391 340 Z',
  tail: 'M270 340 L119 204 Q109 196 95 196 L76 196 L129 340 Z',
  engines: [[476,175,107,41,17],[377,89,99,35,14]]
 },
 turboprop: {
  tailX: 80, noseX: 918, slimTop: 315, wideTop: 249,
  wing: 'M633 340 L551 53 Q547 43 533 43 L509 43 L470 340 Z',
  tail: 'M281 340 L157 224 Q148 217 134 217 L113 217 L141 340 Z',
  engines: [[491,168,117,42,12],[611,122,9,134,3]]
 }
};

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

export function planeShape(thickness, aircraftType) {
 const mix = thickness / 100;
 const blend = (slim, wide) => slim + (wide - slim) * mix;
 const profile = profiles[silhouetteKey(aircraftType)];
 if (profile) {
  const {tailX, noseX, wing, tail, engines} = profile;
  const top = blend(profile.slimTop, profile.wideTop);
  const bottom = 680 - top;
  const noseCurve = noseX - 125;
  const tailCurve = tailX + 165;
  // Tuck the rear fuselage into the stabiliser roots, with no separate fin.
  const tailTip = tailX + 68;
  return {
   outline: `M${noseX} 340 C${noseX} ${top} ${noseCurve} ${top} ${noseCurve} ${top} L${tailCurve} ${top} C${tailX + 80} ${top} ${tailTip} 320 ${tailTip} 340 C${tailTip} 360 ${tailX + 80} ${bottom} ${tailCurve} ${bottom} L${noseCurve} ${bottom} C${noseCurve} ${bottom} ${noseX} ${bottom} ${noseX} 340 Z`,
   wing, tail, engines
  };
 }
 let coordinate = 0;
 return {
  outline: slimOutline.replace(/\d+/g, slim => blend(Number(slim), wideCoordinates[coordinate++])),
  wing: '', tail: '',
  engines: [[blend(440, 468), blend(195, 163), blend(82, 100), blend(30, 38), 13]]
 };
}
