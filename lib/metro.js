const base='https://api.transport.nsw.gov.au/v1/tp/';
export function normaliseDepartures(data,now=Date.now()){
 if(!Array.isArray(data.stopEvents))throw new Error('Invalid departure feed');
 const results=new Map();
 for(const event of data.stopEvents){
  const service=event.transportation;
  if(!/^M1(?:\s|$)/i.test(String(service?.number||'').trim()))continue;
  // TfNSW returns both a short number and a full line label.
  // If supplied, class 2 identifies Metro; reject replacement buses.
  if(service.product?.class!==undefined&&Number(service.product.class)!==2)continue;
  const destination=['Tallawong','Bankstown'].find(name=>new RegExp(`^${name}(?:\\b|$)`,'i').test(service.destination?.name||''));
  if(!destination)continue;
  if(event.isCancelled||event.properties?.isCancelled||event.properties?.tripCancelled)continue;
  const estimated=Date.parse(event.departureTimeEstimated);
  const planned=Date.parse(event.departureTimePlanned);
  const timestamp=Number.isFinite(estimated)?estimated:planned;
  if(!Number.isFinite(timestamp)||timestamp<now)continue;
  const time=new Date(timestamp).toISOString();
  results.set(`${destination}:${time}`,{destination,time,realtime:Number.isFinite(estimated)});
 }
 return [...results.values()].sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
}
export function sydneyTime(now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
 return {itdDate:`${parts.year}${parts.month}${parts.day}`,itdTime:`${parts.hour}${parts.minute}`};
}
export async function transportRequest(endpoint,parameters,key){
 const response=await fetch(`${base}${endpoint}?${new URLSearchParams(parameters)}`,{
  headers:{Authorization:`apikey ${key}`,Accept:'application/json'},signal:AbortSignal.timeout(6000)
 });
 if(!response.ok)throw new Error('Transport feed unavailable');
 return response.json();
}
export function sydenhamStop(data){
 const matches=(data.locations||[]).filter(location=>location.type==='stop'&&/^Sydenham(?: Station)?(?:, Sydenham)?$/i.test(location.name||''));
 if(matches.length!==1||!/^\d+$/.test(String(matches[0].id)))throw new Error('Sydenham station could not be resolved');
 return String(matches[0].id);
}
