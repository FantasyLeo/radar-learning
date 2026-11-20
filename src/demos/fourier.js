  const dft={
    title:'手算四点 DFT',
    task:'把序列循环右移一个样本，看被选频点的实部和虚部如何变化，再对照幅度。',
    controls:[slider('shift','循环右移',0,3,1,0,'点'),slider('k','计算的频点编号',0,3,1,1)],
    draw(p){
      const base=[1,0,-1,0], samples=series(4,n=>base[(n-p.shift+4)%4])
      const terms=(n,k)=>[samples[n]*Math.cos(-tau*k*n/4),samples[n]*Math.sin(-tau*k*n/4)]
      const transform=series(4,k=>series(4,n=>terms(n,k)).reduce(([re,im],[a,b])=>[re+a,im+b],[0,0]))
      const point=transform[p.k], powers=transform.map(([a,b],k)=>[k,Math.hypot(a,b)])
      const sequence=chart({title:'有限长输入序列',xUnit:'样本编号',yUnit:'样本值',xMin:0,xMax:3,yMin:-1,yMax:1,lines:[{points:samples.map((a,n)=>[n,a])}],dots:samples.map((a,n)=>[n,a])})
      const bins=chart({title:'正变换幅度（无缩放）',xUnit:'频点编号',yUnit:'幅度',xMin:0,xMax:3,yMin:0,yMax:2,lines:[{points:powers}],dots:[powers[p.k]]})
      const contributions=series(4,n=>{const [a,b]=terms(n,p.k);return `(${fmt(a)}, ${fmt(b)})`}).join(' + ')
      return result(sequence+bins,`X[${p.k}] 各项的（实部，虚部）相加　${contributions} = (${fmt(point[0])}, ${fmt(point[1])})`,'正变换的旋转参考取负号。每秒采 4 点时，编号 0、1、2、3 分别表示 0、1、−2、−1 Hz。逆变换将四个频点乘正向旋转参考、求和后除以 4。')
    }
  }
