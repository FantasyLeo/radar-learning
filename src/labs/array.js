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
