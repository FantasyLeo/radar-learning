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
