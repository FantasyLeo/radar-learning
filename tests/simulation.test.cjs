const {test}=require('node:test'),assert=require('node:assert/strict'),S=require('../dist/simulation.js');
test('correlation recovers an isolated target without reading truth',()=>{
  for(const range of [60,150,300,450]){const rx=S.pulseEcho([{range}]),tx=S.transmit(),powers=S.power(S.correlate(rx,tx));assert.ok(Math.abs(S.peak(powers)*3.75-range)<=3.75);}
});
test('echo power follows R^-4 scaling',()=>{
  const energy=z=>S.power(z).reduce((a,b)=>a+b,0);
  const near=S.pulseEcho([{range:150,amplitude:1}]),far=S.pulseEcho([{range:300,amplitude:.25}]);
  assert.ok(Math.abs(energy(near)/energy(far)-16)<1);
});
test('DFT recovers positive, negative and aliased frequencies',()=>{
  for(const f of [500,-500,2500]){const r=S.spectrum(S.tone(f,4000,64),4000,true);assert.equal(r.frequencies[S.peak(r.values)],f===2500?-1500:f);}
});
test('CA-CFAR excludes guard cells and does not test unsupported edges',()=>{
  const values=Array(64).fill(1);values[32]=100;values[33]=1000;
  const r=S.cfar(values,8,2,.01);assert.ok(r.detections.includes(32));assert.equal(r.threshold[0],null);assert.ok(Math.abs(r.threshold[32]-r.alpha)<1e-10);
});
test('CFAR statistics are reproducible and approximate target Pfa in white noise',()=>{
  const r=S.cfarExperiment({seed:123,pfa:.01,snr:25});assert.ok(r.actualPfa>.004&&r.actualPfa<.02);assert.ok(r.pd>.95);assert.deepEqual(r,S.cfarExperiment({seed:123,pfa:.01,snr:25}));
});
test('array scan estimates target angle; steering away attenuates output',()=>{
  const z=S.arraySamples(20,8,.5);assert.equal(S.scan(z,.5).angle,20);assert.ok(Math.abs(S.beam(z,20,.5).power-1)<1e-10);assert.ok(S.beam(z,-30,.5).power<.1);
});
test('FMCW dechirp spectrum gives range and reports ADC aliasing',()=>{
  const r=S.fmcw();assert.ok(Math.abs(r.expectedFrequency-2e6)<1e-6);assert.ok(Math.abs(r.estimatedRange-100)<=r.grid/2);assert.equal(r.aliased,false);
  assert.equal(S.fmcw({range:200,bandwidth:250e6,duration:30e-6}).aliased,true);
});
test('full processing recovers range, Doppler and angle from generated IQ cube',()=>{
  for(const truth of [{range:150,velocity:6,angle:20},{range:300,velocity:-9,angle:-30}]){
    const {cube,cfg}=S.generateCube({...truth,snr:5,seed:42});const r=S.processCube(cube,cfg);
    assert.equal(r.detected,true);assert.ok(Math.abs(r.range-truth.range)<=r.rangeGrid);assert.ok(Math.abs(r.velocity-truth.velocity)<=r.velocityGrid);assert.ok(Math.abs(r.angle-truth.angle)<=1);
  }
});

