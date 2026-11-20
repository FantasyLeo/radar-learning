  const iqView = {
    title: '从 I/Q 样本读频率',
    task: '先保持 +125 Hz 与 0°，读第 0、1、2 个样本，再比较 −125 Hz 与初始相位 90° 两种变化。',
    intro: () => `<p class="cd-intro">${Teaching.term('复音频率')}是${Teaching.term('复正弦信号')}（complex sinusoid）的频率 f。在 I/Q 图上可以读成箭头每秒转过的圈数。正值逆时针，负值顺时针。频谱把整段记录与各个${Teaching.term('频点')}比较，纵轴显示归一化的 ${Teaching.term('DFT 幅度')}。先读最高${Teaching.term('谱峰')}的频率和幅度。</p>`,
    controls: [
      {...slider('f','复音频率',-400,400,25,125,'Hz'),term:'复音频率'},
      slider('phase','初始相位',-180,180,15,0,'°'),
      slider('sample','采样点',0,39,1,0,'号'),
      slider('bin','查看频点',-500,475,25,125,'Hz')
    ],
    draw(p) {
      const fs = 1000, count = 40;
      const samples = series(count, n => {
        const angle = wave(p.f, n, fs, p.phase);
        const i = Math.cos(angle), q = Math.sin(angle);
        const phase = ((p.phase + 360 * p.f * n / fs + 180) % 360 + 360) % 360 - 180;
        return {n, time:n * 1000 / fs, i, q, phase};
      });
      const iq = samples.map(({i,q}) => [i,q]);
      const spec = spectrum(iq, fs, count);
      const peak = spec.reduce((a,b) => a[1] >= b[1] ? a : b);
      const current = samples[p.sample];
      const bin = spec.find(([frequency]) => frequency === p.bin);
      const sampleReading = s => `样本 ${s.n} · ${s.time} ms · I=${fmt(s.i,4)} · Q=${fmt(s.q,4)} · 相位 ${fmt(s.phase)}°`;
      const binReading = ([frequency, amplitude]) => `频点 ${frequency} Hz · 幅度 ${fmt(amplitude,6)}`;

      const time = chart({
        title:'I/Q 随时间变化', xUnit:'时间（ms）', yUnit:'归一化振幅',
        xMin:0, xMax:39, yMin:-1, yMax:1,
        lines:[
          {points:samples.map(s => [s.time,s.i])},
          {points:samples.map(s => [s.time,s.q]),color:gold}
        ],
        dots:[[current.time,current.i],[current.time,current.q]],
        legend:'绿线 I · 橙线 Q · 两个亮点标出同一采样时刻',
        inspect:{key:'sample',columns:true,points:samples.map(s => ({
          x:s.time, value:s.n, reading:sampleReading(s)
        }))}
      });
      // A later lap can occupy exactly the same place. Keep a stable map to the
      // first sample at each position. The time chart can select any later lap.
      const positions = new Map();
      for (const s of samples) {
        const key = `${fmt(s.i,8)},${fmt(s.q,8)}`;
        if (!positions.has(key)) positions.set(key,{x:s.i,y:s.q,value:s.n,reading:sampleReading(s)});
      }
      const plane = chart({
        title:'I/Q 复平面 · 当前采样点', xUnit:'I', yUnit:'Q',
        xMin:-1.1, xMax:1.1, yMin:-1.1, yMax:1.1, square:true,
        lines:[
          {points:series(65,i => [Math.cos(tau*i/64),Math.sin(tau*i/64)]),color:blue,dashed:true},
          {points:[[0,0],[current.i,current.q]]}
        ],
        dots:[[current.i,current.q]],
        legend:'重合位置选最早的点。要选后续圈次，使用时间图或「采样点」。',
        inspect:{key:'sample',points:[...positions.values()]}
      });
      const freq = chart({
        title:'DFT 归一化幅度', xUnit:'频率（Hz）', yUnit:'归一化幅度',
        captionHelp:Teaching.term('DFT 幅度','幅度说明'),
        xMin:-500, xMax:500, yMin:0, yMax:1.05,
        lines:[{points:spec}],
        dots:[bin],
        extra:(x,y) => `<circle cx="${x(peak[0])}" cy="${y(peak[1])}" r="6" fill="none" stroke="#e6f4ef" stroke-width="1.5"/>`,
        legend:'白圈标出最高谱峰，橙点是当前选择。线条连接实际计算的频点。',
        inspect:{key:'bin',columns:true,points:spec.map(pair => ({
          x:pair[0], value:pair[0], reading:binReading(pair)
        }))}
      });
      const readings = `<span>${sampleReading(current)}</span><span>选中${binReading(bin)}</span>
        <span>最高谱峰 ${peak[0]} Hz · 幅度 ${fmt(peak[1],6)}</span>`;
      const output = result(time+plane+freq,readings,'每隔 1 ms 取一个复样本，共 40 点。可点图选点，也可用滑块配合方向键。');
      const sampleRows = samples.map(s => [s.n,s.time,fmt(s.i,6),fmt(s.q,6),fmt(s.phase)]);
      const frequencyRows = spec.map(([frequency,amplitude]) => [frequency,fmt(amplitude,8)]);
      return output + observationTable('查看采样点表',['编号','时间（ms）','I','Q','相位（°）'],sampleRows)
        + observationTable('查看频点表',['频率（Hz）','归一化幅度'],frequencyRows);
    }
  };

  function observationTable(label, headings, rows) {
    const head = headings.map(text => `<th scope="col">${text}</th>`).join('');
    const body = rows.map(row => `<tr>${row.map(value => `<td>${value}</td>`).join('')}</tr>`).join('');
    return `<details class="cd-data" data-demo-detail="${label}"><summary>${label}</summary>
      <div class="cd-table"><table aria-label="${label}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div></details>`;
  }
