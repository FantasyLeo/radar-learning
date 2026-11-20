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
