const Laboratory = (() => {
const S = Simulation;
const definitions = [
  {
    "id": "range",
    "title": "回波采样与测距",
    "goal": "移动目标，观察回波延迟与相关峰的位置。",
    "task": "先设 150 m，再设 300 m；核对时延是否翻倍。改变采样率，比较距离网格。",
    "controls": [
      [
        "range",
        "目标距离",
        30,
        450,
        5,
        150,
        "m"
      ],
      [
        "fs",
        "采样率",
        20,
        80,
        10,
        40,
        "MHz"
      ],
      [
        "bandwidth",
        "发射带宽",
        5,
        20,
        5,
        10,
        "MHz"
      ]
    ]
  },
  {
    "id": "compression",
    "title": "目标回波与脉冲压缩",
    "goal": "从两个延迟回波计算匹配滤波，观察相邻目标能否分开。",
    "task": "固定两目标间距 10 m，将带宽从 5 MHz 提高到 60 MHz；再把第一目标距离翻倍，检查回波功率变化。",
    "controls": [
      [
        "range",
        "第一目标距离",
        100,
        300,
        10,
        150,
        "m"
      ],
      [
        "gap",
        "第二目标距离增量",
        5,
        80,
        5,
        20,
        "m"
      ],
      [
        "bandwidth",
        "发射带宽",
        5,
        60,
        5,
        20,
        "MHz"
      ],
      [
        "rcs",
        "第二目标 RCS 比",
        0.1,
        2,
        0.1,
        1,
        "倍"
      ]
    ]
  },
  {
    "id": "velocity",
    "title": "慢时间采样与测速",
    "goal": "对含噪相干脉冲做频谱分析，从峰值估计径向速度。",
    "task": "先比较靠近与远离，再把速度设为 40 m/s、PRF 设为 2 kHz，观察速度模糊。",
    "controls": [
      [
        "velocity",
        "径向速度",
        -40,
        40,
        1,
        10,
        "m/s"
      ],
      [
        "carrier",
        "载频",
        3,
        24,
        1,
        10,
        "GHz"
      ],
      [
        "prf",
        "脉冲重复频率",
        1000,
        8000,
        500,
        4000,
        "Hz"
      ],
      [
        "pulses",
        "相干脉冲数",
        16,
        128,
        16,
        64,
        "个"
      ],
      [
        "snr",
        "采样信噪比",
        -10,
        30,
        5,
        10,
        "dB"
      ]
    ]
  },
  {
    "id": "detection",
    "title": "噪声与 CA-CFAR 检测",
    "goal": "从复高斯噪声生成检测功率，比较自适应阈值、检出与虚警。",
    "task": "降低信噪比，观察目标检出率；再降低设定虚警概率，比较阈值与漏检。",
    "controls": [
      [
        "snr",
        "目标信噪比",
        -5,
        25,
        1,
        15,
        "dB"
      ],
      [
        "training",
        "每侧训练单元",
        4,
        24,
        2,
        12,
        "个"
      ],
      [
        "guard",
        "每侧保护单元",
        1,
        5,
        1,
        2,
        "个"
      ],
      [
        "exponent",
        "目标虚警概率指数",
        1,
        4,
        1,
        2,
        "（10⁻ˣ）"
      ]
    ]
  },
  {
    "id": "angle",
    "title": "接收阵列与目标测角",
    "goal": "生成未知方向的逐阵元 I/Q，用波束扫描估计目标角度。",
    "task": "让目标位于 20°，将阵元数从 4 增至 16；再增加阵元间距，观察方向歧义。",
    "controls": [
      [
        "angle",
        "目标真值方位",
        -60,
        60,
        1,
        20,
        "°"
      ],
      [
        "elements",
        "接收阵元数",
        2,
        16,
        1,
        8,
        "个"
      ],
      [
        "spacing",
        "阵元间距",
        0.25,
        1.5,
        0.05,
        0.5,
        "λ"
      ],
      [
        "snr",
        "每阵元信噪比",
        0,
        40,
        5,
        30,
        "dB"
      ]
    ]
  },
  {
    "id": "beamforming",
    "title": "相控阵与接收合成",
    "goal": "分别改变目标方向与波束指向，计算每个通道的加权合成。",
    "task": "保持目标在 20°，把波束从 −40° 扫到 40°；观察逐阵元相位和合成输出。",
    "controls": [
      [
        "angle",
        "目标来波方向",
        -60,
        60,
        1,
        20,
        "°"
      ],
      [
        "steer",
        "接收波束指向",
        -60,
        60,
        1,
        0,
        "°"
      ],
      [
        "elements",
        "阵元数",
        2,
        16,
        1,
        8,
        "个"
      ],
      [
        "spacing",
        "阵元间距",
        0.25,
        1.5,
        0.05,
        0.5,
        "λ"
      ]
    ]
  },
  {
    "id": "fmcw",
    "title": "FMCW 去斜与测距",
    "goal": "由延迟 chirp 的相位计算去斜 I/Q，再从差拍频谱估计距离。",
    "task": "设置距离 100 m、带宽 150 MHz、扫频时长 50 μs，核对差拍约为 2 MHz。保持扫频时长不变，再将带宽调到 250 MHz、距离调到 200 m，观察混叠提示。",
    "controls": [
      [
        "range",
        "目标距离",
        20,
        200,
        5,
        100,
        "m"
      ],
      [
        "bandwidth",
        "扫频带宽",
        50,
        250,
        10,
        150,
        "MHz"
      ],
      [
        "duration",
        "chirp 扫频时长",
        30,
        100,
        5,
        50,
        "μs"
      ]
    ]
  },
  {
    "id": "pipeline",
    "title": "信号级仿真全链路",
    "goal": "生成三维 I/Q 数据，依次做距离相关、多普勒分析、检测和测角。",
    "task": "先在高信噪比下核对距离、速度、角度误差，再降低信噪比并更换噪声，观察检测失败与误差。",
    "controls": [
      [
        "range",
        "目标距离",
        60,
        450,
        15,
        150,
        "m"
      ],
      [
        "velocity",
        "径向速度",
        -12,
        12,
        1,
        6,
        "m/s"
      ],
      [
        "angle",
        "目标方位",
        -50,
        50,
        1,
        20,
        "°"
      ],
      [
        "snr",
        "原始采样信噪比",
        -35,
        15,
        5,
        0,
        "dB"
      ]
    ]
  }
];
  const db=x=>10*Math.log10(Math.max(x,1e-10));
  const fmt=(n,d=2)=>Number(n).toFixed(d);
  const metric=(label,value,unit='')=>`<div class="metric"><small>${label}</small><b>${value}</b> <span>${unit}</span></div>`;
  const info=text=>`<p class="experiment-note">${Teaching.annotate(text)}</p>`;
  const chart=(title,x,series,{xlabel='',ylabel='',min,max}={})=>{
    const w=640,h=235,left=57,right=622,top=20,bottom=190,finite=series.flatMap(s=>s.values.filter(v=>v!==null&&Number.isFinite(v))),ymin=min??Math.min(0,...finite),ymax=max??Math.max(...finite)*1.08,span=ymax-ymin||1,xmin=x[0],xmax=x.at(-1),px=i=>left+(x[i]-xmin)/(xmax-xmin||1)*(right-left),py=v=>bottom-(v-ymin)/span*(bottom-top);
    let grid='';for(let i=0;i<=4;i++){const y=top+(bottom-top)*i/4,v=ymax-span*i/4;grid+=`<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" stroke="#31505b"/><text x="${left-8}" y="${y+4}" text-anchor="end">${Math.abs(v)>=1000?v.toExponential(0):Number(v.toFixed(2))}</text>`}for(let i=0;i<=4;i++){const xx=left+(right-left)*i/4;grid+=`<text x="${xx}" y="211" text-anchor="middle">${Number((xmin+(xmax-xmin)*i/4).toFixed(1))}</text>`}
    const colors=['#9ee1c4','#efb46d','#91b9ff'];
    const reader=PlotReader.controls({xLabel:xlabel,yLabel:ylabel,
      series:series.map(s=>({name:s.name,points:x.map((v,i)=>[v,s.values[i]])})),
      bounds:{left,right,top,bottom,xMin:xmin,xMax:xmax,yMin:ymin,yMax:ymin+span}});
    return `<figure class="signal-chart"><figcaption>${title}</figcaption><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}；横轴 ${xlabel}，纵轴 ${ylabel}"><g fill="#9dbbc2" font-size="10" font-family="monospace">${grid}<text x="${left}" y="11">${ylabel}</text><text x="${right}" y="231" text-anchor="end">${xlabel}</text></g>${series.map((s,j)=>{let path='',pen=false;s.values.forEach((v,i)=>{if(v===null||!Number.isFinite(v)){pen=false;return}path+=`${pen?'L':'M'}${px(i).toFixed(2)},${py(Math.min(ymax,Math.max(ymin,v))).toFixed(2)} `;pen=true});return `<path d="${path}" fill="none" stroke="${colors[j%3]}" stroke-width="1.7"/>`}).join('')}</svg><div class="chart-legend">${series.map((s,j)=>`<span style="--series:${colors[j%3]}">${s.name}</span>`).join('')}</div>${reader}</figure>`;
  };
  const indices=n=>Array.from({length:n},(_,i)=>i);
  function resultMetrics(html){return `<div class="metrics experiment-metrics" aria-live="polite">${html}</div>`;}
  function heatmap(result, velocities) {
    const {map, maximum, rangeGrid, rangeIndex, dopplerIndex} = result;
    const rows = map.length;
    const cols = velocities.length;
    const cellWidth = 560 / cols;
    const cellHeight = 180 / rows;
    const cellX = column => 55 + column * cellWidth;
    const cellY = row => 20 + (rows - 1 - row) * cellHeight;
    let cells = '';
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < cols; column++) {
        const value = Math.max(0, 1 + db(map[row][column] / maximum) / 45);
        const hue = 210 - value * 65;
        cells += `<rect x="${cellX(column)}" y="${cellY(row)}" width="${cellWidth+.2}" height="${cellHeight+.2}" fill="hsl(${hue} 55% ${12+value*63}%)"/>`;
      }
    }
    const centerY = cellY(rangeIndex) + cellHeight / 2;
    const grid = result.velocityGrid;
    const reader = PlotReader.controls({
      xLabel:'径向速度（m/s）', yLabel:'距离（m）', zLabel:'相对峰值功率（dB）',
      series:map.map((row,r)=>({name:`距离 ${fmt(r*rangeGrid)} m`,coordinate:r*rangeGrid,
        points:row.map((v,i)=>[velocities[i],db(v/maximum)])})),
      bounds:{left:55,right:615,top:20,bottom:200,xMin:velocities[0]-grid/2,
        xMax:velocities.at(-1)+grid/2,yMin:-rangeGrid/2,yMax:(rows-.5)*rangeGrid}
    });
    const marks = `<path d="M${cellX(0)} ${centerY}H${cellX(cols)}" stroke="#fff" stroke-opacity=".55" stroke-dasharray="4 3"/>`
      + `<rect x="${cellX(dopplerIndex)}" y="${centerY-4}" width="${cellWidth}" height="8" fill="none" stroke="#fff" stroke-width="1.3"/>`;
    return `<figure class="signal-chart"><figcaption>距离–多普勒图 · 归一化显示 −45 至 0 dB</figcaption>
      <svg viewBox="0 0 640 240" role="img" aria-label="距离–多普勒图，横轴径向速度，纵轴距离">
      <text x="6" y="18" fill="#9dbbc2" font-size="10">距离 m</text>${cells}${marks}
      <g fill="#9dbbc2" font-size="10"><text x="5" y="35">${Math.round((rows-1)*rangeGrid)}</text><text x="30" y="202">0</text><text x="55" y="222">${velocities[0]}</text><text x="330" y="222">0</text><text x="570" y="222">${fmt(velocities.at(-1),1)}</text><text x="260" y="238">径向速度 m/s</text></g></svg>
      <div class="chart-legend">白框标记候选峰 · 距离 ${fmt(result.range)} m · 径向速度 ${fmt(result.velocity)} m/s。低于 −45 dB 的格子同色，逐格读数保留更低的功率。</div>${reader}</figure>`;
  }
