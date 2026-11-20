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
