function render(){
  Laboratory.dispose();
  const hash = location.hash || '#overview';
  const course = Course.parseRoute(hash);
  if (hash === '#knowledge' || hash.startsWith('#knowledge/')) {
    location.replace(Course.legacyKnowledgeHref(hash));
    return;
  }
  const match = /^#lesson-([0-7])$/.exec(hash);
  const [labHash, origin] = hash.split('~');
  const labId = Laboratory.resolve(labHash);
  const from = labId && Course.valid(origin) && Course.labsFor(origin).some(lab => lab.id === labId) ? origin : null;
  const staticRoute = ['overview','workshops','assessment','quiz','resources'].find(page => hash === '#'+page);
  const route = course ? 'course' : match ? 'lesson' : labId ? 'lab' : staticRoute || 'overview';
  const i = match ? Number(match[1]) : 0;
  $('#chapters').innerHTML = Course.side(course?.id || from);
  const nav = {lesson:'course-A1',course:'course-A1',lab:'workshops',quiz:'assessment'}[route] || route;
  document.querySelectorAll('#main-nav a').forEach(a => a.classList.toggle('active', a.hash === '#'+nav));
  $('#crumb').textContent = ({overview:'学习概览',knowledge:'知识库',lesson:'实验预备课',course:'课程文档',workshops:'交互实验室',lab:'交互实验室',assessment:'知识自测',quiz:'综合自测',resources:'拓展资源'})[route] || '学习概览';
  const pages = {
    course: () => Course.lesson(course.id), lesson: () => lesson(i), lab: () => Laboratory.render(labId, Course.labGuide(labId)),
    workshops: Course.workshops, assessment: Course.assessment, quiz, resources
  };
  $('#main').innerHTML = (Object.hasOwn(pages,route) ? pages[route] : Course.overview)();
  if (from) {
    const back = $('.experiment-heading a');
    back.href = '#course-'+from+'/practice';
    back.textContent = '← 返回 '+from+' · '+CourseCatalog[from].title;
  }
  if (course) Course.bindLesson(course.id, course.section);
  $('#sidebar').classList.remove('open');$('.menu-btn').setAttribute('aria-expanded','false');
  document.querySelectorAll('[data-flow]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-flow]').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',x===b)});$('.flow-detail').textContent=flows[Number(b.dataset.flow)][1]});
  document.querySelectorAll('[data-scroll]').forEach(a=>a.onclick=e=>{e.preventDefault();document.getElementById(a.dataset.scroll).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})});
  if($('#complete'))$('#complete').onclick=()=>{progress.done=progress.done.includes(i)?progress.done.filter(n=>n!==i):[...progress.done,i];save();render()};
  if(route==='lab')Laboratory.mount(labId);
  document.querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>{answers[quizIndex]=Number(b.dataset.answer);render()});
  if($('#quiz-action'))$('#quiz-action').onclick=()=>{if(submitted){quizIndex++;submitted=false}else submitted=true;render()};
  if($('#restart'))$('#restart').onclick=()=>{quizIndex=0;answers=[];submitted=false;render()};
  if($('#reset'))$('#reset').onclick=()=>{if(confirm('清除本浏览器中的课程进度和测验记录？')){progress={done:[],best:0};answers=[];quizIndex=0;submitted=false;Course.reset();save();render();$('#reset-status').textContent='学习记录已清除。'}};
}
$('.menu-btn').onclick=()=>{const open=$('#sidebar').classList.toggle('open');$('.menu-btn').setAttribute('aria-expanded',String(open))};document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('#sidebar').classList.remove('open');$('.menu-btn').setAttribute('aria-expanded','false')}});document.addEventListener('click',e=>{if(innerWidth<=720&&!e.target.closest('#sidebar')&&!e.target.closest('.menu-btn')){$('#sidebar').classList.remove('open');$('.menu-btn').setAttribute('aria-expanded','false')}});

const readingPanels = () => [...document.querySelectorAll('.new-lesson details')]
  .filter(panel => !panel.closest('#course-demo'));
document.addEventListener('click', event => {
  if (!Course.parseRoute(location.hash) || !event.target.closest('a[href^="knowledge/"]')) return;
  const reading = {hash:location.hash, top:scrollY, open:readingPanels().map(panel => panel.open)};
  history.replaceState({...history.state, reading}, '');
});
window.addEventListener('pageshow', event => {
  const reading = history.state?.reading;
  if (event.persisted || !reading || reading.hash !== location.hash ||
      performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') return;
  readingPanels().forEach((panel, index) => { panel.open = reading.open[index]; });
  window.scrollTo(0, reading.top);
});
window.addEventListener('hashchange', () => {
  window.scrollTo(0, 0);
  render();
});
render();
