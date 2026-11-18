const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const context=vm.createContext({document:{addEventListener(){}},window:{addEventListener(){}},progress:{done:[]},pageTitle:(_,title,sub)=>`<h1>${title}</h1><p>${sub}</p>`});
for(const file of ['data.js','teaching-data.js','teaching.js','simulation.js','labs.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist',file),'utf8'),context);
const run=code=>vm.runInContext(code,context);
test('all eight courses render complete symbol help and collapsed reading details',()=>{
  for(let i=0;i<8;i++){
    const html=run(`Teaching.renderLesson(${i})`);
    assert.ok(html.includes('适用条件与约定'));
    assert.ok(html.includes('代入一个例子'));
    assert.equal((html.match(/class="lesson-section"/g)||[]).length,4);
    assert.ok(!html.includes('undefined'));
    assert.ok(!html.includes('<details open'));
  }
});
test('longer overlapping technical acronyms stay intact',()=>{
  const html=run(`Teaching.annotate('TDM-MIMO 与 MIMO；CA-CFAR 与 CFAR')`);
  assert.equal((html.match(/data-term=/g)||[]).length,4);
  assert.ok(html.includes('>TDM-MIMO</button>'));
  assert.ok(html.includes('>CA-CFAR</button>'));
});
test('annotations escape content and mark the first occurrence within a paragraph',()=>{
  const html=run(`Teaching.annotate('<img src=x> I/Q 与 I/Q')`);
  assert.ok(html.includes('&lt;img src=x&gt;'));
  assert.ok(!html.includes('<img'));
  assert.equal((html.match(/data-term=/g)||[]).length,1);
});
test('every formula reference has a defined symbol, meaning, unit and explanation',()=>{
  assert.equal(run('formulaNotes.length'),8);
  assert.equal(run('formulaNotes.every(n => n.keys.every(k => symbols[k]?.length === 4) && n.rows.every(r=>r.length===4 && r.every(Boolean)) && n.extra.every(e => e[2].every(k => symbols[k]?.length === 4) && e[3].every(r=>r.length===4 && r.every(Boolean))))'),true);
});
