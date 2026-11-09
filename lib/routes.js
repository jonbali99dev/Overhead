export function normalizeRoute(raw){
 const data=Array.isArray(raw)?raw[0]:raw;
 if(data?.airport_codes&&data.airport_codes.split('-').length!==2)return null;
 if(!data||data.plausible!==true||!Array.isArray(data._airports)||data._airports.length!==2)return null;
 const airport=a=>{const code=String(a.iata||a.icao||'').trim();const name=String(a.location||a.city||a.name||code).trim();return code&&name?{code,name}:null;};
 const origin=airport(data._airports[0]),destination=airport(data._airports[1]);
 return origin&&destination?{origin:origin.name,destination:destination.name,originCode:origin.code,destinationCode:destination.code,estimated:true}:null;
}

export function normalizeStandingRoute(raw, callsign, position) {
 const route = raw?.response?.flightroute;
 if (!route || route.callsign_icao !== callsign) return null;

 const origin = standingAirport(route.origin);
 const destination = standingAirport(route.destination);
 if (!origin || !destination || origin.code === destination.code) return null;

 // A standing route may be stale. Require the aircraft to be near one end.
 const nearby = [route.origin, route.destination].some(airport => {
  if (!Number.isFinite(airport.latitude) || !Number.isFinite(airport.longitude)) return false;
  const north = (airport.latitude - position.lat) * 111.195;
  const east = (airport.longitude - position.lon) * 111.195 * Math.cos(position.lat * Math.PI / 180);
  return Math.hypot(north, east) <= 35;
 });
 if (!nearby) return null;

 return {
  origin: origin.name,
  destination: destination.name,
  originCode: origin.code,
  destinationCode: destination.code,
  airline: typeof route.airline?.name === 'string' ? route.airline.name : undefined,
  ...(/^[A-Z0-9]{2}$/.test(route.airline?.iata || '') && {airlineCode: route.airline.iata}),
  estimated: true,
  source: 'adsbdb'
 };
}

function standingAirport(airport) {
 if (!airport) return null;
 const code = String(airport.iata_code || airport.icao_code || '').trim();
 const name = String(airport.municipality || airport.name || code).trim();
 return code && name ? {code, name} : null;
}
