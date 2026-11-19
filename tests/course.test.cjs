const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dist = path.join(__dirname, '../dist');
const context = vm.createContext({
  document: {addEventListener() {}}, window: {addEventListener() {}},
  flowHTML: () => '<div>信号流程</div>'
});
const run = source => vm.runInContext(source, context);
const index = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
for (const [,name] of index.matchAll(/<script src="([^"]+)"/g)) {
  if (name !== 'app.js') run(fs.readFileSync(path.join(dist,name), 'utf8'));
}

test('all designed sections, demonstrations, knowledge checks and downloads have working lesson routes', () => {
  const ids = run('Course.ids');
  assert.equal(ids.length,24);
  assert.equal(run('Course.ids.reduce((sum,id) => sum + courseOutline[id].sections.length, 0)'),73);
  for (const id of ids) {
    const html = run(`Course.lesson('${id}')`);
    assert.ok(!html.includes('undefined'),id);
    assert.ok(html.includes('data-course-done') && html.includes('id="course-demo"'),id);
    assert.equal(run(`CourseDemos.has('${id}')`),true);
    assert.equal((html.match(/data-choice=/g)||[]).length,3);
    for (const section of ['', '/practice','/check']) {
      assert.equal(run(`Course.parseRoute('#course-${id}${section}').id`),id);
    }
    for (const [,file] of html.matchAll(/href="(practice\/[^"]+)"/g)) {
      assert.ok(fs.existsSync(path.join(dist,file)),file);
    }
  }
});

test('every full laboratory title maps to its exact lab and originating course', () => {
  const links = new Set();
  for (const id of run('Course.ids')) {
    const html = run(`Course.lesson('${id}')`);
    for (const lab of run(`Course.labsFor('${id}')`)) {
      assert.ok(html.includes(`href="#lab-${lab.id}~${id}">进入实验 · ${lab.title}`),id);
      links.add(lab.id);
    }
  }
  assert.equal(links.size,8);
  assert.equal(run("Course.parseRoute('#course-B5')"),null);
});
