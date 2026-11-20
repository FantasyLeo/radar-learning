const lessonIds = definitions.map(definition => definition.id);
const states = {};
const seeds = {};
let timer = null;
let current = null;
let latest = null;

function defaults(id) {
  const definition = definitions.find(item => item.id === id);
  return Object.fromEntries(definition.controls.map(control => [control[0], control[5]]));
}

function getState(id) {
  return states[id] || (states[id] = defaults(id));
}

function render(id, guideHtml = '') {
  const index = lessonIds.indexOf(id);
  const definition = definitions[index];
  const params = getState(id);
  const number = String(index + 1).padStart(2, '0');
  const tabs = definitions.map((item, i) => {
    const selected = id === item.id ? 'aria-current="page"' : '';
    return `<a href="#lab-${item.id}" ${selected}><span>${String(i + 1).padStart(2, '0')}</span>${item.title}</a>`;
  }).join('');
  const controls = definition.controls.map(([key, title, min, max, step, , unit]) =>
    `<div class="control"><label for="param-${key}">${title}<output id="value-${key}">${params[key]} ${unit}</output></label>`
    + `<input id="param-${key}" data-param="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${params[key]}" aria-describedby="unit-${key}">`
    + `<small id="unit-${key}">范围 ${min}–${max} ${unit}</small></div>`
  ).join('');
  const noise = ['velocity', 'detection', 'angle', 'pipeline'].includes(id)
    ? '<button class="secondary" id="lab-noise">更换噪声样本</button>' : '';

  return pageTitle('EXPERIMENT ' + number + ' / SIGNAL LAB', definition.title, definition.goal)
    + `<nav class="experiment-tabs" aria-label="课程对应实验">${tabs}</nav>`
    + `<div class="experiment-heading"><a href="#lesson-${index}">← 返回第 ${index + 1} 课 · ${lessons[index].title}</a>`
    + '<span>参数修改后自动计算</span></div>'
    + guideHtml
    + '<div class="lab-grid experiment-grid"><div id="experiment-result" aria-busy="false"></div>'
    + `<aside class="panel controls experiment-controls"><h3>实验参数</h3>${controls}<div class="experiment-actions">`
    + `<button class="secondary" id="lab-reset">重置本实验</button>${noise}`
    + '<button class="secondary" id="lab-export">下载实验数据</button></div>'
    + '<p class="empty-note">切换实验保留本次参数；刷新后使用默认值。</p></aside></div>'
    + `<div class="panel experiment-task"><b>动手验证</b><p>${Teaching.annotate(definition.task)}</p>`
    + '<details class="disclosure"><summary>用 Python 复现当前实验</summary><div class="disclosure-body">'
    + '<p>下载并解压实验包，打开含 laboratory.py 的目录。当前设置和噪声种子已写入下面的命令。</p>'
    + '<pre class="course-command"><code id="lab-command"></code></pre>'
    + `<p>用浏览器打开 <code>lab-${id}/report.html</code> 查看图、逐点 CSV 和扩展分析。要复现已保存的一次运行，把「下载实验数据」所得 JSON 放在脚本旁，再运行 <code>python laboratory.py --from-web radar-${id}.json --out replay-${id}</code>。脚本按导出参数和种子重新计算。</p>`
    + '<a class="source-link" href="practice/radar-practice.zip" download>下载离线实验包</a></div></details>'
    + '<details class="disclosure"><summary>查看本课公式、变量与单位</summary>'
    + `<div class="disclosure-body">${Teaching.formula(index)}</div></details></div>`;
}

function run() {
  if (!current) return;
  const node = document.getElementById('experiment-result');
  if (!node) return;
  const id = current;
  const params = {...getState(id)};
  try {
    const result = compute(id, params, seeds[id] || 17);
    const options = Object.entries(params).map(([key,value]) => '--set '+key+'='+value);
    document.getElementById('lab-command').textContent =
      ['python laboratory.py',id,'--seed',seeds[id] || 17,'--out','lab-'+id,...options].join(' ');
    node.innerHTML = result.html;
    latest = result.data;
    const button = document.getElementById('scene-toggle');
    if (button) {
      const echo = node.querySelector('.travelling-echo');
      const setPaused = paused => {
        echo.style.animationPlayState = paused ? 'paused' : 'running';
        button.textContent = paused ? '播放传播动画' : '暂停传播动画';
        button.setAttribute('aria-pressed', String(paused));
      };
      setPaused(matchMedia('(prefers-reduced-motion: reduce)').matches);
      button.onclick = () => setPaused(button.getAttribute('aria-pressed') !== 'true');
    }
  } catch (error) {
    node.textContent = '计算未完成，请重置实验参数后重试。';
    console.error(error);
  } finally {
    node.setAttribute('aria-busy', 'false');
  }
}

function mount(id) {
  current = id;
  const definition = definitions.find(item => item.id === id);
  document.querySelectorAll('[data-param]').forEach(input => {
    const key = input.dataset.param;
    const unit = definition.controls.find(control => control[0] === key)[6];
    input.oninput = () => {
      getState(id)[key] = Number(input.value);
      document.getElementById('value-' + key).textContent = input.value + ' ' + unit;
      document.getElementById('experiment-result').setAttribute('aria-busy', 'true');
      clearTimeout(timer);
      timer = setTimeout(run, 90);
    };
  });
  document.getElementById('lab-reset').onclick = () => {
    states[id] = defaults(id);
    seeds[id] = 17;
    renderPage();
  };
  const noise = document.getElementById('lab-noise');
  if (noise) {
    noise.onclick = () => {
      clearTimeout(timer);
      seeds[id] = (seeds[id] || 17) + 101;
      run();
    };
  }
  document.getElementById('lab-export').onclick = () => {
    clearTimeout(timer);
    run();
    const json = JSON.stringify(latest, (_, value) => ArrayBuffer.isView(value) ? Array.from(value) : value, 2);
    const blob = new Blob([json], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `radar-${id}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  run();
}

function renderPage() {
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

function dispose() {
  clearTimeout(timer);
  current = null;
  latest = null;
}

function resolve(hash) {
  if (hash === '#lab') return 'range';
  const id = hash.replace(/^#lab-/, '');
  return lessonIds.includes(id) ? id : null;
}
