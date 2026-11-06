export function normalizeRoute(raw){
 const data=Array.isArray(raw)?raw[0]:raw;
 if(data?.airport_codes&&data.airport_codes.split('-').length!==2)return null;
 if(!data||data.plausible!==true||!Array.isArray(data._airports)||data._airports.length!==2)return null;
 const airport=a=>{const code=String(a.iata||a.icao||'').trim();const name=String(a.location||a.city||a.name||code).trim();return code&&name?{code,name}:null;};
 const origin=airport(data._airports[0]),destination=airport(data._airports[1]);
 return origin&&destination?{origin:origin.name,destination:destination.name,originCode:origin.code,destinationCode:destination.code,estimated:true}:null;
}
