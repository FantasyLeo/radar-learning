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
