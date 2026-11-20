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
