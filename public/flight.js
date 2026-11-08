import {metresFromFeet} from './tracking.js';

const AIRPORT={lat:-33.9461,lon:151.1772};
export function inbound(a,route){
 if(route?.destinationCode==='SYD'||route?.destinationCode==='YSSY')return true;
 if(route?.originCode==='SYD'||route?.originCode==='YSSY')return false;
 const rad=a.track*Math.PI/180;
 const east=(AIRPORT.lon-a.lon)*Math.cos(a.lat*Math.PI/180),north=AIRPORT.lat-a.lat;
 return Math.sin(rad)*east+Math.cos(rad)*north>=0;
}
export function youtubeId(input){
 try{const u=new URL(input);if(!['www.youtube.com','youtube.com','m.youtube.com','youtu.be','www.youtube-nocookie.com'].includes(u.hostname))return null;
 const id=u.hostname==='youtu.be'?u.pathname.slice(1).split('/')[0]:u.searchParams.get('v')||u.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];
 return /^[\w-]{11}$/.test(id||'')?id:null;
 }catch{return null;}
}
export const defaults={version:3,lat:-33.912661,lon:151.166547,radius:0.9,altitudeMeters:1524,lead:15,duration:20,opacity:80,blur:10,aspect:'3:4',source:'document',columns:1,gap:6,padding:9,fontSize:5,lineHeight:1.5,align:'left',color:'#262722',background:'#f2f0e8',backgroundType:'solid',youtube:'',mediaId:'',mediaName:'',text:['Sample Coffee\n\nCoffee\n\nMarrickville','',''],live:false};
export function cleanConfig(raw={}){
 const s={...defaults};
 for(const [key,min,max] of [['lat',-85,85],['lon',-180,180],['radius',.2,5],['lead',0,60],['duration',8,45],['opacity',0,100],['blur',0,40],['columns',1,3],['gap',0,20],['padding',0,25],['fontSize',1,12],['lineHeight',.8,3]])if(Number.isFinite(Number(raw[key])))s[key]=Math.max(min,Math.min(max,Number(raw[key])));
 const altitudeMeters = raw.altitudeMeters ?? (
  Number.isFinite(Number(raw.altitude)) ? metresFromFeet(Number(raw.altitude)) : defaults.altitudeMeters
 );
 if (Number.isFinite(Number(altitudeMeters))) {
  s.altitudeMeters = Math.max(152.4, Math.min(4572, Number(altitudeMeters)));
 }
 s.columns=Math.round(s.columns);
 for(const [key,values]of [['aspect',['3:4','4:3','16:9','fill']],['source',['document','sample']],['align',['left','center','right']],['backgroundType',['solid','youtube','upload']]])if(values.includes(raw[key]))s[key]=raw[key];
 for(const key of ['color','background'])if(/^#[a-f0-9]{6}$/i.test(raw[key]||''))s[key]=raw[key];
 s.text=Array.from({length:3},(_,i)=>String(raw.text?.[i]??defaults.text[i]).slice(0,20000));
 s.youtube=typeof raw.youtube==='string'?raw.youtube.slice(0,1000):'';
 s.mediaId=typeof raw.mediaId==='string'?raw.mediaId.slice(0,100):'';s.mediaName=typeof raw.mediaName==='string'?raw.mediaName.slice(0,200):'';s.live=raw.live===true;
 return s;
}
export function encodeConfig(s){const bytes=new TextEncoder().encode(JSON.stringify(s));let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);}
export function decodeConfig(hash){try{return cleanConfig(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(hash.replace(/^#/,'')),x=>x.charCodeAt(0)))));}catch{return null;}}
