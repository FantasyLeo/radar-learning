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
      return `<dt>${textWithTerms(item.term)}</dt><dd>${textWithTerms(item.explanation)}${review}</dd>`;
    }).join('');
    return `<section id="foundations" class="lesson-foundations" aria-labelledby="foundations-title">
      <h2 id="foundations-title">先备知识</h2><dl>${rows}</dl></section>`;
  }

  function sectionReading(section) {
    const paragraphs = [...section.paragraphs, section.summary];
    const next = section.followUp;
    const followUp = next ? readingPanel(next.question, '<p>'+textWithTerms(next.answer)+'</p>') : '';
    return readingPanel('展开推理与例证', paragraphs.map(text => '<p>'+textWithTerms(text)+'</p>').join('') + followUp, 'theory-reading');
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
