(() => {
'use strict';
  const mint = '#94e6c2', gold = '#ffbd74', blue = '#a6ccff'
  const tau = Math.PI * 2
  const series = (count, callback) => Array.from({ length: count }, (_, index) => callback(index))
  const fmt = (v, places = 2) => Number(v.toFixed(places)).toString()
  const slider = (key, label, min, max, step, initial, unit = '') => ({ key, label, min, max, step, initial, unit })
  const menu = (key, label, entries, initial = entries[0][0]) => ({ key, label, entries, initial })
  function chart({title, xUnit, yUnit, xMin, xMax, yMin, yMax, lines = [], dots = [], extra = () => '', legend = '', inspect, heatRows, heatUnit = '线性幅度', square = false, captionHelp = ''}) {
    const top = 25, bottom = 133
    const left = square ? 133 : 46, right = square ? left + bottom - top : 329
    const sx = v => left + (v - xMin) / (xMax - xMin) * (right - left)
    const sy = v => bottom - (v - yMin) / (yMax - yMin) * (bottom - top)
    const ticks = series(5, i => {
      const x = xMin + i * (xMax - xMin) / 4, y = yMin + i * (yMax - yMin) / 4
      return `<path class="cd-grid" d="M${sx(x)} ${top}V${bottom} M${left} ${sy(y)}H${right}"/><text x="${sx(x)}" y="${bottom + 13}" text-anchor="middle">${fmt(x)}</text><text x="${left-4}" y="${sy(y)+3}" text-anchor="end">${fmt(y)}</text>`
    }).join('')
    const traces = lines.map(({points, color = mint, dashed = false, pointsOnly = false}) => {
      if (pointsOnly) return points.map(([x,y]) => `<circle cx="${sx(x)}" cy="${sy(y)}" r="3" fill="${color}"/>`).join('')
      let next = 'M'
      const path = points.map(([x,y]) => {
        if (y === null) {next = 'M'; return ''}
        const point = `${next}${sx(x).toFixed(2)} ${sy(y).toFixed(2)}`
        next = 'L'
        return point
      }).join(' ')
      return `<path fill="none" stroke="${color}" ${dashed ? 'stroke-dasharray="4 3"' : ''} stroke-width="1.6" d="${path}"/>`
    }).join('')
    const marks = dots.map(([x,y]) => `<circle cx="${sx(x)}" cy="${sy(y)}" r="3.8" fill="${gold}" stroke="#15363e"/>`).join('')
    const targets = inspect ? inspect.points.map(({x,y,value,reading},i,points) => {
      const data = `class="cd-pick" data-demo-key="${inspect.key}" data-demo-value="${value}" data-demo-reading="${reading}"`;
      if (!inspect.columns) return `<circle cx="${sx(x)}" cy="${sy(y)}" r="2" fill="#c6dbd6" opacity=".55"/>
        <circle ${data} cx="${sx(x)}" cy="${sy(y)}" r="8"/>`;
      const start = i === 0 ? left : sx((points[i-1].x + x)/2);
      const end = i === points.length - 1 ? right : sx((points[i+1].x + x)/2);
      return `<rect ${data} x="${start}" y="${top}" width="${end-start}" height="${bottom-top}"/>`;
    }).join('') : '';
    const readings = lines.map(({name,points}) => ({name:name || title,points}));
    if (dots.length && !heatRows && !inspect) readings.push({name:'标记点',points:dots});
    const reader = inspect ? '' : PlotReader.controls({
      xLabel:xUnit, yLabel:yUnit, series:heatRows || readings,
      zLabel:heatRows ? heatUnit : undefined,
      bounds:{left,right,top,bottom,xMin,xMax,yMin,yMax}
    });
    return `<figure><figcaption>${title} ${captionHelp}</figcaption><svg class="cd-chart" viewBox="0 0 350 166" role="img" aria-label="${title}，横轴${xUnit}，纵轴${yUnit}"><text x="${left}" y="13">${yUnit}</text>${ticks}${extra(sx,sy)}${traces}${marks}${targets}<text x="${right}" y="163" text-anchor="end">${xUnit}</text></svg>${legend ? `<div class="cd-legend">${legend}</div>` : ''}${reader}</figure>`
  }
  function result(figures, reading, note) {
    return `<div class="cd-figures">${figures}</div><div class="cd-readout" role="status">${reading}</div><div class="cd-note">${note}</div>`
  }
  function frequencyCoefficients(iq, fs, size, hann = false) {
    const window = iq.map((_, n) => hann ? .5 - .5 * Math.cos(tau * n / (iq.length - 1)) : 1)
    const scale = window.reduce((a,b) => a+b,0)
    return series(size, k => {
      const bin = k - Math.floor(size / 2)
      let real = 0, imaginary = 0
      iq.forEach(([i,q],n) => {
        const angle = -tau * bin * n / size, c = Math.cos(angle), s = Math.sin(angle)
        real += window[n] * (i*c - q*s)
        imaginary += window[n] * (i*s + q*c)
      })
      return [bin * fs / size, real / scale, imaginary / scale]
    })
  }
  function spectrum(iq, fs, size, hann = false) {
    return frequencyCoefficients(iq, fs, size, hann).map(([frequency, real, imaginary]) =>
      [frequency, Math.hypot(real, imaginary)])
  }
  function spectralPhase(real, imaginary) {
    return Math.hypot(real, imaginary) < 1e-9 ? null : Math.atan2(imaginary, real) * 180 / Math.PI
  }
  function wave(f, n, fs, phase) { return tau * f * n / fs + phase * Math.PI / 180 }
  const sampling = {
    title:'采样、加窗与补零',
    task:'将音调拨到 600 Hz 看频谱折返。再选择双音，分别增加记录长度与补零倍数，观察峰之间的谷。',
    controls:[slider('f','第一音调',100,800,5,400,'Hz'),menu('second','输入模型',[[0,'单一复音'],[1,'双音，间隔 36 Hz']]),menu('count','真实采样数',[[16,'16 点'],[32,'32 点'],[64,'64 点']],32),menu('window','时间窗',[[0,'矩形窗'],[1,'Hann 窗']]),menu('pad','变换长度',[[1,'与记录等长'],[4,'4 倍补零'],[8,'8 倍补零']])],
    draw(p){
      const fs=1000,n=p.count,m=n*p.pad
      const iq=series(n,k=>[Math.cos(wave(p.f,k,fs,0))+p.second*.8*Math.cos(wave(p.f+36,k,fs,0)),Math.sin(wave(p.f,k,fs,0))+p.second*.8*Math.sin(wave(p.f+36,k,fs,0))])
      const spec=spectrum(iq,fs,m,p.window)
      const folded=((p.f+500)%1000)-500
      const peak=spec.reduce((a,b)=>a[1]>b[1]?a:b)
      return result(chart({title:'复样本的有符号频谱',xUnit:'频率（Hz）',yUnit:'幅度（按窗增益归一化）',xMin:-500,xMax:500,yMin:0,yMax:Math.max(1.05,...spec.map(s=>s[1]*1.05)),lines:[{points:spec}],dots:[peak]}),`第一音调折返位置 ${folded} Hz · 实测最高谱线 ${fmt(peak[0])} Hz · 实际时长 ${n} ms · 频点间隔 ${fmt(fs/m)} Hz`,'分析带为 [−500, 500) Hz。图中连续折线连接有限个 DFT 频点。延长记录会改变观测到的波形，补零只改变频率轴上的取样间隔。')
    }
  }
  const correlation={
    title:'模板在样本序列中滑动',
    task:'先改变回波位置，再移动模板，让当前相关值达到最大。比较数组下标与时间滞后。',
    controls:[slider('delay','回波延迟',0,12,1,5,'点'),slider('lag','当前模板滞后',0,12,1,3,'点')],
    draw(p){
      const pulse=[1,-1,1,1,-1], receive=series(17,n=>pulse[n-p.delay]||0)
      const correlations=series(13,k=>[k,pulse.reduce((sum,a,i)=>sum+a*receive[i+k],0)])
      const a=chart({title:'接收序列与当前模板',xUnit:'样本下标',yUnit:'归一化振幅',xMin:0,xMax:16,yMin:-1.2,yMax:1.2,lines:[{name:'接收序列',points:receive.map((v,n)=>[n,v])},{name:'模板',points:series(17,n=>[n,pulse[n-p.lag]||0]),color:gold,dashed:true}],legend:'绿线 接收序列 · 橙虚线 滑动模板'})
      const b=chart({title:'各个滞后的相关值',xUnit:'滞后（样本）',yUnit:'相关值',xMin:0,xMax:12,yMin:-3,yMax:5,lines:[{points:correlations}],dots:[correlations[p.lag]]})
      return result(a+b,`当前相关值 ${correlations[p.lag][1]} · 相关峰滞后 ${p.delay} 点 · 完整线性卷积峰下标 ${p.delay+pulse.length-1}`,'每个滞后把模板与接收记录对齐，逐点乘积后求和。本例用实数模板。长度为 5 的反转模板作卷积时，输出峰下标还包含 4 点偏移。')
    }
  }
  const iqView = {
    title: '从 I/Q 样本读频率',
    task: '先读 +125 Hz、初相 0° 的第 0、1、2 个样本。只把初相调到 90°，比较时域波形、包络、幅度谱和相位谱。',
    intro: () => `<p class="cd-intro">${Teaching.term('复音频率')}是${Teaching.term('复正弦信号')}（complex sinusoid）的频率 f。在 I/Q 图上可以读成箭头每秒转过的圈数。正值逆时针，负值顺时针。频谱把整段记录与各个${Teaching.term('频点')}比较，纵轴显示归一化的 ${Teaching.term('DFT 幅度')}。先读最高${Teaching.term('谱峰')}的频率和幅度。</p>`,
    controls: [
      slider('f','复音频率',-400,400,25,125,'Hz'),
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
        return {n, time:n * 1000 / fs, i, q, phase, amplitude:Math.hypot(i,q)};
      });
      const iq = samples.map(({i,q}) => [i,q]);
      const coefficients = frequencyCoefficients(iq, fs, count);
      const spec = coefficients.map(([frequency, i, q]) => [frequency, Math.hypot(i,q)]);
      const phases = coefficients.map(([frequency, i, q]) => [frequency, spectralPhase(i,q)]);
      const peak = spec.reduce((a,b) => a[1] >= b[1] ? a : b);
      const current = samples[p.sample];
      const bin = spec.find(([frequency]) => frequency === p.bin);
      const selectedPhase = phases.find(([frequency]) => frequency === p.bin);
      const phaseReading = phase => phase === null ? '相位无有效读数' : `相位 ${fmt(phase)}°`;
      const sampleReading = s => `样本 ${s.n} · ${s.time} ms · I=${fmt(s.i,4)} · Q=${fmt(s.q,4)} · 模 ${fmt(s.amplitude,4)} · 瞬时相位 ${fmt(s.phase)}°`;
      const binReading = ([frequency, amplitude], phase) => `频点 ${frequency} Hz · 幅度 ${fmt(amplitude,6)} · ${phaseReading(phase)}`;
      const binInspection = {key:'bin',columns:true,points:spec.map((pair,index) => ({
        x:pair[0], value:pair[0], reading:binReading(pair,phases[index][1])
      }))};

      const time = chart({
        title:'I/Q 时域波形与包络', xUnit:'时间（ms）', yUnit:'归一化振幅',
        xMin:0, xMax:39, yMin:-1.1, yMax:1.1,
        lines:[
          {points:samples.map(s => [s.time,s.i])},
          {points:samples.map(s => [s.time,s.q]),color:gold},
          {points:samples.map(s => [s.time,s.amplitude]),color:blue,dashed:true}
        ],
        dots:[[current.time,current.i],[current.time,current.q]],
        legend:'绿线 I · 橙线 Q · 蓝虚线为包络 |I + jQ|。',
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
        title:'幅度谱', xUnit:'基带频率（Hz）', yUnit:'归一化幅度',
        captionHelp:Teaching.term('DFT 幅度','幅度说明'),
        xMin:-500, xMax:500, yMin:0, yMax:1.05,
        lines:[{points:spec}],
        dots:[bin],
        extra:(x,y) => `<circle cx="${x(peak[0])}" cy="${y(peak[1])}" r="6" fill="none" stroke="#e6f4ef" stroke-width="1.5"/>`,
        legend:'白圈标出最高谱峰，橙点是当前选择。线条连接实际计算的频点。',
        inspect:binInspection
      });
      const phase = chart({
        title:'相位谱', xUnit:'基带频率（Hz）', yUnit:'频点相位（°）',
        xMin:-500, xMax:500, yMin:-180, yMax:180,
        lines:[{points:phases.filter(([, angle]) => angle !== null),pointsOnly:true}],
        dots:selectedPhase[1] === null ? [] : [selectedPhase],
        legend:'只绘制有可读幅度的频点。相位按一整圈重复。',
        inspect:binInspection
      });
      const readings = `<span>${sampleReading(current)}</span><span>选中${binReading(bin,selectedPhase[1])}</span>
        <span>最高谱峰 ${peak[0]} Hz · 幅度 ${fmt(peak[1],6)}</span>`;
      const output = result(time+plane+freq+phase,readings,'每隔 1 ms 取一个复样本，共 40 点。可点图选点，也可用滑块配合方向键。');
      const sampleRows = samples.map(s => [s.n,s.time,fmt(s.i,6),fmt(s.q,6),fmt(s.amplitude,6),fmt(s.phase)]);
      const frequencyRows = spec.map(([frequency,amplitude],index) => [frequency,fmt(amplitude,8),phases[index][1] === null ? '—' : fmt(phases[index][1])]);
      return output + observationTable('查看采样点表',['编号','时间（ms）','I','Q','幅度','瞬时相位（°）'],sampleRows)
        + observationTable('查看频点表',['基带频率（Hz）','归一化幅度','频点相位（°）'],frequencyRows);
    }
  };

  function observationTable(label, headings, rows) {
    const head = headings.map(text => `<th scope="col">${text}</th>`).join('');
    const body = rows.map(row => `<tr>${row.map(value => `<td>${value}</td>`).join('')}</tr>`).join('');
    return `<details class="cd-data" data-demo-detail="${label}"><summary>${label}</summary>
      <div class="cd-table"><table aria-label="${label}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div></details>`;
  }
  const echo={
    title:'把往返传播放到距离尺和接收窗上',
    task:'先比较 150 m 与 300 m 的往返时间。再把接收窗向后移，观察回波从完整到截断。',
    controls:[slider('range','反射点距离',15,450,15,150,'m'),slider('gate','开始接收时刻',0,3.5,.1,.5,'μs')],
    draw(p){
      const delay=p.range/150, width=.4,end=p.gate+1.5
      const overlap=Math.max(0,Math.min(delay+width,end)-Math.max(delay,p.gate))
      const pulse=(start,stop,height)=>[[0,0],[start,0],[start,height],[stop,height],[stop,0],[5,0]]
      const traces=[{name:'发射',points:pulse(0,width,.9),color:blue},{name:'理想回波',points:pulse(delay,delay+width,.65),color:gold,dashed:true}]
      if(overlap>.000001) traces.push({name:'窗内回波',points:pulse(Math.max(delay,p.gate),Math.min(delay+width,end),.4)})
      const times=chart({title:'发射、理想回波和实际接收',xUnit:'自发射开始的时间（μs）',yUnit:'示意幅度',xMin:0,xMax:5,yMin:0,yMax:1,lines:traces,extra:(x,y)=>`<rect x="${x(p.gate)}" y="${y(1)}" width="${x(end)-x(p.gate)}" height="${y(0)-y(1)}" fill="#417a68" opacity=".3"/>`,legend:'蓝线 发射 · 橙线 理想回波 · 绿线 收到的回波 · 阴影 接收窗'})
      const distance=`<figure><figcaption>单程距离尺 · 去程与回程</figcaption><div class="cd-ruler" data-play="false" style="--cd-distance:${p.range/450*100}%;--cd-time:${p.range/150}s"><i class="cd-target" style="left:${p.range/450*100}%"></i><i class="cd-packet"></i></div><div class="cd-legend">左端 0 m · 中点 225 m · 右端 450 m<br>橙标为反射点，绿色光点往返一次代表一个传播周期。</div><div class="cd-legend"><button type="button" data-play-echo aria-pressed="false">播放慢动作</button></div></figure>`
      const received = overlap < 1e-6 ? '未收到回波'
        : width - overlap < 1e-6 ? '完整接收' : '回波被截断'
      return result(distance+times,
        `往返时延 ${fmt(delay)} μs · 接收窗 ${fmt(p.gate)}–${fmt(end)} μs · 接收窗内回波时长 ${fmt(overlap)} μs / ${width} μs · ${received}`,
        '传播速度取 3 × 10⁸ m/s。读取时间图的横轴即可核对时延。曲线高度用于辨认波形，慢动作动画用于观察传播方向。')
    }
  }
  function cartData(p) {
    const bins=24,pulses=16
    const data = series(pulses,m=>series(bins,r=>{
      let i=0,q=0
      ;[[7,2,1],[16,-3,.6]].forEach(([pos,bin,amp])=>{
        const env = amp*Math.exp(-((r-pos)**2)/1.7)
        const phase = tau*(bin*m/pulses+p.channel*(pos===7?.08:-.13))
        i += env*Math.cos(phase)
        q += env*Math.sin(phase)
      })
      return [i,q]
    }))
    return data
  }
  const cube={
    title:'从一帧复样本切出距离和慢时间',
    task:'在距离单元 7 和 16 之间切换，核对两处峰对应的慢时间频率。更换通道，观察相位。',
    controls:[slider('range','查看的距离单元',0,23,1,7),slider('pulse','查看的脉冲',0,15,1,0),slider('channel','接收通道',0,2,1,0)],
    draw(p){
      const data=cartData(p)
      const profile=data[p.pulse].map(([i,q],r)=>[r,Math.hypot(i,q)])
      const slow=data.map(row=>row[p.range])
      const specs=series(24,r=>spectrum(data.map(row=>row[r]),16,16))
      const peak=specs[p.range].reduce((a,b)=>a[1]>b[1]?a:b)
      const heatRows=specs[0].map(([f],k)=>({name:`慢时间频率 ${f} Hz`,coordinate:f,points:specs.map((s,r)=>[r,s[k][1]])}))
      const heat=chart({title:'距离–多普勒幅度图',xUnit:'距离（m）',yUnit:'慢时间频率（Hz）',xMin:-.5,xMax:23.5,yMin:-8.5,yMax:7.5,heatRows,extra:(x,y)=>specs.map((spec,r)=>spec.map(([f,a])=>{
        const shade=Math.round(Math.min(1,a)*190)
        return `<rect x="${x(r-.5)}" y="${y(f+.5)}" width="${x(1)-x(0)+.1}" height="${y(0)-y(1)+.1}" fill="rgb(${18+shade},${52+shade},${62+Math.round(shade*.5)})"/>`
      }).join('')).join(''),dots:[[p.range,peak[0]]],legend:'色标为线性幅度，暗色 0，亮色 1；橙点为所选距离的谱峰。'})
      const fast=chart({title:`第 ${p.pulse} 个脉冲的距离剖面`,xUnit:'距离（m）',yUnit:'相对幅度',xMin:0,xMax:23,yMin:0,yMax:1.05,lines:[{points:profile}],dots:[profile[p.range]]})
      const phase=chart({title:`距离单元 ${p.range} 的慢时间切片`,xUnit:'脉冲下标',yUnit:'复分量',xMin:0,xMax:15,yMin:-1,yMax:1,lines:[0,1].map(idx=>({name:idx?'Q':'I',points:slow.map((sample,m)=>[m,sample[idx]]),color:idx?gold:mint})),legend:'绿线 I · 橙线 Q'})
      return result(fast+phase+heat,`所选样本 I = ${fmt(slow[p.pulse][0],3)}，Q = ${fmt(slow[p.pulse][1],3)} · ${peak[1]<.01?'该单元回波幅度过低，频率读数缺乏意义':`慢时间谱峰 ${peak[0]} Hz`}`,'教学数据从距离压缩后开始，每格 1 m，每秒重复 16 次；两个反射体位于 7 m 和 16 m。每个距离单元的 16 个复数样本参与慢时间变换。')
    }
  }
  function noisePair(seed){
    let state=seed
    const uniform=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return (state+.5)/4294967296}
    return ()=>{
      const radius=Math.sqrt(-Math.log(uniform())), angle=tau*uniform()
      return [radius*Math.cos(angle),radius*Math.sin(angle)]
    }
  }
  const detection={
    title:'用独立试验估计 ROC',
    task:'调高功率门限，观察虚警数和检出数同时怎样变化。固定门限，增加样本量，再比较比例。',
    controls:[slider('snr','输入信噪比',-8,12,1,2,'dB'),slider('threshold','功率门限',.25,8,.25,2.5),menu('n','每种假设的试验数',[[128,'128'],[512,'512'],[2048,'2048']],512)],
    draw(p){
      const noise=noisePair(9237),amp=10**(p.snr/20)
      const h0=[],h1=[]
      for(let i=0;i<p.n;i++){
        const [i0,q0]=noise(),[i1,q1]=noise()
        h0.push(i0*i0+q0*q0)
        h1.push((i1+amp)**2+q1*q1)
      }
      const count=(arr,t)=>arr.reduce((n,v)=>n+(v>t),0)
      const fa=count(h0,p.threshold),hit=count(h1,p.threshold)
      const max=Math.max(...h0,...h1)+.001
      const points=series(81,i=>{const threshold=max*(1-i/80)**2;return [count(h0,threshold)/p.n,count(h1,threshold)/p.n]})
      const roc=chart({title:'接收机工作特性（ROC）',xUnit:'虚警概率',yUnit:'检出概率',xMin:0,xMax:1,yMin:0,yMax:1,lines:[{name:'随机猜测基线',points:[[0,0],[1,1]],color:blue,dashed:true},{name:'扫门限 ROC',points}],dots:[[fa/p.n,hit/p.n]],legend:'绿线 扫门限所得 ROC · 橙点 当前门限 · 虚线 随机猜测基线'})
      return result(roc,`纯噪声虚警 ${fa} / ${p.n}（${fmt(fa/p.n*100,1)}%） · 有反射检出 ${hit} / ${p.n}（${fmt(hit/p.n*100,1)}%）`,'每种假设独立生成归一化复高斯噪声，平均功率为 1。有目标组叠加给定幅度的实常量。固定随机种子便于比较；零次虚警仍可能来自有限样本。')
    }
  }
  const monopulse={
    title:'小车方位的和差曲线与盲测',
    task:'先将反射点置于正前方和左右对称位置。再只改右通道增益，观察标定角的偏移。',
    controls:[slider('angle','试验台参考方位',-40,40,1,6,'°'),slider('gain','右通道增益偏差',-3,3,.25,0,'dB')],
    draw(p){
      const response=(a,g)=>{
        const left=Math.exp(-.5*((a+8)/12)**2),right=10**(g/20)*Math.exp(-.5*((a-8)/12)**2)
        return {sum:right+left,diff:right-left,ratio:(right-left)/(right+left)}
      }
      const curve=series(31,k=>{const a=k-15;return [a,response(a,0).ratio]})
      const obs=response(p.angle,p.gain)
      let estimate
      if(obs.sum>.2 && obs.ratio>=curve[0][1] && obs.ratio<=curve.at(-1)[1]){
        const hi=Math.max(1,curve.findIndex(v=>v[1]>=obs.ratio)),[xa,ya]=curve[hi-1],[xb,yb]=curve[hi]
        estimate=xa+(obs.ratio-ya)/(yb-ya)*(xb-xa)
      }
      const beams=chart({title:'同时接收的和、差通道',xUnit:'参考方位（°）',yUnit:'相对复幅度的实部',xMin:-40,xMax:40,yMin:-1.55,yMax:2.25,lines:['sum','diff'].map((k,i)=>({name:i?'差通道':'和通道',points:series(81,j=>[j-40,response(j-40,p.gain)[k]]),color:i?gold:mint})),legend:'绿线 和通道 · 橙线 差通道；本例用同相实数接收响应。'})
      const ratio=chart({title:'无增益偏差的中心标定曲线',xUnit:'参考方位（°）',yUnit:'差／和（无量纲）',xMin:-40,xMax:40,yMin:-1,yMax:1,lines:[{points:curve}],dots:[[p.angle,obs.ratio]],legend:'绿线 标定范围 −15° 至 +15° · 橙点 当前试验读数'})
      return result(beams+ratio,`和 ${fmt(obs.sum,3)} · 差 ${fmt(obs.diff,3)} · 比值 ${fmt(obs.ratio,3)} · ${estimate===undefined?'和通道过弱或比值超域，估角无效':`标定反查角 ${fmt(estimate)}°`}`,'两条左右偏置的高斯接收响应在同一时刻取样，归一化差值采用右减左。用理想状态下的角度–比值表线性反查；中心范围外或失配时，这个结果可能偏离尺量方位。')
    }
  }
  const dft={
    title:'手算四点 DFT',
    task:'把序列循环右移一个样本，并排比较时域样本、幅度谱和相位谱。',
    controls:[slider('shift','循环右移',0,3,1,0,'点'),slider('k','计算的频点编号',0,3,1,1)],
    draw(p){
      const base=[1,0,-1,0], samples=series(4,n=>base[(n-p.shift+4)%4])
      const terms=(n,k)=>[samples[n]*Math.cos(-tau*k*n/4),samples[n]*Math.sin(-tau*k*n/4)]
      const transform=series(4,k=>series(4,n=>terms(n,k)).reduce(([re,im],[a,b])=>[re+a,im+b],[0,0]))
      const point=transform[p.k]
      const frequency = k => k < 2 ? k : k - 4
      const powers = [2,3,0,1].map(k => [frequency(k),Math.hypot(...transform[k])])
      const phases = [2,3,0,1].map(k => [frequency(k),spectralPhase(...transform[k])])
        .filter(([, angle]) => angle !== null)
      const frequencyHz = frequency(p.k)
      const selectedPhase = phases.find(([hz]) => hz === frequencyHz)
      const sequence=chart({title:'有限长输入序列',xUnit:'样本编号',yUnit:'样本值',xMin:0,xMax:3,yMin:-1,yMax:1,lines:[{points:samples.map((a,n)=>[n,a])}],dots:samples.map((a,n)=>[n,a])})
      const bins=chart({title:'幅度谱（未缩放）',xUnit:'频率（Hz）',yUnit:'DFT 幅度',xMin:-2,xMax:2,yMin:0,yMax:2.2,lines:[{points:powers,pointsOnly:true}],dots:[powers.find(([hz]) => hz === frequencyHz)]})
      const phase=chart({title:'相位谱',xUnit:'频率（Hz）',yUnit:'频点相位（°）',xMin:-2,xMax:2,yMin:-180,yMax:180,lines:[{points:phases,pointsOnly:true}],dots:selectedPhase ? [selectedPhase] : [],legend:'系数为零的频点留空。'})
      const contributions=series(4,n=>{const [a,b]=terms(n,p.k);return `(${fmt(a)}, ${fmt(b)})`}).join(' + ')
      const reading=`<span>X[${p.k}] 各项的（实部，虚部）相加　${contributions} = (${fmt(point[0])}, ${fmt(point[1])})</span><span>所选频点 ${frequencyHz} Hz · 幅度 ${fmt(Math.hypot(...point))} · ${selectedPhase ? `相位 ${fmt(selectedPhase[1])}°` : '相位无有效读数'}</span>`
      return result(sequence+bins+phase,reading,'正变换的旋转参考取负号。每秒采 4 点时，编号 0、1、2、3 分别表示 0、1、−2、−1 Hz。逆变换将四个频点乘正向旋转参考、求和后除以 4。')
    }
  }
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
  const pathPower={
    title:'距离变化时的回波功率账本',
    task:'将距离从 150 m 改为 300 m，先预测复幅度与接收功率各自变为多少。再单独改变散射截面。',
    controls:[slider('r','反射体距离',75,450,15,150,'m'),slider('rcs','相对散射截面',.25,2,.25,1,'倍')],
    draw(p){
      const pow=(r)=>p.rcs*(150/r)**4
      const amp=Math.sqrt(pow(p.r))
      const plot=chart({title:'理想点反射体的相对接收功率',xUnit:'距离（m）',yUnit:'相对功率（dB）',xMin:75,xMax:450,yMin:-26,yMax:16,lines:[{points:series(126,n=>[75+3*n,10*Math.log10(pow(75+3*n))])}],dots:[[p.r,10*Math.log10(pow(p.r))]]})
      return result(plot,`参考功率的 ${fmt(pow(p.r),4)} 倍（${fmt(10*Math.log10(pow(p.r)))} dB） · 复幅度模为参考值的 ${fmt(amp,4)} 倍`,'参考条件为 150 m、单位相对散射截面。固定波长、天线和损耗，自由空间单基地远场传播中，功率经过往返扩散后按距离四次方反比变化。')
    }
  }
  const recorder={
    title:'一帧原始记录有多少字节',
    task:'增大真实采样数或通道数，再改变更新率。用每帧字节数和帧周期估算设备所需的吞吐。',
    controls:[menu('fast','每脉冲快时间采样',[[64,'64 点'],[128,'128 点'],[256,'256 点'],[512,'512 点']],128),menu('slow','每帧发射次数',[[16,'16 次'],[32,'32 次'],[64,'64 次']],32),menu('channels','接收通道数',[[1,'1'],[2,'2'],[4,'4'],[8,'8']],2),slider('rate','每秒记录帧数',1,30,1,10,'帧/s'),slider('link','允许的数据吞吐',1,32,1,5,'MB/s')],
    draw(p){
      const bytes=p.fast*p.slow*p.channels*4
      const data=series(30,i=>[i+1,bytes*(i+1)/1e6])
      const demand=bytes*p.rate/1e6
      return result(chart({title:'理想原始数据流',xUnit:'记录帧率（帧/s）',yUnit:'十进制 MB/s',xMin:1,xMax:30,yMin:0,yMax:Math.ceil(Math.max(p.link,data[29][1])*1.08),lines:[{name:'原始样本',points:data},{name:'接口预算',points:[[1,p.link],[30,p.link]],color:gold,dashed:true}],dots:[[p.rate,demand]],legend:'绿线 原始样本数据率 · 橙虚线 给定接口预算'}),`每帧 ${bytes.toLocaleString('zh-CN')} B · 理想数据率 ${fmt(demand,3)} MB/s · 吞吐余量 ${fmt(p.link-demand,3)} MB/s · 帧周期 ${fmt(1000/p.rate,1)} ms`,'每个复样本含 I 和 Q 两个 16 位整数，共 4 字节。每 MB 取 1 000 000 B。实际采集还应计入包头、时间戳、传输间隙和写盘开销。')
    }
  }
  const unpack={
    title:'同一段字节，三种读法',
    task:'从默认的 I/Q 小端格式开始。每次只改一个字段，观察错误如何影响频谱和功率。',
    controls:[menu('swap','文件中分量排列',[[0,'I 后接 Q'],[1,'Q 后接 I']]),menu('big','16 位整数端序',[[0,'小端'],[1,'大端']])],
    draw(p){
      const fs=32,n=16,bytes=new DataView(new ArrayBuffer(4*n))
      for(let k=0;k<n;k++){
        bytes.setInt16(k*4,Math.round(1000*Math.cos(tau*4*k/fs)),true)
        bytes.setInt16(k*4+2,Math.round(1000*Math.sin(tau*4*k/fs)),true)
      }
      const iq=series(n,k=>{const a=bytes.getInt16(k*4,!p.big),b=bytes.getInt16(k*4+2,!p.big);return p.swap?[b,a]:[a,b]})
      const spec=spectrum(iq,fs,n), max=spec.reduce((a,b)=>a[1]>b[1]?a:b)
      const hex=series(8,k=>bytes.getUint8(k).toString(16).padStart(2,'0')).join(' ')
      return result(chart({title:'解码后的有符号幅度谱',xUnit:'频率（Hz）',yUnit:'幅度（ADC 计数）',xMin:-16,xMax:16,yMin:0,yMax:Math.ceil(max[1]*1.05),lines:[{points:spec}],dots:[max]}),`前 8 字节 ${hex} · 首点 I = ${iq[0][0]}，Q = ${iq[0][1]} · 最高幅度谱线 ${max[0]} Hz`,'测试源为 +4 Hz 复音，每秒采 32 点。写入格式固定为小端有符号 16 位 I/Q，16 点共 64 字节。调整控件只改变读取方式。')
    }
  }
  const movingChirp={
    title:'运动小车的扫频间相位',
    task:'停车时先读出差拍频率，再沿远离方向缓慢加速。比较只看一次扫频与同时观察一串扫频时的结果。',
    controls:[slider('r','参考距离',1,12,.5,6,'m'),slider('speed','径向速度（远离为正）',-3,3,.25,0,'m/s'),slider('slope','扫频斜率',1,8,.5,2,'MHz/μs')],
    draw(p){
      const wavelength=.0125, repetition=.0005, doppler=2*p.speed/wavelength
      const beat=p.slope*1e12*2*p.r/3e8+doppler
      const stationaryRange=beat*3e8/(2*p.slope*1e12)
      const phase=series(16,k=>[k,Math.cos(tau*doppler*k*repetition)])
      const quadrature=series(16,k=>[k,Math.sin(tau*doppler*k*repetition)])
      const chartIq=chart({title:'同一快时间位置的跨扫频样本',xUnit:'扫频下标',yUnit:'归一化复分量',xMin:0,xMax:15,yMin:-1,yMax:1,lines:[{name:'I',points:phase},{name:'Q',points:quadrature,color:gold}],legend:'绿线 I · 橙线 Q'})
      return result(chartIq,`单次差拍 ${fmt(beat/1000,3)} kHz · 慢时间频率 ${fmt(doppler)} Hz · 套用静止测距关系的偏差 ${fmt((stationaryRange-p.r)*100,2)} cm`,'取波长 1.25 cm，扫频周期 0.5 ms。采用发射乘接收共轭的去斜约定。短观测内忽略距离迁移，一阶模型把时延乘斜率与运动频移相加。')
    }
  }
  const arrayIndex={
    title:'把发射时刻和虚拟阵元逐项配对',
    task:'每次选择一个发射及接收端口，核对时间标签与虚拟坐标。将发射间距从 2 个单位改为 1，寻找重复坐标。',
    controls:[slider('tx','发射端口编号',0,1,1,0),slider('rx','接收端口编号',0,1,1,0),menu('spacing','发射间距',[[2,'2 个单位'],[1,'1 个单位']]),slider('v','径向速度（远离为正）',-2,2,.25,0,'m/s')],
    draw(p){
      const coords=series(4,k=>[Math.floor(k/2)*p.spacing+k%2,k]),selected=2*p.tx+p.rx
      const phaseOffset=p.tx*.0005*2*p.v/.0125*360
      const marks=coords.map(([r,k])=>`通道 ${k} → ${r}`).join('，')
      const mapping=chart({title:'物理收发组合对应的虚拟位置',xUnit:'虚拟位置（半波长）',yUnit:'组合编号',xMin:0,xMax:4,yMin:0,yMax:4,lines:[{points:coords,color:blue,dashed:true}],dots:[coords[selected]],legend:'橙点为所选组合。相同横坐标表示两组端口具有相同空间相位中心坐标和。'})
      return result(mapping,`发射时刻 ${p.tx*.5} ms · 组合编号 ${selected} · 虚拟位置 ${coords[selected][0]} 个半波长 · 时分观测引入的运动相位 ${fmt(phaseOffset,1)}°`,`${marks}。接收端口相隔半个波长，虚拟坐标取窄带远场模型中的收发坐标之和，以第一个发射时刻为相位基准，沿用远离为正的去斜观测。`)
    }
  }
  const byLesson={
    A1:echo, A2:iqView, A3:dft, A4:sampling, A5:correlation,
    B1:echo, B2:pathPower, B3:correlation, B4:echo,
    C1:unpack, C2:cube, C3:detection, C4:detection, C5:cube,
    D1:cube, D2:monopulse, D3:movingChirp, D4:arrayIndex,
    E1:recorder, E2:recorder, E3:unpack, E4:detection,
    F1:unpack, F2:recorder
  }
  const supplements={A4:chirpViews}
  function mountPanel(definition,element,onChange) {
    if(!definition||!element)return
    const panel=document.createElement('section')
    panel.className='course-demo'
    panel.setAttribute('aria-label',definition.title)
    const state=Object.fromEntries(definition.controls.map(c=>[c.key,c.initial]))
    const fields=definition.controls.map(control=>{
      if(control.entries){
        return `<label><span>${control.label}</span><select data-key="${control.key}">${control.entries.map(([value,text])=>`<option value="${value}" ${value===control.initial?'selected':''}>${text}</option>`).join('')}</select></label>`
      }
      return `<label><span>${control.label}<output data-value="${control.key}">${control.initial} ${control.unit}</output></span><input type="range" data-key="${control.key}" min="${control.min}" max="${control.max}" step="${control.step}" value="${control.initial}" aria-label="${control.label}${control.unit?`（${control.unit}）`:''}"></label>`
    }).join('')
    panel.innerHTML=`<h3>${definition.title}</h3>${definition.intro?.() || ''}<p class="cd-task">${definition.task}</p><div class="cd-controls">${fields}</div>
      <div class="cd-stage"></div>`
    const stage=panel.querySelector('.cd-stage')
    let playing=false
    function updatePlayback(){
      const button=stage.querySelector('[data-play-echo]')
      if(!button)return
      button.setAttribute('aria-pressed',String(playing))
      button.textContent=playing?'暂停慢动作':'播放慢动作'
      stage.querySelector('.cd-ruler').dataset.play=String(playing)
    }
    function draw(){
      const expanded = new Set(Array.from(stage.querySelectorAll('[data-demo-detail][open]'), detail => detail.dataset.demoDetail))
      stage.innerHTML=definition.draw(state)
      for (const detail of stage.querySelectorAll('[data-demo-detail]')) detail.open=expanded.has(detail.dataset.demoDetail)
      updatePlayback()
      onChange?.(state)
    }
    function select(key,value){
      state[key]=Number(value)
      const control=definition.controls.find(c=>c.key===key)
      const output=panel.querySelector(`[data-value="${key}"]`)
      if(output)output.textContent=`${state[key]} ${control.unit}`
      draw()
    }
    panel.addEventListener('input',event=>{
      const key=event.target.dataset.key
      if(!Object.hasOwn(state,key))return
      select(key,event.target.value)
    })
    panel.addEventListener('click',event=>{
      if(event.target.closest('[data-play-echo]')){playing=!playing;updatePlayback()}
      const point=event.target.closest('[data-demo-key]')
      if(point){
        const {demoKey,demoValue}=point.dataset
        panel.querySelector(`input[data-key="${demoKey}"]`).value=demoValue
        select(demoKey,demoValue)
      }
    })
    element.replaceChildren(panel)
    draw()
  }
  globalThis.CourseDemos=Object.freeze({
    has:id=>Object.hasOwn(byLesson,id),
    title:id=>byLesson[id]?.title,
    mount:(id,element,onChange)=>mountPanel(byLesson[id],element,onChange),
    hasSupplement:id=>Object.hasOwn(supplements,id),
    mountSupplement:(id,element)=>mountPanel(supplements[id],element)
  })
})();
