export const destinations=['Tallawong','Bankstown'];
export function departureLabel(time,now=Date.now()){
 const seconds=(Date.parse(time)-now)/1000;
 if(!Number.isFinite(seconds)||seconds<0)return null;
 return seconds<60?'Due':`${Math.ceil(seconds/60)} min`;
}
export function upcoming(departures,destination,now=Date.now(),count=3){
 const limit=Number.isFinite(count)?Math.max(1,Math.min(5,Math.floor(count))):3;
 return departures.filter(d=>d.destination===destination&&departureLabel(d.time,now)!==null)
  .sort((a,b)=>Date.parse(a.time)-Date.parse(b.time)).slice(0,limit);
}
export function demoDepartures(now=Date.now(),count=3){
 return destinations.flatMap((destination,index)=>Array.from({length:count},(_,i)=>2+i*4).map(minutes=>({
  destination,time:new Date(now+(minutes+index)*60000).toISOString(),realtime:false
 })));
}

export function departureUrgent(destination,time,now=Date.now()){
 const limit={Tallawong:60,Bankstown:180}[destination];
 const seconds=(Date.parse(time)-now)/1000;
 return Number.isFinite(seconds)&&seconds>=0&&seconds<=limit;
}
