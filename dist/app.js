const $=s=>document.querySelector(s);let progress={done:[],best:0};try{const p=JSON.parse(localStorage.getItem('radar-lab-v1'));if(p&&Array.isArray(p.done))progress={done:[...new Set(p.done.filter(n=>Number.isInteger(n)&&n>=0&&n<8))],best:Math.max(0,Math.min(8,Number(p.best)||0))}}catch{}function save(){try{localStorage.setItem('radar-lab-v1',JSON.stringify(progress))}catch{$('.sidebar-bottom').textContent='浏览器未允许保存；本次进度仍可使用。'}}
let quizIndex=0,answers=[],submitted=false;
const radarArt=`<svg viewBox="0 0 420 270" aria-label="雷达传播与目标的示意图" role="img"><defs><pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="#35616a" stroke-width=".4"/></pattern></defs><rect width="420" height="270" fill="url(#grid)"/><g fill="none" stroke="#467780" stroke-width=".8"><circle cx="197" cy="137" r="40"/><circle cx="197" cy="137" r="79"/><circle cx="197" cy="137" r="118"/><path d="M55 137H340M197 12V260"/></g><path d="M197 137L288 62A118 118 0 0 1 315 137Z" fill="#55b89b" opacity=".14"/><path d="M197 137L288 62" stroke="#7de0b6" stroke-width="1.5"/><path d="M197 137L294 108" stroke="#91cbbd" stroke-dasharray="3 4"/><circle cx="197" cy="137" r="5" fill="#b7eacf"/><circle cx="294" cy="108" r="5" fill="#b7eacf"/><circle cx="294" cy="108" r="12" stroke="#85d2b6" fill="none"/><text x="311" y="99" fill="#b4d8d6" font-size="10" font-family="monospace">TARGET 01</text><text x="311" y="115" fill="#729fa8" font-size="9" font-family="monospace">R = 150 m</text><text x="159" y="163" fill="#82aeb4" font-size="9" font-family="monospace">TX / RX</text><text x="215" y="230" fill="#729fa8" font-size="9" font-family="monospace">τ = 2R / c</text></svg>`;
function pageTitle(eyebrow,title,sub){return `<div class="page-title"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p class="sub">${sub}</p></div><span class="pill">自定进度 · 每周 6–8 小时</span></div>`}
const flows=[['发射','波形和时序定义发射什么信号、何时发射。发射机与天线决定辐射功率和方向。'],['传播','去程产生时延与损耗；波到达目标后，散射信号再沿回程传播。单基地总路程为 2R。'],['散射','目标的 RCS 与复散射系数决定返回信号的强弱及相位。多个目标的复回波相干叠加。'],['接收','接收天线收集回波，前端下变频与采样，形成各通道的 I/Q 数据。'],['处理','距离处理、多普勒处理、检测与测角，将接收采样转化为目标参数估计。']];
function flowHTML(){return `<div class="flow">${flows.map((f,i)=>`${i?'<span class="flow-arrow">→</span>':''}<button data-flow="${i}" class="${i===0?'selected':''}" aria-pressed="${i===0}">${f[0]}</button>`).join('')}</div><div class="flow-detail" aria-live="polite">${flows[0][1]}</div>`}
function lesson(i){return Teaching.renderLesson(i)}
function quiz(){if(quizIndex>=questions.length){const score=answers.filter((a,i)=>a===questions[i].correct).length;progress.best=Math.max(progress.best,score);save();return `${pageTitle('KNOWLEDGE CHECK','这一轮，你掌握了多少？','用解释校准理解，比记住选项更重要。')}<div class="panel quiz-card"><h2>${score} / 8 答对</h2><p>历史最佳：${progress.best} / 8。${score===8?'全部答对！可以继续探索参数之间的关系。':'建议回顾下列知识点，再尝试一次。'}</p>${questions.map((q,i)=>answers[i]!==q.correct?`<div class="callout"><b>${q.q}</b><p>${q.why}</p></div>`:'').join('')}<button id="restart" class="primary">重新测验</button> <a class="secondary" href="#overview">回到学习路径</a></div>`}const q=questions[quizIndex];return `${pageTitle('KNOWLEDGE CHECK','理解之后，再验证一次。','8 道小题，串起距离、速度、角度与信号处理。')}<section class="panel quiz-card"><div class="quiz-head"><span>QUESTION ${String(quizIndex+1).padStart(2,'0')} / 08</span><span>历史最佳 ${progress.best} / 8</span></div><h2>${q.q}</h2><div class="answers">${q.options.map((a,i)=>`<button class="answer ${answers[quizIndex]===i?'chosen':''}" data-answer="${i}" aria-pressed="${answers[quizIndex]===i}" ${submitted?'disabled':''}><span>${String.fromCharCode(65+i)}</span>${a}</button>`).join('')}</div><div aria-live="polite">${submitted?`<div class="feedback ${answers[quizIndex]===q.correct?'':'wrong'}"><b>${answers[quizIndex]===q.correct?'✓ 回答正确':'再想一想 · 正确选项 '+String.fromCharCode(65+q.correct)}</b><div>${q.why}</div></div>`:''}</div><div class="quiz-actions"><a href="#lesson-${[0,1,2,1,4,3,6,7][quizIndex]}" class="secondary">回顾相关课程</a><button class="primary" id="quiz-action" ${answers[quizIndex]===undefined?'disabled':''}>${submitted?(quizIndex===7?'查看结果':'下一题 →'):'检查答案'}</button></div></section>`}
function resources(){return `${pageTitle('KEEP EXPLORING','沿着可靠的资料，继续深入。','优先阅读原始课程与官方文档，按当前阶段选读。')}<a class="panel resource" href="https://www.ll.mit.edu/outreach/web-based-course-radar-introduction-radar-systems" target="_blank" rel="noopener noreferrer"><small>MIT LINCOLN LABORATORY ↗</small><h3>雷达系统入门课程</h3><p>建立完整知识框架：雷达方程、传播、RCS、脉冲压缩、天线、多普勒与跟踪。适合阶段 A–D 按主题选读。</p></a><a class="panel resource" href="https://www.mathworks.com/help/radar/ug/connecting-the-radar-equation-to-waveform-level-simulation.html" target="_blank" rel="noopener noreferrer"><small>MATHWORKS DOCUMENTATION ↗</small><h3>从雷达方程连接到波形级仿真</h3><p>对照发射机、传播、目标与接收模块如何得到正确的回波功率。阅读原理不要求使用 MATLAB。</p></a><a class="panel resource" href="https://www.ti.com/en-us/design-development/educational-resources/video/series/mmwave-training-series" target="_blank" rel="noopener noreferrer"><small>TEXAS INSTRUMENTS ↗</small><h3>FMCW 雷达：距离、相位、速度与角度</h3><p>适合 D3：按照距离估计、差拍相位、速度估计、系统参数、角度估计的顺序学习。</p></a><div class="panel"><b>课程使用说明</b><p>外链是拓展资料；核心课件、实验和测验使用本地文件运行。课程中的时间是建议学习时长，交互实验为明确假设下的教学模型，详细仿真可下载离线实验包继续验证。</p><button class="reset" id="reset">清除当前浏览器的学习记录</button><div id="reset-status" aria-live="polite"></div></div>`}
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
