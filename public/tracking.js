export const metresFromFeet = feet => feet * 0.3048;

export function closestApproach(a, site) {
  if (![a.lat,a.lon,a.track,a.gs].every(Number.isFinite) || a.gs < 50) return null;
  const y=(a.lat-site.lat)*111.195, x=(a.lon-site.lon)*111.195*Math.cos(site.lat*Math.PI/180);
  const heading=a.track*Math.PI/180, speed=a.gs*1.852/3600;
  const vx=Math.sin(heading)*speed, vy=Math.cos(heading)*speed;
  const seconds=-(x*vx+y*vy)/(speed*speed);
  const currentDistance=Math.hypot(x,y);
  const closestDistance=Math.hypot(x+vx*seconds,y+vy*seconds);
  return {seconds,distance:seconds<0?currentDistance:closestDistance,currentDistance,closestDistance};
}
export function candidates(aircraft, settings, now=Date.now()) {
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
  return approach&&approach.seconds>=-8&&approach.seconds<=settings.lead&&approach.distance<=settings.radius?[{...a,...approach}]:[];
 }).sort((a,b)=>a.seconds-b.seconds);
}
