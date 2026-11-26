for (const note of knowledgeArticles) {
  glossary.push([[note.title, ...note.aliases].join('|'), note.english, note.summary, note.example, note.preview]);
}
