  const chirpViews = {
    title: '同一个扫频脉冲的四种图',
    task: '先读 200 ms 时的包络、瞬时频率和时频亮带，再切换短窗与长窗，比较亮带的厚度与脉冲边界。',
    controls: [menu('windowSize', 'STFT 的 Hann 窗长度', [[17,'17 点 · 短窗'],[33,'33 点'],[97,'97 点 · 长窗']], 33)],
    draw({windowSize}) {
      const fs = 1000, count = 400, start = 40, end = 360;
      const initialFrequency = -160, slope = 1000;
      const iq = series(count, n => {
        if (n < start || n >= end) return [0,0];
        const elapsed = (n-start)/fs;
        const phase = tau * (initialFrequency*elapsed + slope*elapsed**2/2);
        return [Math.cos(phase),Math.sin(phase)];
      });
      const timeAxis = {xUnit:'时间（ms）',xMin:0,xMax:400};
      const frequencyUnit = '基带频率（Hz）';
      const envelope = chart({
        ...timeAxis, title:'脉冲包络',yUnit:'归一化幅度',yMin:0,yMax:1.2,
        lines:[{points:iq.map(([i,q],n) => [n,Math.hypot(i,q)])}],
        legend:'脉内的 I/Q 箭头保持单位长度。'
      });
      const instantaneous = chart({
        ...timeAxis, title:'瞬时频率曲线',yUnit:frequencyUnit,yMin:-200,yMax:200,
        lines:[{points:iq.map((_,n) => [n,n >= start && n < end ? initialFrequency+slope*(n-start)/fs : null])}],
        legend:'由模型相位求导得到。脉冲以外相位无定义，曲线留空。'
      });
      const wholeSpectrum = chart({
        title:'整段记录的幅度谱',xUnit:frequencyUnit,yUnit:'归一化幅度',xMin:-250,xMax:250,yMin:0,yMax:.12,
        lines:[{points:spectrum(iq,fs,count).filter(([f]) => Math.abs(f) <= 250)}],
        legend:'400 个样本一起做 DFT，按样本数归一化。有限脉冲在扫频范围外也有谱尾。'
      });

      const hop = 8, transformSize = 128;
      const halfWindow = (windowSize-1)/2;
      const centers = series(count/hop+1, index => index*hop);
      const frames = centers.map(center => {
        const samples = series(windowSize, n => iq[center-halfWindow+n] || [0,0]);
        return spectrum(samples,fs,transformSize,true);
      });
      const heatRows = frames[0].flatMap(([f],bin) => Math.abs(f) > 250 ? [] : [{
        name:`基带频率 ${fmt(f,4)} Hz`, coordinate:f,
        points:centers.map((center,frame) => [center,frames[frame][bin][1]**2])
      }]);
      const halfBin = fs/transformSize/2;
      const timeFrequency = chart({
        ...timeAxis, title:'时频图（STFT 模平方）',yUnit:frequencyUnit,yMin:-250,yMax:250,
        heatRows, heatUnit:'归一化模平方',
        extra:(x,y) => heatRows.map(({coordinate:f,points}) => {
          const top = y(Math.min(250,f+halfBin));
          const bottom = y(Math.max(-250,f-halfBin));
          return points.map(([time,power]) => {
            const left = x(Math.max(0,time-hop/2));
            const right = x(Math.min(count,time+hop/2));
            const color = chirpPowerColor(power);
            return `<rect x="${fmt(left,3)}" y="${fmt(top,3)}" width="${fmt(right-left,3)}" height="${fmt(bottom-top,3)}" fill="${color}"/>`;
          }).join('');
        }).join(''),
        legend:'<div class="cd-color-scale"><span>0</span><span class="cd-color-ramp" aria-hidden="true"></span><span>1</span><span>归一化模平方</span></div>每列对应一个窗中心。每窗先按 Hann 窗系数之和归一化，再取模平方。'
      });
      return result(envelope+instantaneous+wholeSpectrum+timeFrequency,
        `窗长 ${windowSize} ms · 步长 ${hop} ms · STFT 频点间隔 ${fmt(fs/transformSize,2)} Hz`,
        '采样率 1 kHz。窗内含脉冲外的零样本时，亮带可以延伸到包络边缘外。换窗长时，色标、步长和频点间隔固定。');
    }
  };

  function chirpPowerColor(power) {
    const level = Math.min(1,power);
    const red = Math.round(18+229*level);
    const green = Math.round(44+177*level);
    const blue = Math.round(61+85*level);
    return `rgb(${red},${green},${blue})`;
  }
