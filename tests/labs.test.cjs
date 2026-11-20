const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const context=vm.createContext({document:{addEventListener(){}},window:{addEventListener(){}},progress:{done:[]},pageTitle:(_,t,s)=>`<h1>${t}</h1><p>${s}</p>`});
for(const file of ['data.js','teaching-data.js','teaching.js','simulation.js','plot-reader.js','labs.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist',file),'utf8'),context);
const run=s=>vm.runInContext(s,context);
test('each course links by full name to its assigned experiment and back',()=>{
  const expectedIds=['range','compression','velocity','detection','angle','beamforming','fmcw','pipeline'];
  for(const [i,id] of expectedIds.entries()){
    const lesson=run(`Teaching.renderLesson(${i})`);
    const lab=run(`Laboratory.render('${id}')`);
    const title=lab.match(/<h1>(.*?)<\/h1>/)[1];
    assert.ok(lesson.includes(`href="#lab-${id}">进入实验 · ${title}</a>`));
    assert.ok(lab.includes(`href="#lesson-${i}">← 返回第 ${i+1} 课`));
    assert.equal(run(`Laboratory.resolve('#lab-${id}')`),id);
  }
  assert.equal(run("Laboratory.resolve('#lab')"),'range');assert.equal(run("Laboratory.resolve('#lesson-0')"),null);
});
test('all experiment defaults produce real result data and non-empty plots',()=>{
  for(let i=0;i<8;i++){
    const result=run(`(()=>{const d=Laboratory.definitions[${i}],p=Object.fromEntries(d.controls.map(c=>[c[0],c[5]]));return Laboratory.compute(d.id,p,17)})()`);
    assert.ok(result.html.includes('<svg'));assert.ok(!result.html.includes('NaN'));assert.ok(result.data.experiment);assert.doesNotThrow(()=>JSON.stringify(result.data));
  }
});
