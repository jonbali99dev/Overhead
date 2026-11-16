import {normaliseDepartures,sydneyTime,sydenhamStop,transportRequest} from '../lib/metro.js';
let stationCache;
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'GET only'});}
 const key=process.env.TFNSW_API_KEY;
 if(!key)return res.status(503).json({error:'Metro live times are not configured',code:'NOT_CONFIGURED'});
 try{
  let stop=process.env.TFNSW_SYDENHAM_STOP_ID;
  if(stop&&!/^\d+$/.test(stop))throw new Error('Invalid stop configuration');
  if(!stop){
   if(!stationCache||Date.now()-stationCache.time>86400000){
    const data=await transportRequest('stop_finder',{outputFormat:'rapidJSON',type_sf:'stop',name_sf:'Sydenham Station',coordOutputFormat:'EPSG:4326',TfNSWSF:'true'},key);
    stationCache={id:sydenhamStop(data),time:Date.now()};
   }
   stop=stationCache.id;
  }
  const data=await transportRequest('departure_mon',{outputFormat:'rapidJSON',coordOutputFormat:'EPSG:4326',mode:'direct',type_dm:'stop',name_dm:stop,depArrMacro:'dep',...sydneyTime(),TfNSWDM:'true',useRealtime:'1',limit:'100'},key);
  const observedAt=Date.now();
  const departures=normaliseDepartures(data,observedAt);
  res.setHeader('Cache-Control','public, s-maxage=15, max-age=0');
  return res.status(200).json({station:'Sydenham',observedAt,departures,source:'Transport for NSW',
   ...(req.query?.diagnostics==='1'?{diagnostics:{stopId:stop,receivedCount:data.stopEvents.length,
    services:data.stopEvents.slice(0,12).map(event=>({number:event.transportation?.number,name:event.transportation?.name,product:event.transportation?.product,destination:event.transportation?.destination?.name,planned:event.departureTimePlanned,estimated:event.departureTimeEstimated,cancelled:event.isCancelled,properties:{isCancelled:event.properties?.isCancelled,tripCancelled:event.properties?.tripCancelled},location:event.location?.name})),
    locations:data.locations?.slice(0,5).map(location=>({id:location.id,name:location.name}))
   }}:{})});
 }catch{
  return res.status(503).json({error:'Metro departure times temporarily unavailable',code:'UNAVAILABLE'});
 }
}
