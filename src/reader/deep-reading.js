  function readingPanel(label, body, type = '') {
    return `<details class="book-panel ${type}"><summary>${escape(label)}</summary><div class="book-body">${body}</div></details>`;
  }

  function steps(items) {
    return '<ol>' + items.map(item => '<li>'+textWithTerms(item)+'</li>').join('') + '</ol>';
  }

  function sectionReading(section) {
    return readingPanel(section.question,
      section.paragraphs.map(text => '<p>'+textWithTerms(text)+'</p>').join(''), 'theory-reading');
  }

  function experimentGuide(guide) {
    const body = '<p class="guide-location">'+escape(guide.where)+'</p>'+steps(guide.steps)+
      '<h4>读数不符合预期时</h4><p>'+textWithTerms(guide.diagnosis)+'</p>';
    return readingPanel('实验导读 · 从预测到读图', body);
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
