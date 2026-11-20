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
