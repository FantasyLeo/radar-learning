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
