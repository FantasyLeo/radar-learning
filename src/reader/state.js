  const stages = [
    ['A','全景与信号语言','1–5','用四个样本手算频谱，从时间曲线读出延迟与相位。'],
    ['B','传播与一次发射','6–9','从发射端沿路径计算回波，检验时延、功率与接收窗口。'],
    ['C','离线采样与检测','10–14','读入同一份复数数据，生成距离–多普勒图，统计误差与虚警。'],
    ['D','阵列与雷达体制','15–18','比较空间通道，学习单脉冲测角，并对照脉冲与连续波。'],
    ['E','设计与详细仿真','19–22','把室内小车的测量需求落实为参数、模块接口和可复跑的实验。'],
    ['F','实测与板端验证','23–24','选修。用独立尺量和真实记录检验估计，再评估树莓派吞吐。']
  ];
  const ids = Object.keys(CourseCatalog);
  const key = 'radar-course-v2';
  const storage = () => {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
  };
  let record = storage();
  const valid = id => ids.includes(id);
  const done = new Set(Array.isArray(record.done) ? record.done.filter(valid) : []);
  const answers = {};
  for (const id of ids) {
    const choice = record.answers?.[id];
    if (Number.isInteger(choice) && choice >= 0 && choice < CourseCatalog[id].choices.length) answers[id] = choice;
  }
  function save() {
    try { localStorage.setItem(key, JSON.stringify({done:[...done], answers})); }
    catch { document.querySelector('.sidebar-bottom').textContent = '本次进度仅保存在当前页面。'; }
  }
  function reset() {
    done.clear();
    for (const id of Object.keys(answers)) delete answers[id];
    save();
  }
  const escape = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function textWithTerms(value) {
    return Teaching.annotate(value);
  }
  const inStage = stage => ids.filter(id => id[0] === stage);
  const labsFor = id => Laboratory.definitions.filter(lab => CourseCatalog[id].labs.includes(lab.id));
  const lessonLink = id => '#course-' + id;
  const workshopLink = id => lessonLink(id) + '/practice';
  function parseRoute(hash) {
    const result = /^#course-([A-F][1-5])(?:\/(practice|check))?$/.exec(hash);
    return result && valid(result[1]) ? {id:result[1], section:result[2] || ''} : null;
  }
