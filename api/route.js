import {normalizeRoute, normalizeStandingRoute} from '../lib/routes.js';

export default async function handler(req, res) {
 if (req.method !== 'GET') {
  res.setHeader('Allow', 'GET');
  return res.status(405).json({error: 'GET only'});
 }
 const callsign = String(req.query.callsign || '').trim().toUpperCase();
 const lat = Number(req.query.lat);
 const lon = Number(req.query.lon);
 if (!/^[A-Z0-9]{3,10}$/.test(callsign) || !Number.isFinite(lat) || !Number.isFinite(lon) ||
     Math.abs(lat) > 85 || Math.abs(lon) > 180) {
  return res.status(400).json({error: 'Valid callsign and coordinates required'});
 }

 let route = null;
 try {
  const response = await fetch(
   `https://api.adsb.lol/api/0/route/${callsign}/${lat.toFixed(3)}/${lon.toFixed(3)}`,
   {signal: AbortSignal.timeout(3500)}
  );
  if (response.ok) route = normalizeRoute(await response.json());
 } catch {
  // Try the standing route database when the live route lookup fails.
 }

 if (!route) {
  try {
   const response = await fetch(`https://api.adsbdb.com/v0/callsign/${callsign}`, {
    signal: AbortSignal.timeout(5000)
   });
   if (response.ok) route = normalizeStandingRoute(await response.json(), callsign, {lat, lon});
  } catch {
   // The flyover can still display the aircraft's callsign and details.
  }
 }
 res.setHeader('Cache-Control', `public, s-maxage=${route ? 300 : 20}, max-age=0`);
 return res.status(200).json({route});
}
