import {metresFromFeet} from './tracking.js';
import {aircraftModelCode} from './model-code.js';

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
 for(const key of ['narrowbody','regional','widebody','jumbo','fourEngine','turboprop']){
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
