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
