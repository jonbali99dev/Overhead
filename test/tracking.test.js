import {test} from 'node:test';import assert from 'node:assert/strict';import {closestApproach,candidates} from '../lib/tracking.js';
const s={lat:0,lon:0,radius:1.5,altitudeMeters:1524,lead:15};const a={hex:'test',lat:0,lon:-.005,gs:180,track:90,alt_baro:2000,seen_pos:0};
test('approaching aircraft has positive closest approach time',()=>{const p=closestApproach(a,s);assert.ok(p.seconds>0&&p.seconds<15);assert.ok(p.distance<.001);assert.equal(candidates([a],s).length,1);});
test('ground, high, stale and departing aircraft do not trigger',()=>{for(const override of [{alt_baro:'ground'},{alt_baro:15000},{seen_pos:40},{track:270,lon:-.05},{observedAt:Date.now()-60000},{gs:null}])assert.equal(candidates([{...a,...override}],s).length,0);});
test('distant parallel pass does not trigger',()=>assert.equal(candidates([{...a,lat:.04}],s).length,0));
test('old observation advances aircraft to present position',()=>assert.equal(candidates([{...a,lon:-.02,observedAt:Date.now()-15000}],s).length,1));

test('metric altitude limit matches the corresponding feed reading',()=>{
 assert.equal(candidates([{...a,alt_baro:5000}],s).length,1);
 assert.equal(candidates([{...a,alt_baro:5001}],s).length,0);
});

test('trigger offset shifts eligibility while distance and direction stay relative to the venue',()=>{
 const site={...s,radius:.9};
 const flight={...a,lat:.01};
 assert.equal(candidates([flight],site).length,0);
 const [match]=candidates([flight],{...site,offsetKm:.5,offsetBearing:0});
 assert.ok(match.closestDistance>1);
 assert.equal(match.closestDirection,'north');
 assert.equal(candidates([flight],{...site,offsetKm:.5,offsetBearing:180}).length,0);
 assert.equal(closestApproach({...a,lat:-.005},site).closestDirection,'south');
 assert.equal(closestApproach({...a,lat:-.005,lon:.005,track:0},site).closestDirection,'east');
 assert.equal(closestApproach({...a,lat:-.005,lon:-.005,track:0},site).closestDirection,'west');
 assert.equal(closestApproach(a,site).closestDirection,'overhead');
});
