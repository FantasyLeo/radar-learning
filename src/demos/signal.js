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
