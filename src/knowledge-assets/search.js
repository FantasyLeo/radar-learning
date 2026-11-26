const search = document.querySelector('#search');
document.querySelector('#search-label').hidden = false;
document.querySelector('#missing').hidden = location.hash !== '#missing';
function filterTopics() {
  const term = search.value.trim().toLowerCase();
  let total = 0;
  for (const group of document.querySelectorAll('.topic-group')) {
    let count = 0;
    for (const item of group.querySelectorAll('[data-terms]')) {
      item.hidden = !item.dataset.terms.includes(term);
      if (!item.hidden) count++;
    }
    group.hidden = !count;
    total += count;
  }
  document.querySelector('#empty').hidden = total > 0;
}
search.addEventListener('input', filterTopics);
window.addEventListener('pageshow', filterTopics);
