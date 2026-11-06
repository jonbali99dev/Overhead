export default async function handler(req,res){
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'GET only'});}
 const lat=Number(req.query.lat),lon=Number(req.query.lon);
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>85||Math.abs(lon)>180) return res.status(400).json({error:'Valid coordinates required'});
 try{
  const upstream=await fetch(`https://api.adsb.lol/v2/point/${lat.toFixed(3)}/${lon.toFixed(3)}/12`,{signal:AbortSignal.timeout(10000)});
  if(!upstream.ok) throw new Error(`Feed status ${upstream.status}`);
  const data=await upstream.json();
  if(!Array.isArray(data.ac)) throw new Error('Invalid feed');
  const rawTime=Number(data.now);
  const observedAt=rawTime>1e12?rawTime:rawTime*1000;
  if(!Number.isFinite(observedAt)||Math.abs(Date.now()-observedAt)>60000) throw new Error('Feed timestamp is stale');
  res.setHeader('Cache-Control','public, s-maxage=5, max-age=0');
  return res.status(200).json({observedAt,aircraft:data.ac.map(a=>Object.fromEntries(['hex','flight','r','t','lat','lon','track','gs','alt_baro','seen_pos'].map(k=>[k,a[k]])))});
 }catch(error){console.error('Aircraft feed unavailable:',error.message);res.setHeader('Cache-Control','no-store');return res.status(503).json({error:'Flight feed temporarily unavailable'});}
}
