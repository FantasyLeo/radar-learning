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
