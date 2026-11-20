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
