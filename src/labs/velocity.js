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
