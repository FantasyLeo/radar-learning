/* Accessible, dependency-free progressive disclosure for course reading. */
const Teaching = (() => {
  // Share one glossary between the course reader and the original lab primers.
  const knownTerms = new Set(glossary.flatMap(entry => entry[0].split('|')));
  for (const note of Object.values(globalThis.CourseCatalog || {})) {
    for (const [term, definition] of note.terms) {
      if (knownTerms.has(term)) continue;
      glossary.push([term, '', definition, note.example]);
      knownTerms.add(term);
    }
  }
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const aliases = glossary.flatMap((entry, id) => entry[0].split('|').map(label => ({label, id}))).sort((a,b) => b.label.length-a.label.length);
  const pattern = new RegExp(aliases.map(({label}) => label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
  const ids = new Map(aliases.map(({label,id}) => [label,id]));

  function term(label, caption = label) {
    const id = ids.get(label);
    if (id === undefined) return escape(caption);
    return `<button type="button" class="term" data-term="${id}" aria-haspopup="dialog" aria-label="${escape(label)}：查看术语解释">${escape(caption)}</button>`;
  }

  function annotate(text) {
    const seen = new Set();
    let cursor = 0, html = '';
    for (const match of text.matchAll(pattern)) {
      const id = ids.get(match[0]);
      html += escape(text.slice(cursor, match.index));
      html += seen.has(id) ? escape(match[0]) : term(match[0]);
      seen.add(id);
      cursor = match.index + match[0].length;
    }
    return html + escape(text.slice(cursor));
  }

  function rows(keys, custom = []) {
    return [...keys.map(key => symbols[key]), ...custom].map(([symbol,meaning,unit,note]) => `<div class="symbol-row"><dt><span class="symbol">${escape(symbol)}</span><span>${escape(meaning)}</span></dt><dd><span class="unit">${escape(unit)}</span><span>${annotate(note)}</span></dd></div>`).join('');
  }

  function formula(i) {
    const note = formulaNotes[i];
    return `<div class="formula-card"><div class="formula">${escape(lessons[i].formula)}</div><p class="formula-reading">${annotate(note.meaning)}</p><details class="disclosure formula-details"><summary>${i===7?'查看维度与数据约定':'查看变量、单位与适用条件'}<span class="disclosure-hint">按需展开</span></summary><div class="disclosure-body"><dl class="symbol-list">${rows(note.keys,note.rows)}</dl><div class="formula-context"><b>适用条件与约定</b><p>${annotate(note.condition)}</p><b>代入一个例子</b><p>${annotate(note.example)}</p></div></div></details></div>`;
  }

  function supplements(i, section) {
    return formulaNotes[i].extra.filter((_, index) => section === (i === 0 ? index + 1 : 2)).map(([title,expression,keys,custom]) => `<details class="disclosure supplementary"><summary>${escape(title)} · 公式与符号</summary><div class="disclosure-body"><div class="formula small-formula">${escape(expression)}</div><dl class="symbol-list">${rows(keys,custom)}</dl></div></details>`).join('');
  }

  function renderLesson(i) {
    const l = lessons[i];
    const experiment = Laboratory.definitions[i];
    return `${pageTitle('STAGE '+l.week+' / FOUNDATIONS',l.title,annotate(l.sub))}<div class="reading-layout"><article class="article"><div class="reading-help"><span>阅读提示</span> 带虚线的术语可点击解释；公式与细节可按需展开。</div><p>${annotate(l.intro)}</p>${formula(i)}${l.sections.map((s,j)=>`<section class="lesson-section" aria-labelledby="section-${j}"><h2 id="section-${j}">${String(j+1).padStart(2,'0')} / ${escape(s[0])}</h2><p class="section-takeaway">${annotate(lessonSummaries[i][j])}</p><details class="disclosure section-details"><summary>深入理解 · ${escape(s[0])}</summary><div class="disclosure-body"><p>${annotate(s[1])}</p>${supplements(i,j)}</div></details></section>`).join('')}<details class="disclosure boundary-details"><summary>模型边界与易错点</summary><div class="disclosure-body"><p>${annotate(l.caution)}</p></div></details><h2>动手验证</h2><p>${annotate(l.task)}</p><a class="secondary" href="#lab-${experiment.id}">进入实验 · ${escape(experiment.title)}</a><div class="lesson-foot"><a class="secondary" href="${i?'#lesson-'+(i-1):'#overview'}">← ${i?'上一课':'学习概览'}</a><a class="primary" href="${i<7?'#lesson-'+(i+1):'#quiz'}">${i<7?'下一课':'知识自测'} →</a></div></article><aside class="toc"><h3>本课目录</h3>${l.sections.map((s,j)=>`<a href="#section-${j}" data-scroll="section-${j}">${escape(s[0])}</a>`).join('')}<p class="empty-note">建议 ${l.time}<br>主线阅读 → 按需查阅 → 实验验证</p><button id="complete" class="primary">${progress.done.includes(i)?'✓ 已完成 · 点击撤销':'标记为已完成'}</button><p class="empty-note">进度仅存储于当前浏览器。</p></aside></div>`;
  }

  function termDetails(detail) {
    const paragraphs = detail.paragraphs.map(text => `<p>${escape(text)}</p>`).join('');
    const links = (detail.links || []).map(([label, href]) => {
      const outside = href.startsWith('https:') ? 'target="_blank" rel="noopener noreferrer"' : '';
      return `<p><a class="term-source" href="${escape(href)}" ${outside}>${escape(label)}</a></p>`;
    }).join('');
    return `<details class="disclosure term-depth"><summary>${escape(detail.title)}</summary>
      <div class="disclosure-body">${paragraphs}${links}${detail.detail ? termDetails(detail.detail) : ''}</div></details>`;
  }

  function openTerm(id, trigger) {
    const entry = glossary[id];
    if (!entry) return;
    let dialog = document.getElementById('term-dialog');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'term-dialog';
      dialog.className = 'term-dialog';
      dialog.setAttribute('aria-labelledby','term-title');
      document.body.append(dialog);
      dialog.addEventListener('click',event=>{
        const link=event.target.closest('a[href^="#course-"]');
        if (!link) return;
        dialog.close();
        if (location.hash===link.hash) {
          const section=link.hash.split('/')[1];
          if (section) document.getElementById(section)?.scrollIntoView();
          else window.scrollTo(0,0);
        }
      });
      dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close()}});
    }
    dialog.innerHTML = `<div class="term-dialog-top"><span class="eyebrow">术语小词典</span><form method="dialog"><button class="term-close" aria-label="关闭术语解释" autofocus>×</button></form></div><h2 id="term-title">${escape(entry[0].split('|')[0])}</h2><p class="term-english">${escape(entry[1])}</p><p>${escape(entry[2])}</p><div class="term-example"><b>在本课程中</b><p>${escape(entry[3])}</p></div>${entry[4] ? termDetails(entry[4]) : ''}<p class="term-footnote">按 Esc 或点击关闭，回到刚才的阅读位置。</p>`;
    dialog.onclose = () => {if(trigger.isConnected)trigger.focus({preventScroll:true})};
    dialog.showModal();
  }

  document.addEventListener('click',event=>{const trigger=event.target.closest('[data-term]');if(trigger)openTerm(Number(trigger.dataset.term),trigger)});
  window.addEventListener('hashchange',()=>document.getElementById('term-dialog')?.close());
  return {annotate, term, renderLesson, formula};
})();