function computePulse(id, p, seed) {
  const compression = id === 'compression';
  const fs = compression ? 80e6 : p.fs * 1e6;
  const duration = compression ? 1.6e-6 : 0.8e-6;
  const bandwidth = p.bandwidth * 1e6;
  const samples = Math.ceil(2 * 550 / S.C * fs) + Math.round(fs * duration) + 8;
  const amplitude = compression ? (150 / p.range) ** 2 : 1;
  const targets = [{range: p.range, amplitude}];
  if (compression) {
    const secondRange = p.range + p.gap;
    targets.push({range: secondRange, amplitude: Math.sqrt(p.rcs) * (150 / secondRange) ** 2});
  }

  const tx = S.transmit(fs, duration, bandwidth);
  const rx = S.pulseEcho(targets, {fs, duration, bandwidth, samples});
  const matched = S.correlate(rx, tx);
  const powers = S.power(matched);
  const estimate = S.peak(powers) * S.C / (2 * fs);
  const timeAxis = indices(samples).map(i => i / fs * 1e6);
  const rangeAxis = indices(powers.length).map(i => i * S.C / (2 * fs));

  let metrics = metric('真值 / 最强峰测距', `${p.range} / ${fmt(estimate)}`, 'm')
    + metric('往返时延', fmt(2 * p.range / S.C * 1e6, 3), 'μs')
    + metric('距离网格 / 理想分辨率', `${fmt(S.C / (2 * fs))} / ${fmt(S.C / (2 * bandwidth))}`, 'm');
  let html = '';
  if (compression) {
    metrics += metric('第一目标回波相对功率', fmt(db(amplitude ** 2)), 'dB（150 m 基准）');
  } else {
    const position = p.range / 550 * 100;
    const travelSeconds = p.range / 150 * 2;
    html = '<div class="distance-scene">'
      + `<div class="scene-labels"><span>雷达 0 m</span><span>目标 ${p.range} m</span></div>`
      + `<div class="distance-track"><i class="scene-radar"></i><i class="scene-target" style="left:${position}%"></i>`
      + `<span class="travelling-echo" style="--travel:${position}%;--duration:${travelSeconds}s"></span></div>`
      + '<div class="scene-scale"><span>0</span><span>275 m</span><span>550 m</span></div>'
      + '<button class="secondary" id="scene-toggle" aria-pressed="false">暂停传播动画</button>'
      + '<small>动画时间已放慢；目标位置按比例展示。</small></div>';
  }
  html += resultMetrics(metrics);
  html += chart('接收 I/Q · 时域采样', timeAxis, [
    {name: 'I 实部', values: Array.from(rx.re)},
    {name: 'Q 虚部', values: Array.from(rx.im)}
  ], {xlabel: '接收时间 μs', ylabel: '归一化振幅'});
  html += chart('匹配滤波 · 距离响应', rangeAxis, [
    {name: '相关输出功率', values: powers}
  ], {xlabel: '距离 m', ylabel: '归一化功率'});
  html += info(compression
    ? '模型：两个静止点目标，复振幅按 R⁻² 与 RCS 平方根缩放，归一化到 150 m。采用离散复数线性调频回波与匹配滤波；输出最强峰可能受目标重叠影响。未加入噪声和接收盲区。'
    : '模型：单静止点目标、理想全双工接收、无噪声。按连续时间 chirp 计算分数时延采样，再用相关峰估计距离；未模拟收发盲区。峰值按离散网格读取，未做插值。');

  return {html, data: {experiment: id, parameters: p, seed, carrierHz: 10e9, fs,
    duration, bandwidth, targets, tx, rx, matched, estimatedRange: estimate}};
}
function computeVelocity(id, p, seed) {
  const fc = p.carrier * 1e9;
  const doppler = 2 * p.velocity * fc / S.C;
  const noiseVariance = 10 ** (-p.snr / 10);
  const iq = S.tone(doppler, p.prf, p.pulses, noiseVariance, seed);
  const spectrum = S.spectrum(iq, p.prf, true);
  const velocityAxis = spectrum.frequencies.map(f => f * S.C / fc / 2);
  const estimate = velocityAxis[S.peak(spectrum.values)];
  const limit = S.C / fc * p.prf / 4;
  const grid = S.C / fc * p.prf / (2 * p.pulses);

  let html = resultMetrics(
    metric('真值 / 估计速度', `${p.velocity} / ${fmt(estimate)}`, 'm/s')
    + metric('无模糊速度范围', `[−${fmt(limit, 1)}, ${fmt(limit, 1)})`, 'm/s')
    + metric('速度频谱网格', fmt(grid), 'm/s')
  );
  html += chart('慢时间 I/Q', indices(p.pulses), [
    {name: 'I', values: Array.from(iq.re)},
    {name: 'Q', values: Array.from(iq.im)}
  ], {xlabel: '脉冲索引', ylabel: '振幅'});
  html += chart('多普勒频谱 · 从峰值测速', velocityAxis, [
    {name: 'DFT 功率', values: spectrum.values.map(db)}
  ], {xlabel: '径向速度 m/s', ylabel: '功率 dB'});
  const ambiguity = Math.abs(doppler) >= p.prf / 2 ? '当前已发生速度模糊。' : '';
  html += info(`${ambiguity}载频为 ${p.carrier} GHz，靠近为正。生成同一距离单元的相干 I/Q 与复高斯噪声，执行离散傅里叶变换（DFT），未加窗、补零或插值；FFT 是同一变换的快速算法。此模块不重复生成快时间回波。`);

  return {html, data: {experiment: id, parameters: p, seed, fc, iq, spectrum, estimatedVelocity: estimate}};
}
function computeDetection(id, p, seed) {
  const pfa = 10 ** (-p.exponent);
  const result = S.cfarExperiment({...p, pfa, seed});
  const hit = result.detections.includes(result.target);
  let html = resultMetrics(
    metric('本帧目标检测', hit ? '检出' : '漏检')
    + metric('128 帧目标检出率', fmt(result.pd * 100, 1), '%')
    + metric('纯噪声实测虚警率', result.actualPfa.toExponential(2))
    + metric('设定每单元虚警概率', pfa.toExponential(0))
  );
  html += chart('功率与自适应阈值 · 目标位于单元 64', indices(result.values.length), [
    {name: '接收功率', values: result.values.map(db)},
    {name: 'CA-CFAR 阈值', values: result.threshold.map(value => value === null ? null : db(value))}
  ], {xlabel: '检测单元', ylabel: '功率 dB'});
  html += `<p class="detection-list">本帧超阈值单元：${result.detections.join('、') || '无'}。边缘训练单元不足处不检测。</p>`;
  html += info(`模型：独立复高斯噪声的平方律功率、单个目标检测单元，无脉冲积分。统计了 ${result.cells} 个纯噪声单元，共 ${result.falseAlarms} 次虚警；有限样本下实测值会波动，零次虚警不代表真实概率为零。`);
  html += '<details class="disclosure"><summary>阈值系数与变量</summary><div class="disclosure-body">'
    + `<p>阈值 = α × 训练单元平均功率；α = N(Pfa^(−1/N) − 1)。N = ${2 * p.training} 为两侧训练单元总数，Pfa = ${pfa} 为设定虚警概率，α = ${fmt(result.alpha)} 为无量纲系数。保护单元不参与平均。</p>`
    + '<a href="https://www.mathworks.com/help/phased/ug/constant-false-alarm-rate-cfar-detection.html" target="_blank" rel="noopener noreferrer">官方参考：CA-CFAR 与噪声统计 ↗</a></div></details>';

  return {html, data: {experiment: id, parameters: p, seed, pfa, ...result}};
}
function computeArray(id, p, seed) {
  const beamforming = id === 'beamforming';
  const variance = beamforming ? 0 : 10 ** (-p.snr / 10);
  const iq = S.arraySamples(p.angle, p.elements, p.spacing, variance, seed);
  const scan = S.scan(iq, p.spacing);
  const phases = Array.from(iq.re, (re, i) => Math.atan2(iq.im[i], re) * 180 / Math.PI);
  let html;
  const data = {experiment: id, parameters: p, seed, iq};
  if (beamforming) {
    const output = S.beam(iq, p.steer, p.spacing);
    const pattern = scan.angles.map(angle => {
      const samples = S.arraySamples(angle, p.elements, p.spacing);
      return S.beam(samples, p.steer, p.spacing).power;
    });
    html = resultMetrics(
      metric('目标 / 波束指向', `${p.angle} / ${p.steer}`, '°')
      + metric('合成输出功率', fmt(db(output.power)), 'dB')
      + metric('权重归一化', '1 / ' + p.elements)
    );
    html += chart('接收波束 · 比较指向与目标来波', scan.angles, [
      {name: '接收方向图', values: pattern.map(value => Math.max(-50, db(value)))}
    ], {xlabel: '来波方向 °', ylabel: '归一化功率 dB', min: -50, max: 0});
    Object.assign(data, {output, pattern});
  } else {
    html = resultMetrics(
      metric('真值 / 扫描估计', `${p.angle} / ${fmt(scan.angle, 1)}`, '°')
      + metric('估计误差', fmt(scan.angle - p.angle, 1), '°')
      + metric('孔径', fmt((p.elements - 1) * p.spacing), 'λ')
    );
    html += chart('从逐阵元 I/Q 扫描未知方向', scan.angles, [
      {name: '扫描功率', values: scan.values.map(value => Math.max(-50, db(value)))}
    ], {xlabel: '候选角度 °', ylabel: '功率 dB', min: -50});
    data.scan = scan;
  }
  html += chart('各接收通道的相位', indices(p.elements), [
    {name: '相位（折回 ±180°）', values: phases}
  ], {xlabel: '阵元索引', ylabel: '相位 °', min: -180, max: 180});
  const ambiguity = p.spacing > 0.5 ? '当前间距超过半波长，可能出现栅瓣和多解。' : '';
  const method = beamforming
    ? '逐阵元复样本乘以共轭权重后求和；权重除以阵元数以保持同相单位输入的输出为 1。此处演示接收端，未仿真发射功放。'
    : '估计器仅使用接收样本与阵列几何，按 0.5° 网格扫描。真值只用于生成样本与评分。';
  html += info(`模型：单远场窄带平面波、理想均匀线阵，角度从法线计量；默认前半空间。${ambiguity}${method}`);
  return {html, data};
}
function computeFmcw(id, p, seed) {
  const result = S.fmcw({range: p.range, bandwidth: p.bandwidth * 1e6, duration: p.duration * 1e-6});
  const frequenciesMHz = result.spec.frequencies.map(frequency => frequency / 1e6);
  const sampleTimeUs = indices(80).map(i => i / result.fs * 1e6);
  let html = resultMetrics(
    metric('真值 / 估计距离', `${p.range} / ${fmt(result.estimatedRange)}`, 'm')
    + metric('真实 / 测得差拍', `${fmt(result.expectedFrequency / 1e6)} / ${fmt(result.frequency / 1e6)}`, 'MHz')
    + metric('当前距离频谱网格', fmt(result.grid), 'm')
  );
  html += chart('去斜后的 I/Q（前 80 个样本）', sampleTimeUs, [
    {name: 'I', values: Array.from(result.beat.re).slice(0, 80)},
    {name: 'Q', values: Array.from(result.beat.im).slice(0, 80)}
  ], {xlabel: '重叠窗口内时间 μs', ylabel: '振幅'});
  html += chart('差拍频谱', frequenciesMHz, [
    {name: '去斜后 DFT 功率', values: result.spec.values.map(db)}
  ], {xlabel: '差拍频率 MHz', ylabel: '功率 dB'});
  const ambiguity = result.aliased ? '当前差拍超出 ±5 MHz 接收范围，出现混叠，距离估计无效。' : '';
  html += info(`${ambiguity}模型：单静止目标、理想线性上扫频、无噪声。先计算连续 chirp 的发射与延迟回波相位并去斜，再按 10 MHz 采样，使用 256 个有效重叠样本估计频率；不是以 10 MHz 直接采样宽带发射信号。只观测 25.6 μs，距离频谱网格不等于整个 chirp 带宽对应的分辨率。`);
  return {html, data: {experiment: id, parameters: p, seed, ...result}};
}
function computePipeline(id, p, seed) {
  const {cube, cfg} = S.generateCube({...p, seed});
  const result = S.processCube(cube, cfg);
  const velocityAxis = indices(cfg.pulses).map(i => (i - cfg.pulses / 2) * result.velocityGrid);
  const estimates = [
    ['距离', p.range, result.range, 'm'],
    ['径向速度', p.velocity, result.velocity, 'm/s'],
    ['方位', p.angle, result.angle, '°']
  ];
  const rows = estimates.map(([label, truth, value, unit]) => {
    const estimate = result.detected ? fmt(value) + ' ' + unit : '—';
    const error = result.detected ? fmt(value - truth) + ' ' + unit : '—';
    return `<tr><th>${label}</th><td>${truth} ${unit}</td><td>${estimate}</td><td>${error}</td></tr>`;
  }).join('');

  let html = '<div class="pipeline-flow">发射 LFM → 延迟与运动 / 阵列相位 → 加噪 I/Q → 距离相关 → 多普勒 → 检测 → 测角</div>';
  html += resultMetrics(
    metric('最强峰检测', result.detected ? '检出' : '未检出')
    + metric('候选峰 / 检测门限', `${fmt(db(result.maximum))} / ${fmt(db(result.threshold))}`, 'dB')
    + metric('数据立方体', '32 × 8 × 192', '复样本')
    + metric('距离 / 速度网格', `${fmt(result.rangeGrid)} / ${fmt(result.velocityGrid)}`, 'm · m/s')
  );
  html += '<div class="table-scroll"><table class="estimate-table">'
    + '<caption>真值与估计对照（处理器不读取真值）</caption>'
    + '<thead><tr><th>参数</th><th>真值</th><th>估计</th><th>误差</th></tr></thead>'
    + `<tbody>${rows}</tbody></table></div>`;
  html += heatmap(result, velocityAxis);
  html += chart('距离–多普勒最强单元的角谱', result.angleResponse.angles, [
    {name: '扫描功率', values: result.angleResponse.values.map(power => Math.max(-60, db(power)))}
  ], {xlabel: '方位 °', ylabel: '功率 dB', min: -60});
  html += info('模型：单点目标、单基地、相干线性调频脉冲、逐阵元数字接收。载频 10 GHz，采样率 40 MHz，带宽 20 MHz，脉宽 0.8 μs，PRF 2 kHz，半波长阵元间距。忽略收发盲区、距离迁移与脉内多普勒；固定包络时延与慢时间多普勒近似。采用全图中位功率 ×16 的教学检测阈值（非恒虚警标定），最多报告一个最强目标；未检出时角谱仅供观察。');
  return {html, data: {experiment: id, parameters: p, seed, config: cfg, estimates: result, cube}};
}
const experimentComputations = Object.freeze({
  range: computePulse,
  compression: computePulse,
  velocity: computeVelocity,
  detection: computeDetection,
  angle: computeArray,
  beamforming: computeArray,
  fmcw: computeFmcw,
  pipeline: computePipeline
});

function compute(id, parameters, seed) {
  // Existing callers can use the complete processor as the default experiment.
  const runExperiment = Object.hasOwn(experimentComputations, id)
    ? experimentComputations[id] : computePipeline;
  return runExperiment(id, parameters, seed);
}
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
return {definitions, lessonIds, render, mount, dispose, resolve, compute};
})();
