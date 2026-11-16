import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normaliseDepartures,sydneyTime,sydenhamStop} from '../lib/metro.js';
import {departureLabel,upcoming,demoDepartures} from '../public/metro-data.js';
import handler from '../api/metro.js';
const now=Date.parse('2026-11-16T00:00:00Z');
function event(destination,minutes,extra={}){
 return {transportation:{number:'M1',destination:{name:destination}},departureTimePlanned:new Date(now+minutes*60000).toISOString(),...extra};
}
test('departures include only future M1 services to the requested termini and prefer estimates',()=>{
 const estimated=new Date(now+180000).toISOString();
 const departure=event('Tallawong',2,{departureTimeEstimated:estimated});
 const result=normaliseDepartures({stopEvents:[departure,departure,event('Bankstown',4),event('Chatswood',4),event('Bankstown',-1),event('Bankstown',1,{isCancelled:true}),event('Tallawong',1,{transportation:{number:'T3',destination:{name:'Tallawong'}}})]},now);
 assert.deepEqual(result,[{destination:'Tallawong',time:estimated,realtime:true},{destination:'Bankstown',time:new Date(now+240000).toISOString(),realtime:false}]);
 assert.throws(()=>normaliseDepartures({}),/Invalid/);
});
test('countdowns roll over and expired departures disappear without another poll',()=>{
 const services=demoDepartures(now);
 assert.equal(departureLabel(services[0].time,now),'2 min');
 assert.equal(departureLabel(services[0].time,now+90000),'Due');
 assert.equal(departureLabel(services[0].time,now+121000),null);
 assert.equal(upcoming(services,'Tallawong',now+121000).length,2);
 assert.equal(upcoming([...services].reverse(),'Bankstown',now)[0].time,new Date(now+180000).toISOString());
});
test('Sydney query time handles daylight saving and midnight',()=>{
 assert.deepEqual(sydneyTime(new Date('2026-11-15T13:05:00Z')),{itdDate:'20261116',itdTime:'0005'});
 assert.deepEqual(sydneyTime(new Date('2026-06-15T00:00:00Z')),{itdDate:'20260615',itdTime:'1000'});
});
test('station lookup rejects ambiguous or unrelated stops',()=>{
 assert.equal(sydenhamStop({locations:[{id:'10101327',name:'Sydenham Station',type:'stop'}]}),'10101327');
 assert.throws(()=>sydenhamStop({locations:[{id:'123',name:'Sydenham Road',type:'stop'}]}));
 assert.throws(()=>sydenhamStop({locations:[{id:'1',name:'Sydenham Station',type:'stop'},{id:'2',name:'Sydenham',type:'stop'}]}));
});
test('API keeps credentials server-side, returns unavailable safely, and uses Sydney departures',async()=>{
 const originalFetch=global.fetch,originalKey=process.env.TFNSW_API_KEY,originalStop=process.env.TFNSW_SYDENHAM_STOP_ID;
 const makeRes=()=>({headers:{},setHeader(k,v){this.headers[k]=v;},status(code){this.code=code;return this;},json(body){this.body=body;return this;}});
 try{
  delete process.env.TFNSW_API_KEY;
  let res=makeRes();await handler({method:'GET'},res);assert.equal(res.body.code,'NOT_CONFIGURED');assert.equal(res.code,503);
  process.env.TFNSW_API_KEY='test-only';process.env.TFNSW_SYDENHAM_STOP_ID='123';
  global.fetch=async(url,options)=>{
   assert.equal(options.headers.Authorization,'apikey test-only');
   const query=new URL(url).searchParams;assert.equal(query.get('name_dm'),'123');assert.equal(query.get('depArrMacro'),'dep');
   return {ok:true,json:async()=>({stopEvents:[event('Tallawong',2,{departureTimePlanned:new Date(Date.now()+120000).toISOString()})]})};
  };
  res=makeRes();await handler({method:'GET'},res);assert.equal(res.code,200);assert.equal(res.body.departures.length,1);assert.ok(!JSON.stringify(res.body).includes('test-only'));
  global.fetch=async()=>{throw Error('private upstream detail');};res=makeRes();await handler({method:'GET'},res);assert.equal(res.code,503);assert.ok(!JSON.stringify(res.body).includes('private'));
  res=makeRes();await handler({method:'POST'},res);assert.equal(res.code,405);
 }finally{
  global.fetch=originalFetch;
  if(originalKey===undefined)delete process.env.TFNSW_API_KEY;else process.env.TFNSW_API_KEY=originalKey;
  if(originalStop===undefined)delete process.env.TFNSW_SYDENHAM_STOP_ID;else process.env.TFNSW_SYDENHAM_STOP_ID=originalStop;
 }
});


test('real TfNSW M1 full line labels retain both Metro directions and exclude other modes',()=>{
 const transportation=destination=>({number:'M1 Metro North West & Bankstown Line',name:'Sydney Metro Network M1 Metro North West & Bankstown Line',product:{id:24,class:2,name:'Sydney Metro Network'},destination:{name:destination}});
 const live=destination=>event(destination,5,{transportation:transportation(destination),departureTimeEstimated:new Date(now+318000).toISOString()});
 const result=normaliseDepartures({stopEvents:[live('Tallawong'),live('Bankstown'),
  event('Tallawong',5,{transportation:{...transportation('Tallawong'),number:'M10 Other line'}}),
  event('Tallawong',5,{transportation:{...transportation('Tallawong'),product:{class:5,name:'Bus'}}})
 ]},now);
 assert.deepEqual(result.map(d=>d.destination),['Tallawong','Bankstown']);
 assert.ok(result.every(d=>d.realtime&&d.time===new Date(now+318000).toISOString()));
});


test('destination urgency follows exact upcoming thresholds and clears for expired times',async()=>{
 const {departureUrgent}=await import('../public/metro-data.js');
 const time=seconds=>new Date(now+seconds*1000).toISOString();
 assert.equal(departureUrgent('Tallawong',time(60),now),true);
 assert.equal(departureUrgent('Tallawong',time(61),now),false);
 assert.equal(departureUrgent('Bankstown',time(180),now),true);
 assert.equal(departureUrgent('Bankstown',time(181),now),false);
 assert.equal(departureUrgent('Tallawong',time(0),now),true);
 assert.equal(departureUrgent('Bankstown',time(-1),now),false);
 assert.equal(departureUrgent('Unknown',time(30),now),false);
 assert.equal(departureUrgent('Tallawong','invalid',now),false);
});
