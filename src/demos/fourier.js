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
