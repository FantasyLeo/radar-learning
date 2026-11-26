  const topicFiles = new Map();
  for (const article of knowledgeArticles) {
    for (const name of [article.title, ...article.aliases]) {
      topicFiles.set(name, 'knowledge/' + article.file);
    }
  }
  function knowledgeHref(name) {
    return topicFiles.get(name) || '';
  }
  function legacyKnowledgeHref(hash) {
    if (hash === '#knowledge') return 'knowledge/index.html';
    try {
      const name = decodeURIComponent(hash.slice('#knowledge/'.length));
      return knowledgeHref(name) || 'knowledge/index.html#missing';
    } catch {
      return 'knowledge/index.html#missing';
    }
  }
  function knowledgeLinks(id) {
    const links = knowledgeArticles.filter(note => note.lessons.includes(id))
      .map(note => '<a href="' + knowledgeHref(note.title) + '">' + escape(note.title) + '</a>');
    return '<nav class="knowledge-links" aria-label="本课知识库"><strong>本课知识库</strong>' +
      links.join('') + '</nav>';
  }
