const {test}=require('node:test'),assert=require('node:assert/strict'),p=require('../dist/physics.js');
test('150 m produces 1 microsecond two-way delay',()=>assert.equal(p.delay(150),1e-6));
test('20 MHz bandwidth gives 7.5 m ideal resolution',()=>assert.equal(p.resolution(20e6),7.5));
test('10 m/s at 10 GHz gives 666.67 Hz Doppler',()=>assert.ok(Math.abs(p.doppler(10,10e9)-2000/3)<1e-9));
test('Doppler aliasing handles positive, negative and Nyquist boundaries',()=>{assert.equal(p.alias(2500,4000),-1500);assert.equal(p.alias(-2500,4000),1500);assert.equal(p.alias(2000,4000),-2000)});
test('normalized array points at steering angle and has expected broadside null',()=>{assert.equal(p.arrayPower(20,20,8,.5),1);assert.ok(p.arrayPower(30,0,4,.5)<1e-20);for(let a=-90;a<=90;a++)assert.ok(p.arrayPower(a,20,8,.5)<=1+1e-12)});
