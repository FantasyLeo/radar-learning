const Course = (() => {
  const stages = [
    ['A','全景与信号语言','1–5','用四个样本手算频谱，从时间曲线读出延迟与相位。'],
    ['B','传播与一次发射','6–9','从发射端沿路径计算回波，检验时延、功率与接收窗口。'],
    ['C','离线采样与检测','10–14','读入同一份复数数据，生成距离–多普勒图，统计误差与虚警。'],
    ['D','阵列与雷达体制','15–18','比较空间通道，学习单脉冲测角，并对照脉冲与连续波。'],
    ['E','设计与详细仿真','19–22','把室内小车的测量需求落实为参数、模块接口和可复跑的实验。'],
    ['F','实测与板端验证','23–24','选修。用独立尺量和真实记录检验估计，再评估树莓派吞吐。']
  ];
  const ids = Object.keys(CourseCatalog);
  const key = 'radar-course-v2';
  const storage = () => {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
  };
  let record = storage();
  const valid = id => ids.includes(id);
  const done = new Set(Array.isArray(record.done) ? record.done.filter(valid) : []);
  const answers = {};
  for (const id of ids) {
    const choice = record.answers?.[id];
    if (Number.isInteger(choice) && choice >= 0 && choice < CourseCatalog[id].choices.length) answers[id] = choice;
  }
  function save() {
    try { localStorage.setItem(key, JSON.stringify({done:[...done], answers})); }
    catch { document.querySelector('.sidebar-bottom').textContent = '本次进度仅保存在当前页面。'; }
  }
  function reset() {
    done.clear();
    for (const id of Object.keys(answers)) delete answers[id];
    save();
  }
  const escape = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function textWithTerms(value) {
    return Teaching.annotate(value);
  }
  const inStage = stage => ids.filter(id => id[0] === stage);
  const labsFor = id => Laboratory.definitions.filter(lab => CourseCatalog[id].labs.includes(lab.id));
  const lessonLink = id => '#course-' + id;
  const workshopLink = id => lessonLink(id) + '/practice';
  function parseRoute(hash) {
    const result = /^#course-([A-F][1-5])(?:\/(practice|check))?$/.exec(hash);
    return result && valid(result[1]) ? {id:result[1], section:result[2] || ''} : null;
  }
  function side(active) {
    return stages.map(([stage,title]) => {
      const members = inStage(stage);
      return `<details class="stage-nav" ${(active || 'A1')[0] === stage ? 'open' : ''}><summary><span>${stage}</span>${title}</summary>${members.map(id => `<a href="${lessonLink(id)}" ${id === active ? 'class="active" aria-current="page"' : ''}><span class="num">${done.has(id) ? '✓' : id}</span>${escape(CourseCatalog[id].title)}</a>`).join('')}</details>`;
    }).join('');
  }
  function overview() {
    const next = ids.find(id => !done.has(id)) || ids[0];
    return `<section class="hero course-hero"><div class="hero-copy"><div class="eyebrow">RADAR / LAB</div><h1>雷达原理与<br>信号级仿真</h1><p>从一辆小车的回波开始，沿着发射、传播与接收，亲手算出距离、速度和方位。</p><a class="primary" href="${lessonLink(next)}">${done.size ? '继续学习' : '进入第一课'} · ${next} →</a></div><div class="hero-art">${radarArt}</div></section>
      <div class="course-progress"><div><b>学习路径</b><span>22 课主线 · 2 课硬件选修 · 每周 6–8 小时</span></div><label>已完成 ${done.size} / ${ids.length} <progress max="${ids.length}" value="${done.size}"></progress></label></div>
      <div class="stage-grid">${stages.map(([stage,title,weeks,description]) => `<section class="stage-card"><div class="stage-top"><span class="stage-letter">${stage}</span><small>第 ${weeks} 周</small></div><h2>${title}</h2><p>${description}</p><ul>${inStage(stage).map(id => `<li><a href="${lessonLink(id)}"><span>${id}</span>${escape(CourseCatalog[id].title)}<i>${done.has(id) ? '✓' : '›'}</i></a></li>`).join('')}</ul></section>`).join('')}</div>
      <section class="panel signal-flow"><h2>从发射信号到目标估计</h2>${flowHTML()}</section>`;
  }
  function assessment() {
    const correct = ids.filter(id => answers[id] === CourseCatalog[id].answer).length;
    return pageTitle('知识自测','逐课检查理解','已作答 '+Object.keys(answers).length+' / 24 课，当前答对 '+correct+' 课。') +
      `<div class="stage-grid">${stages.map(([stage,title]) => `<section class="stage-card"><h2>${stage} · ${title}</h2><ul>${inStage(stage).map(id => `<li><a href="${lessonLink(id)}/check"><span>${id}</span>${escape(CourseCatalog[id].title)}<small>${answers[id] === undefined ? '待作答' : answers[id] === CourseCatalog[id].answer ? '✓ 正确' : '待复习'}</small></a></li>`).join('')}</ul></section>`).join('')}</div><p><a class="secondary" href="#quiz">八题综合自测 →</a></p>`;
  }
  function workshops() {
    return pageTitle('实验室','选择一个实验','独立实验可以导出计算结果，随课演示可直接跳到对应的操作区。') +
      `<div class="workshop-grid">${Laboratory.definitions.map(lab => `<a class="panel workshop-card" href="#lab-${lab.id}"><h2>${lab.title}</h2><p>${escape(lab.goal)}</p><span>进入实验 →</span></a>`).join('')}</div><h2>随课演示</h2><div class="stage-grid">${stages.map(([stage,title]) => {
        const withDemos = inStage(stage).filter(id => CourseDemos.has(id));
        return withDemos.length ? `<section class="stage-card"><h2>${stage} · ${title}</h2><ul>${withDemos.map(id => `<li><a href="${workshopLink(id)}"><span>${id}</span>${escape(CourseDemos.title(id))}<i>›</i></a></li>`).join('')}</ul></section>` : '';
      }).join('')}</div>`;
  }
  function readingPanel(label, body, type = '') {
    return `<details class="book-panel ${type}"><summary>${escape(label)}</summary><div class="book-body">${body}</div></details>`;
  }

  function steps(items) {
    return '<ol>' + items.map(item => '<li>'+textWithTerms(item)+'</li>').join('') + '</ol>';
  }

  function foundations(items) {
    const rows = items.map(item => {
      const review = item.lesson
        ? ` <a class="source-link" href="${lessonLink(item.lesson)}">复习 ${escape(item.lesson)} · ${escape(CourseCatalog[item.lesson].title)}</a>`
        : '';
      return `<dt>${escape(item.term)}</dt><dd>${textWithTerms(item.explanation)}${review}</dd>`;
    }).join('');
    return `<section id="foundations" class="lesson-foundations" aria-labelledby="foundations-title">
      <h2 id="foundations-title">先备知识</h2><dl>${rows}</dl></section>`;
  }

  function sectionReading(section) {
    const paragraphs = [...section.paragraphs, section.summary];
    return readingPanel('展开推理与例证', paragraphs.map(text => '<p>'+textWithTerms(text)+'</p>').join(''), 'theory-reading');
  }

  function lessonSection(section, index, extra = '') {
    return `<section class="lesson-section" id="topic-${index}">
      <h2>${index+1}. ${escape(section.title)}</h2>
      <h3 class="lesson-question">${escape(section.question)}</h3>
      <p class="lesson-answer">${textWithTerms(section.answer)}</p>
      ${sectionReading(section)}${extra}
    </section>`;
  }

  function experimentGuide(guide) {
    const observations = guide.observations.map(({look,expect}) =>
      `<div><dt>${escape(look)}</dt><dd>${textWithTerms(expect)}</dd></div>`).join('');
    const procedure = steps(guide.steps) + '<h4>读数不符合预期时</h4><p>'+textWithTerms(guide.diagnosis)+'</p>';
    return `<section class="experiment-observations" aria-label="怎么看结果">
      <h3>怎么看结果</h3><p>${escape(guide.where)}</p>
      <dl>${observations}</dl>
    </section>${readingPanel('实验导读 · 操作步骤与排查', procedure)}`;
  }

  function labGuide(id) {
    return experimentGuide(labGuides[id]);
  }

  function writtenExercise(exercise) {
    return readingPanel('课后推演 · 先独立尝试',
      '<p>'+textWithTerms(exercise.prompt)+'</p>' +
      readingPanel('给我一个提示', '<p>'+textWithTerms(exercise.hint)+'</p>') +
      readingPanel('核对分步解答', steps(exercise.steps)));
  }

  function bindReading(article) {
    const panels = Array.from(article.querySelectorAll('.theory-reading'));
    const button = article.querySelector('[data-toggle-reading]');
    function update() {
      const allOpen = panels.every(panel => panel.open);
      button.textContent = allOpen ? '收起本课精读' : '展开本课精读';
      button.setAttribute('aria-expanded', String(allOpen));
    }
    button.onclick = () => {
      const open = !panels.every(panel => panel.open);
      panels.forEach(panel => { panel.open = open; });
      update();
    };
    panels.forEach(panel => panel.addEventListener('toggle', update));
  }
  function table(key, title) {
    const [head,...rows] = courseTables[key];
    return `<details class="disclosure"><summary>${title}</summary><div class="table-scroll"><table class="estimate-table course-table"><thead><tr>${head.map(t => `<th>${escape(t)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => '<tr>' + row.map(cell => '<td>' + escape(cell) + '</td>').join('') + '</tr>').join('')}</tbody></table></div></details>`;
  }
  function exercise(id) {
    const note = CourseCatalog[id];
    const choice = answers[id];
    const answered = Number.isInteger(choice);
    return `<fieldset class="course-question"><legend>${escape(note.question)}</legend>${note.choices.map((item,index) => `<button type="button" class="answer ${choice === index ? 'chosen' : ''}" data-choice="${index}" aria-pressed="${choice === index}"><span>${String.fromCharCode(65 + index)}</span>${escape(item)}</button>`).join('')}</fieldset>
      <div aria-live="polite">${answered ? `<div class="feedback ${choice === note.answer ? '' : 'wrong'}"><b>${choice === note.answer ? '✓ 回答正确' : '再想一想，可重新作答'}</b><div>${escape(note.choiceFeedback[choice])}</div></div>` : ''}</div>`;
  }
  function formula(note) {
    if (!note.formula) return '';
    const f = note.formula;
    return `<div class="formula-card"><div class="formula">${escape(f.expression)}</div><details class="disclosure formula-details"><summary>查看符号、单位与适用条件</summary><div class="disclosure-body"><p>${escape(f.symbols)}</p><p>${escape(f.when)}</p></div></details></div>`;
  }
  function lesson(id) {
    const note = CourseCatalog[id], index = ids.indexOf(id);
    const stage = stages.find(entry => entry[0] === id[0]);
    const toc = [['foundations','先备知识'], ...note.sections.map(({title},i) => ['topic-'+i,title]), ['practice','动手与验收'], ['check','本课测验']];
    const extras = {E1:['types','查看候选体制'],D2:['blocks','对照天线与处理模块接口'],E2:['models','对照建模选项与取舍'],E3:['blocks','查看详细仿真的模块接口'],E4:['models','核对仿真模型与适用条件']};
    return `<div class="course-kicker"><a href="#overview">学习路径</a> / 阶段 ${stage[0]} · ${stage[1]}</div>
      <div class="page-title"><div><h1>${id}　${escape(note.title)}</h1><p class="sub">第 ${index+1} 周${id[0] === 'F' ? ' · 硬件选修' : ''}　${index ? '前一课 · <a href="'+lessonLink(ids[index-1])+'">'+escape(CourseCatalog[ids[index-1]].title)+'</a>' : '从这里开始'}</p></div></div>
      <div class="reading-layout"><article class="article new-lesson"><div class="lesson-intro">${textWithTerms(note.explain[0])}</div>
      ${foundations(note.foundations)}
      <div class="book-controls"><button type="button" data-toggle-reading aria-expanded="false">展开本课精读</button></div>
      ${note.sections.map((section,i) => lessonSection(section,i,id==='A1' && i===1 ? table('types','展开雷达分类对照表') : '')).join('')}
      ${note.explain.slice(1).map(p => '<p>'+textWithTerms(p)+'</p>').join('')}
      ${formula(note)}<div class="worked"><h3>算例与判断</h3><p>${textWithTerms(note.example)}</p>${readingPanel('逐步核算这个例子',steps(note.exampleSteps))}</div>
      ${extras[id] ? table(...extras[id]) : ''}${id==='A1' ? '<div class="signal-flow">'+flowHTML()+'</div>' : ''}
      <section id="practice" class="lesson-section"><h2>动手与验收</h2>
      ${experimentGuide(note.experiment)}
      ${CourseDemos.has(id) ? '<div id="course-demo"></div>' : ''}
      <p>${textWithTerms(note.task)}</p><div class="course-actions">${labsFor(id).map(lab => `<a class="primary" href="#lab-${lab.id}~${id}">进入实验 · ${lab.title} →</a>`).join('')}<a class="secondary" href="practice/radar-practice.zip" download>下载离线实验包 ↓</a></div>
      <details class="disclosure"><summary>运行本课的离线练习</summary><div class="disclosure-body">${practiceGuide(id)}</div></details></section>
      <section id="check" class="lesson-section"><h2>本课测验</h2><div id="course-question">${exercise(id)}</div>${writtenExercise(note.exercise)}</section>
      <details class="disclosure"><summary>本课术语</summary><dl class="course-glossary">${note.terms.map(([t,d]) => '<dt>'+escape(t)+'</dt><dd>'+escape(d)+'</dd>').join('')}</dl></details>
      ${note.source ? `<p><a class="source-link" href="${note.source[1]}" target="_blank" rel="noopener noreferrer">${escape(note.source[0])} ↗</a></p>` : ''}
      <div class="lesson-foot"><a class="secondary" href="${index ? lessonLink(ids[index-1]) : '#overview'}">← ${index ? '上一课' : '学习概览'}</a><a class="primary" href="${index+1 < ids.length ? lessonLink(ids[index+1]) : '#assessment'}">${index+1 < ids.length ? '下一课 · '+ids[index+1] : '查看测验进度'} →</a></div></article>
      <aside class="toc"><h3>本课目录</h3>${toc.map(([key,t]) => `<a href="#${key}" data-scroll="${key}">${escape(t)}</a>`).join('')}<button class="primary" data-course-done>${completeText(id)}</button></aside></div>`;
  }
  function practiceGuide(id) {
    const actions = {
      A1:'all', A2:'signals', A3:'signals', A4:'signals', A5:'signals',
      B1:'paths', B2:'paths', B3:'paths', B4:'paths',
      C1:'diagnose', C2:'all', C3:'stats', C4:'stats', C5:'all',
      D1:'array', D2:'array', D3:'fmcw', D4:'array', E1:'all', E2:'design'
    };
    let steps;
    if (id[0] === 'F') {
      steps = '<p>打开实测表，填写设备交付的数据层、通道顺序、参考点和尺量距离，然后依照手册的本课条目回放记录。</p><a class="source-link" href="practice/field-notes.md" download>下载实测记录表 ↓</a>';
    } else {
      const command = actions[id] ? 'python radar_course.py '+actions[id]+' --out '+id :
        'python cart_project.py selftest\npython cart_project.py run --scene separated --out two-carts\npython cart_project.py run --scene adjacent --out near-carts';
      steps = '<p>解压实验包，在包含脚本的目录运行。Python 3.8 或以上即可。</p><pre class="course-command"><code>'+escape(command)+'</code></pre>';
    }
    return steps+`<p>实验手册的 ${id} 条目给出文件名、操作和验收读数。</p><a class="source-link" href="practice/README.md" download>下载中文实验手册 ↓</a>`;
  }
  const completeText = id => done.has(id) ? '✓ 已完成 · 点击撤销' : '标记本课已完成';
  function bindLesson(id, section) {
    bindReading(document.querySelector('.new-lesson'));
    const demo = document.getElementById('course-demo');
    if (demo) CourseDemos.mount(id, demo);
    const holder = document.getElementById('course-question');
    holder.onclick = event => {
      const button = event.target.closest('[data-choice]');
      if (!button) return;
      answers[id] = Number(button.dataset.choice);
      save();
      holder.innerHTML = exercise(id);
      holder.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    };
    document.querySelector('[data-course-done]').onclick = event => {
      if (done.has(id)) done.delete(id); else done.add(id);
      save();
      event.currentTarget.textContent = completeText(id);
      document.querySelector('#chapters a.active .num').textContent = done.has(id) ? '✓' : id;
    };
    if (section) document.getElementById(section)?.scrollIntoView({block:'start'});
  }
return {ids, valid, parseRoute, side, overview, lesson, assessment, workshops, bindLesson, reset, labsFor, labGuide};
})();
