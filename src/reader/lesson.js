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
    const item = CourseCatalog[id], note = CourseCatalog[id], index = ids.indexOf(id);
    const stage = stages.find(entry => entry[0] === id[0]);
    const toc = item.sections.map(({title},i) => ['topic-'+i,title]).concat([['practice','动手与验收'],['check','本课测验']]);
    const extras = {A1:['types','展开雷达分类对照表'],E1:['types','查看候选体制'],D2:['blocks','对照天线与处理模块接口'],E2:['models','对照建模选项与取舍'],E3:['blocks','查看详细仿真的模块接口'],E4:['models','核对仿真模型与适用条件']};
    return `<div class="course-kicker"><a href="#overview">学习路径</a> / 阶段 ${stage[0]} · ${stage[1]}</div>
      <div class="page-title"><div><h1>${id}　${escape(item.title)}</h1><p class="sub">第 ${index+1} 周${id[0] === 'F' ? ' · 硬件选修' : ''}　${index ? '前一课 · <a href="'+lessonLink(ids[index-1])+'">'+escape(CourseCatalog[ids[index-1]].title)+'</a>' : '从这里开始'}</p></div></div>
      <div class="reading-layout"><article class="article new-lesson"><div class="lesson-intro">${textWithTerms(note.explain[0])}</div>
      <div class="book-controls"><button type="button" data-toggle-reading aria-expanded="false">展开本课精读</button></div>
      ${item.sections.map((section,i) => `<section class="lesson-section" id="topic-${i}"><h2>${i+1}. ${escape(section.title)}</h2><p>${textWithTerms(section.summary)}</p>${sectionReading(section)}</section>`).join('')}
      ${note.explain.slice(1).map(p => '<p>'+textWithTerms(p)+'</p>').join('')}
      ${formula(note)}<div class="worked"><h3>算例与判断</h3><p>${textWithTerms(note.example)}</p>${readingPanel('逐步核算这个例子',steps(note.exampleSteps))}</div>
      ${extras[id] ? table(...extras[id]) : ''}${id==='A1' ? '<div class="signal-flow">'+flowHTML()+'</div>' : ''}
      <section id="practice" class="lesson-section"><h2>动手与验收</h2>
      ${experimentGuide(note.experiment)}
      ${CourseDemos.has(id) ? '<div id="course-demo"></div>' : ''}
      <p>${textWithTerms(item.task)}</p><div class="course-actions">${labsFor(id).map(lab => `<a class="primary" href="#lab-${lab.id}~${id}">进入实验 · ${lab.title} →</a>`).join('')}<a class="secondary" href="practice/radar-practice.zip" download>下载离线实验包 ↓</a></div>
      <details class="disclosure"><summary>运行本课的离线练习</summary><div class="disclosure-body">${practiceGuide(id)}</div></details></section>
      <section id="check" class="lesson-section"><h2>本课测验</h2><div id="course-question">${exercise(id)}</div>${writtenExercise(note.exercise)}</section>
      <details class="disclosure"><summary>本课术语</summary><dl class="course-glossary">${note.terms.map(([t,d]) => '<dt>'+escape(t)+'</dt><dd>'+escape(d)+'</dd>').join('')}</dl></details>
      ${item.source ? `<p><a class="source-link" href="${item.source[1]}" target="_blank" rel="noopener noreferrer">${escape(item.source[0])} ↗</a></p>` : ''}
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
