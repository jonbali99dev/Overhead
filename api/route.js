import {normalizeRoute} from '../lib/routes.js';
export default async function handler(req,res){
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'GET only'});}
 const callsign=String(req.query.callsign||'').trim().toUpperCase(),lat=Number(req.query.lat),lon=Number(req.query.lon);
 if(!/^[A-Z0-9]{3,10}$/.test(callsign)||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>85||Math.abs(lon)>180)return res.status(400).json({error:'Valid callsign and coordinates required'});
 try{
 const upstream=await fetch(`https://api.adsb.lol/api/0/route/${callsign}/${lat.toFixed(3)}/${lon.toFixed(3)}`,{signal:AbortSignal.timeout(4500)});
 if(!upstream.ok)throw Error(`Route status ${upstream.status}`);
 const route=normalizeRoute(await upstream.json());res.setHeader('Cache-Control','public, s-maxage=300, max-age=0');return res.status(200).json({route});
 }catch(error){console.error('Route lookup unavailable:',error.message);res.setHeader('Cache-Control','public, s-maxage=30, max-age=0');return res.status(200).json({route:null});}
}
