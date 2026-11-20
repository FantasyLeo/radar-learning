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
