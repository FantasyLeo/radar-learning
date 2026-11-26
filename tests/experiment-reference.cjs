// Drive the shipped JS models with their actual control defaults and serialize reference readings.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dist = path.join(__dirname,'../dist');
const document = {addEventListener() {}};
const context = vm.createContext({document,window:{addEventListener(){}}});
for (const [,file] of fs.readFileSync(path.join(dist,'index.html'),'utf8').matchAll(/<script src="([^"]+)"/g)) {
  if (file !== 'app.js') vm.runInContext(fs.readFileSync(path.join(dist,file),'utf8'),context);
}
const lessons = vm.runInContext('Course.ids',context).filter(id=>id!=='A2');
const labDefs = vm.runInContext('Laboratory.definitions',context);
const output = {lessons:[],sweep:[],labs:[]};
const changes = {A1:{range:105,gate:.9},A3:{shift:1,k:3},A4:{f:600,second:1,window:1,pad:4},
  A5:{lag:7,delay:7},B2:{r:300,rcs:.5},C1:{swap:1,big:1},C2:{range:16,channel:2,pulse:5},
  C3:{threshold:4,n:128},D2:{angle:30,gain:2},D3:{speed:1},D4:{spacing:1,tx:1,v:2},F2:{rate:20,channels:4,fast:256}};
function mountDemo(call) {
  const stage = {querySelectorAll:()=>[],querySelector:()=>null};
  const panel = {setAttribute(){},querySelector:key=>key==='.cd-stage'?stage:null,
    addEventListener(name,cb){this[name]=cb;}};
  document.createElement = ()=>panel;
  let parameters;
  context.mount = {replaceChildren() {}};
  context.changed = p=>{parameters={...p};};
  vm.runInContext(call,context);
  return edits => {
    for (const [key,value] of Object.entries(edits)) panel.input({target:{dataset:{key},value}});
    const plots = [...stage.innerHTML.matchAll(/<script type="application\/json">(.*?)<\/script>/gs)].map(m=>JSON.parse(m[1]));
    const readout = stage.innerHTML.match(/class="cd-readout" role="status">(.*?)<\/div>/s)[1];
    return {parameters,readout,plots};
  };
}
for (const id of lessons) {
  const demo = mountDemo(`CourseDemos.mount('${id}',mount,changed)`);
  for (const edits of changes[id] ? [{},changes[id]] : [{}]) {
    output.lessons.push({id,title:vm.runInContext(`CourseDemos.title('${id}')`,context),...demo(edits)});
  }
}
const sweep = mountDemo("CourseDemos.mountSupplement('A4',mount)");
for (const windowSize of [17,33,97]) {
  output.sweep.push({windowSize,plots:sweep({windowSize}).plots});
}
const variants = {range:{range:305},compression:{gap:10,bandwidth:60},velocity:{velocity:40,prf:2000},
  detection:{training:4,exponent:3},angle:{angle:-23},beamforming:{steer:20},
  fmcw:{range:200,bandwidth:250},pipeline:{snr:-35}};
for (const def of labDefs) {
  const defaults = Object.fromEntries(def.controls.map(c=>[c[0],c[5]]));
  for (const [p,seed] of [[defaults,17],[{...defaults,...variants[def.id]},118]]) {
    context.args=p;
    const d=vm.runInContext(`Laboratory.compute('${def.id}',args,${seed}).data`,context);
    const db=v=>10*Math.log10(Math.max(v,1e-10));
    let values;
    switch (def.id) {
      case 'range': case 'compression': values={'最强峰测距 m':d.estimatedRange}; break;
      case 'velocity': values={'估计速度 m/s':d.estimatedVelocity}; break;
      case 'detection': values={'纯噪声虚警数':d.falseAlarms,'检出帧数':d.hits,'有效噪声单元数':d.cells};break;
      case 'angle': values={'扫描角度 °':d.scan.angle};break;
      case 'beamforming': values={'合成输出功率 dB':db(d.output.power)};break;
      case 'fmcw': values={'按峰计算的距离 m':d.estimatedRange,'发生混叠':d.aliased};break;
      case 'pipeline': {
        const e=d.estimates;
        values={'检出':e.detected,'候选功率 dB':db(e.maximum),'门限 dB':db(e.threshold),
          '距离估计 m':e.detected?e.range:null,'速度估计 m/s':e.detected?e.velocity:null,'方位估计 °':e.detected?e.angle:null};
      }
    }
    output.labs.push({experiment:def.id,parameters:p,seed,values});
  }
}
process.stdout.write(JSON.stringify(output));
