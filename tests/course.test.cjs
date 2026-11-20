const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dist = path.join(__dirname, '../dist');
const context = vm.createContext({
  document: {addEventListener() {}}, window: {addEventListener() {}},
  flowHTML: () => '<div>信号流程</div>',
  pageTitle: (_, title) => '<h1>'+title+'</h1>'
});
const run = source => vm.runInContext(source, context);
const index = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
for (const [,name] of index.matchAll(/<script src="([^"]+)"/g)) {
  if (name !== 'app.js') run(fs.readFileSync(path.join(dist,name), 'utf8'));
}

test('all designed sections, demonstrations, knowledge checks and downloads have working lesson routes', () => {
  const ids = run('Course.ids');
  assert.equal(ids.length,24);
  assert.equal(run('Course.ids.reduce((sum,id) => sum + CourseCatalog[id].sections.length, 0)'),73);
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

test('every lesson teaches foundations and directly answers each question before its closed reading', () => {
  const ids = run('Course.ids');
  for (const id of ids) {
    const lesson = run(`CourseCatalog.${id}`);
    const html = run(`Course.lesson('${id}')`);
    assert.equal((html.match(/class="book-panel theory-reading"/g)||[]).length,lesson.sections.length);
    assert.doesNotMatch(html, /<details[^>]*\sopen\b/);
    assert.ok(lesson.foundations.length >= 3,id);
    for (const item of lesson.foundations) {
      assert.ok(item.term && item.explanation,id);
      if (item.lesson) assert.ok(ids.includes(item.lesson) && ids.indexOf(item.lesson) < ids.indexOf(id),id);
    }
    assert.ok(html.indexOf('id="foundations"') < html.indexOf('id="topic-0"'),id);
    assert.ok(lesson.sections.every(s => s.question && s.answer && s.paragraphs.length >= 2),id);
    assert.equal((html.match(/class="lesson-answer"/g)||[]).length,lesson.sections.length,id);
    for (const topic of html.split(/<section class="lesson-section" id="topic-\d+">/).slice(1)) {
      assert.match(topic, /class="lesson-question"[\s\S]*?class="lesson-answer"[^<]*>[\s\S]*?<details class="book-panel theory-reading"/);
      assert.match(topic.split('<details')[0], /class="lesson-answer"[^>]*>/);
    }
    assert.ok(lesson.exercise.prompt && lesson.exercise.hint && lesson.exercise.steps.length >= 2,id);
    assert.ok(lesson.exampleSteps.length >= 2 && lesson.experiment.steps.length >= 3 && lesson.experiment.diagnosis,id);
    assert.ok(lesson.experiment.observations.length >= 2,id);
    assert.ok(lesson.experiment.observations.every(row => row.look && row.expect),id);
    assert.match(html, /class="experiment-observations"[\s\S]*<h3>怎么看结果<\/h3>[\s\S]*?<\/section><details[^>]*><summary>实验导读/);
    assert.ok(lesson.choiceFeedback.length === lesson.choices.length && lesson.choiceFeedback.every(Boolean),id);
    assert.match(html,/核对分步解答/);
  }
  for (const {id} of run('Laboratory.definitions')) {
    const html = run(`Laboratory.render('${id}', Course.labGuide('${id}'))`);
    assert.ok(run(`labGuides['${id}'].observations.length`) >= 2);
    assert.match(html,/怎么看结果/);
    assert.match(html,/实验导读/);
    assert.match(html,/读数不符合预期时/);
  }
});

test('a visible candidate still needs to pass the detection threshold', () => {
  for (const [snr,detected] of [[15,true],[-35,false]]) {
    const {html,data} = run(`Laboratory.compute('pipeline',{range:150,velocity:6,angle:20,snr:${snr}},17)`);
    assert.equal(data.estimates.detected,detected);
    assert.equal(data.estimates.maximum > data.estimates.threshold,detected);
    assert.match(html,/候选峰 \/ 检测门限/);
    assert.match(html,/白框标记候选峰/);
    if (!detected) assert.match(html,/<td>—<\/td><td>—<\/td>/);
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
