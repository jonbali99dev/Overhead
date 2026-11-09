export const metresFromFeet = feet => feet * 0.3048;

export function closestApproach(a, site) {
  if (![a.lat,a.lon,a.track,a.gs].every(Number.isFinite) || a.gs < 50) return null;
  const y=(a.lat-site.lat)*111.195, x=(a.lon-site.lon)*111.195*Math.cos(site.lat*Math.PI/180);
  const heading=a.track*Math.PI/180, speed=a.gs*1.852/3600;
  const vx=Math.sin(heading)*speed, vy=Math.cos(heading)*speed;
  const seconds=-(x*vx+y*vy)/(speed*speed);
  const currentDistance=Math.hypot(x,y);
  const closestEast=x+vx*seconds, closestNorth=y+vy*seconds;
  const closestDistance=Math.hypot(closestEast,closestNorth);
  const closestDirection=closestDistance<0.005?'overhead':
    Math.abs(closestEast)>Math.abs(closestNorth)?(closestEast>0?'east':'west'):(closestNorth>0?'north':'south');
  return {seconds,distance:seconds<0?currentDistance:closestDistance,currentDistance,closestDistance,closestDirection};
}
export function candidates(aircraft, settings, now=Date.now()) {
 const offset=settings.offsetKm||0;
 const bearing=(settings.offsetBearing||0)*Math.PI/180;
 const triggerSite=offset?{
  lat:settings.lat+Math.cos(bearing)*offset/111.195,
  lon:settings.lon+Math.sin(bearing)*offset/(111.195*Math.cos(settings.lat*Math.PI/180))
 }:settings;
 return aircraft.flatMap(a=>{
  const age=(Number(a.seen_pos)||0)+Math.max(0,(now-(a.observedAt||now))/1000);
  if(!Number.isFinite(a.alt_baro)||a.alt_baro<150||metresFromFeet(a.alt_baro)>settings.altitudeMeters||age>20) return [];
  const position={...a};
  if(Number.isFinite(a.track)&&Number.isFinite(a.gs)){
    const km=a.gs*1.852/3600*age, rad=a.track*Math.PI/180;
    position.lat+=Math.cos(rad)*km/111.195;
    position.lon+=Math.sin(rad)*km/(111.195*Math.cos(settings.lat*Math.PI/180));
  }
  const approach=closestApproach(position,settings);
  if(!approach)return [];
  const trigger=offset?closestApproach(position,triggerSite):approach;
  return trigger.seconds>=-8&&trigger.seconds<=settings.lead&&trigger.distance<=settings.radius
   ?[{...a,...approach,triggerSeconds:trigger.seconds}]:[];
 }).sort((a,b)=>a.triggerSeconds-b.triggerSeconds);
}
