import {test} from 'node:test';import assert from 'node:assert/strict';import {inbound,youtubeId,cleanConfig,encodeConfig,decodeConfig,defaults,planeShape,planeSizeFor,fliesRight} from '../public/flight.js';import {normalizeRoute} from '../lib/routes.js';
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

test('filled aircraft contours are model specific and thickness preserves geometry',()=>{
 const types=['B738','A320','B789','B744','A388','DH8D','SF34','BCS3'];
 const shapes=types.map(type=>planeShape(50,type));
 assert.equal(new Set(shapes.map(shape=>shape.outline)).size,types.length);
 for(const type of types){
  assert.equal(planeShape(0,type).outline,planeShape(100,type).outline);
  assert.equal(planeShape(100,type).strokeWidth,12);
  assert.ok(!planeShape(50,type).outline.includes('NaN'));
 }
 assert.deepEqual(planeShape(50,'unknown'),shapes[0]);
 assert.equal(planeShape(50,' at76 ').code,'AT75');
 assert.equal(planeShape(50,'E190').code,'E195');
 assert.equal(planeShape(50,'A21N').code,'A21N');
});

test('silhouette sizes override the overall size and survive share links',()=>{
 const config=cleanConfig({planeSize:90,planeSizes:{widebody:125,jumbo:999,regional:null,unknown:120}});
 assert.deepEqual(config.planeSizes,{widebody:125,jumbo:150});
 assert.equal(planeSizeFor(config,'B789'),125);
 assert.equal(planeSizeFor(config,'A359'),125);
 assert.equal(planeSizeFor(config,'B738'),90);
 assert.equal(planeSizeFor(cleanConfig({}),'B738'),100);
 assert.deepEqual(decodeConfig(encodeConfig(config)),config);
});

test('model sizes are independent even when aircraft share a silhouette',()=>{
 const config=cleanConfig({planeSize:90,planeSizes:{widebody:110},aircraftSizes:{b789:125,A359:75,B788:900,'invalid type':75}});
 const shared=decodeConfig(encodeConfig(config));
 assert.deepEqual(shared.aircraftSizes,{B789:125,A359:75,B788:150});
 assert.equal(planeSizeFor(shared,'B789'),125);
 assert.equal(planeSizeFor(shared,'A359'),75);
 assert.equal(planeSizeFor(shared,'B77W'),110);
 assert.equal(planeSizeFor(shared,'B738'),90);
});

test('heading mode projects the track across the wall bearing',()=>{
 const arrival={destinationCode:'SYD'};
 const config=cleanConfig({crossingDirection:'heading'});
 assert.equal(config.wallBearing,67.5);
 assert.equal(fliesRight({track:160},arrival,config),true);
 assert.equal(fliesRight({track:340},arrival,config),false);
 assert.equal(fliesRight({track:67.5},arrival,config),true);
 assert.equal(fliesRight({track:340},arrival,defaults),true);
});

test('clock settings survive projector links and reject unsupported values',()=>{
 const config=cleanConfig({clockEnabled:true,clockCorner:'bottom-left',clockSize:5.5,clockBackground:true,clockTimeZone:'Asia/Singapore'});
 const restored=decodeConfig(encodeConfig(config));
 assert.equal(restored.clockEnabled,true);
 assert.equal(restored.clockCorner,'bottom-left');
 assert.equal(restored.clockSize,5.5);
 assert.equal(restored.clockBackground,true);
 assert.equal(restored.clockTimeZone,'Asia/Singapore');
 assert.equal(cleanConfig({clockTimeZone:'invalid'}).clockTimeZone,'Australia/Sydney');
 assert.equal(cleanConfig({}).clockBackground,false);
 assert.equal(cleanConfig({clockCorner:'centre'}).clockCorner,'top-right');
 assert.equal(cleanConfig({clockSize:100}).clockSize,12);
});

test('flight info size is relative to model size and survives saved links',async()=>{
 const {flightLabelLayout}=await import('../public/flight.js');
 const config=cleanConfig({planeSize:100,flightInfoScale:80,aircraftSizes:{B738:150}});
 const right=flightLabelLayout(config,'B738');
 const left=flightLabelLayout(config,'B738',false);
 assert.equal(right.scale,1.2);
 assert.equal(right.left+left.left,100);
 assert.ok(right.left>50);
 assert.equal(decodeConfig(encodeConfig(config)).flightInfoScale,80);
 assert.equal(cleanConfig({flightInfoScale:999}).flightInfoScale,160);
 assert.equal(cleanConfig({}).flightInfoScale,100);
 const changed=flightLabelLayout({...config,flightInfoScale:40},'B738');
 assert.equal(changed.left,right.left);
 assert.equal(changed.scale,0.6);
});



test('display font defaults follow the source, validate choices and survive links',async()=>{
 const {displayFontFor}=await import('../public/flight.js');
 assert.ok(displayFontFor(cleanConfig({source:'sample'})).includes('Diatype Variable'));
 assert.ok(displayFontFor(cleanConfig({source:'document'})).includes('Nunito Sans'));
 const settings=cleanConfig({source:'sample',fontFamily:'georgia'});
 assert.equal(displayFontFor(settings),'Georgia,serif');
 assert.equal(decodeConfig(encodeConfig(settings)).fontFamily,'georgia');
 assert.equal(cleanConfig({fontFamily:'invalid'}).fontFamily,'auto');
});
