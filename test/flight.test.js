import {test} from 'node:test';import assert from 'node:assert/strict';import {inbound,youtubeId,cleanConfig,encodeConfig,decodeConfig,defaults} from '../public/flight.js';import {normalizeRoute} from '../lib/routes.js';
test('east facing display: route takes priority, with geometric fallback',()=>{const a={lat:-33.912661,lon:151.166547,track:160};assert.equal(inbound(a),true);assert.equal(inbound({...a,track:340}),false);assert.equal(inbound(a,{originCode:'SYD'}),false);assert.equal(inbound({...a,track:340},{destinationCode:'YSSY'}),true);});
test('youtube accepts only supported hosts and valid video IDs',()=>{assert.equal(youtubeId('https://youtu.be/dQw4w9WgXcQ?t=20'),'dQw4w9WgXcQ');assert.equal(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),'dQw4w9WgXcQ');assert.equal(youtubeId('https://evil.example/watch?v=dQw4w9WgXcQ'),null);});
test('portable config preserves unicode and caps unsafe layout values',()=>{const s=cleanConfig({...defaults,text:['커피\n£5','',''],columns:99,opacity:999,background:'red'});assert.equal(s.columns,3);assert.equal(s.opacity,100);assert.equal(s.background,defaults.background);assert.deepEqual(decodeConfig(encodeConfig(s)),s);assert.equal(decodeConfig('broken'),null);});
test('routes require plausible two airport match; never fabricate endpoints',()=>{const r={plausible:true,_airports:[{iata:'MEL',location:'Melbourne'},{icao:'YSSY',location:'Sydney'}]};assert.equal(normalizeRoute(r).origin,'Melbourne');assert.equal(normalizeRoute({...r,plausible:false}),null);assert.equal(normalizeRoute({...r,_airports:[...r._airports,{iata:'BNE'}]}),null);assert.equal(normalizeRoute({}),null);});

test('legacy altitude limits convert from feet and metric settings round-trip',()=>{
 const legacy=cleanConfig({version:2,radius:0.9,altitude:5000});
 assert.equal(legacy.altitudeMeters,1524);
 assert.equal(legacy.radius,0.9);
 assert.equal(legacy.altitude,undefined);
 assert.equal(cleanConfig({altitudeMeters:1200,altitude:5000}).altitudeMeters,1200);
 assert.deepEqual(decodeConfig(encodeConfig(legacy)),legacy);
});
