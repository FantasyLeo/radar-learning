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
