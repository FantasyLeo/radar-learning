/* Small, deterministic complex-sample experiments. All powers are normalized. */
(function(root) {
  const C = 3e8, TAU = 2 * Math.PI;
  const complex = n => ({re:new Float64Array(n), im:new Float64Array(n)});
  const power = z => Array.from(z.re, (x,i) => x*x+z.im[i]*z.im[i]);
  const peak = a => a.reduce((best,x,i) => x>a[best]?i:best,0);
  function rng(seed=17) {let s=seed>>>0;return ()=>{s=(1664525*s+1013904223)>>>0;return (s+.5)/4294967296};}
  function gaussian(random) {return Math.sqrt(-2*Math.log(random()))*Math.cos(TAU*random());}
  function noise(z, variance, random) {const sd=Math.sqrt(variance/2);for(let i=0;i<z.re.length;i++){z.re[i]+=sd*gaussian(random);z.im[i]+=sd*gaussian(random)}return z;}
  function chirp(t, duration, bandwidth) {if(t<0||t>=duration)return [0,0];const phase=Math.PI*bandwidth/duration*(t-duration/2)**2;return [Math.cos(phase),Math.sin(phase)];}
  function transmit(fs=40e6, duration=.8e-6, bandwidth=20e6) {const z=complex(Math.round(fs*duration));for(let i=0;i<z.re.length;i++){const q=chirp(i/fs,duration,bandwidth);z.re[i]=q[0];z.im[i]=q[1]}return z;}
  function pulseEcho(targets,{fs=40e6,duration=.8e-6,bandwidth=20e6,samples=256,carrierHz=10e9,variance=0,seed=17}={}) {
    const z=complex(samples);
    for(const t of targets){const delay=2*t.range/C;const phase=(t.phase||0)-TAU*carrierHz*delay,amp=t.amplitude??1;for(let i=0;i<samples;i++){const [re,im]=chirp(i/fs-delay,duration,bandwidth);z.re[i]+=amp*(re*Math.cos(phase)-im*Math.sin(phase));z.im[i]+=amp*(re*Math.sin(phase)+im*Math.cos(phase))}}
    return noise(z,variance,rng(seed));
  }
  // Valid-lag correlation, normalized so a unit echo peaks near one.
  function correlate(rx,tx) {const z=complex(rx.re.length-tx.re.length+1),l=tx.re.length;for(let k=0;k<z.re.length;k++){let re=0,im=0;for(let j=0;j<l;j++){re+=rx.re[k+j]*tx.re[j]+rx.im[k+j]*tx.im[j];im+=rx.im[k+j]*tx.re[j]-rx.re[k+j]*tx.im[j]}z.re[k]=re/l;z.im[k]=im/l}return z;}
  function spectrum(z,fs,centered=false) {const n=z.re.length,frequencies=[],values=[];for(let k=0;k<n;k++){const bin=centered?k-Math.floor(n/2):k;let re=0,im=0;for(let j=0;j<n;j++){const p=TAU*bin*j/n;re+=z.re[j]*Math.cos(p)+z.im[j]*Math.sin(p);im+=z.im[j]*Math.cos(p)-z.re[j]*Math.sin(p)}frequencies.push(bin*fs/n);values.push((re*re+im*im)/(n*n))}return {frequencies,values};}
  function tone(frequency,fs,n,variance=0,seed=17) {const z=complex(n);for(let i=0;i<n;i++){z.re[i]=Math.cos(TAU*frequency*i/fs);z.im[i]=Math.sin(TAU*frequency*i/fs)}return noise(z,variance,rng(seed));}
  function cfar(values,training=12,guard=2,pfa=.01) {
    const total=2*training,alpha=total*(Math.pow(pfa,-1/total)-1),threshold=Array(values.length).fill(null),detections=[];
    for(let k=training+guard;k<values.length-training-guard;k++){let sum=0;for(let j=guard+1;j<=guard+training;j++)sum+=values[k-j]+values[k+j];threshold[k]=alpha*sum/total;if(values[k]>threshold[k])detections.push(k)}
    return {threshold,detections,alpha};
  }
  function cfarExperiment({snr=15,training=12,guard=2,pfa=.01,seed=17}={}) {
    const random=rng(seed),n=128,target=64,amp=Math.sqrt(10**(snr/10));
    const make=hasTarget=>{const z=noise(complex(n),1,random);if(hasTarget)z.re[target]+=amp;return power(z)};
    const values=make(true),result=cfar(values,training,guard,pfa);let hits=0,falseAlarms=0,trials=128,cells=0;
    for(let t=0;t<trials;t++){const blank=cfar(make(false),training,guard,pfa);falseAlarms+=blank.detections.length;cells+=n-2*(training+guard);hits+=cfar(make(true),training,guard,pfa).detections.includes(target)?1:0}
    return {values,...result,target,hits,trials,falseAlarms,cells,pd:hits/trials,actualPfa:falseAlarms/cells};
  }
  function arraySamples(angle,n=8,spacing=.5,variance=0,seed=17) {const z=complex(n),p=TAU*spacing*Math.sin(angle*Math.PI/180);for(let i=0;i<n;i++){z.re[i]=Math.cos(i*p);z.im[i]=Math.sin(i*p)}return noise(z,variance,rng(seed));}
  function beam(z,angle,spacing=.5) {let re=0,im=0;const n=z.re.length,p=TAU*spacing*Math.sin(angle*Math.PI/180);for(let i=0;i<n;i++){re+=z.re[i]*Math.cos(i*p)+z.im[i]*Math.sin(i*p);im+=z.im[i]*Math.cos(i*p)-z.re[i]*Math.sin(i*p)}return {re:re/n,im:im/n,power:(re*re+im*im)/(n*n)};}
  function scan(z,spacing=.5) {const angles=Array.from({length:361},(_,i)=>-90+i*.5),values=angles.map(a=>beam(z,a,spacing).power);return {angles,values,angle:angles[peak(values)]};}
  function fmcw({range=100,bandwidth=150e6,duration=50e-6}={}) {
    const fs=10e6,n=256,slope=bandwidth/duration,delay=2*range/C,tx=complex(n),rx=complex(n),beat=complex(n);
    // Sample the overlapping window starting at delay. Use unwrapped analytic
    // phase for dechirping: raw wideband TX/RX below are not ADC reconstructions.
    for(let k=0;k<n;k++){const t=delay+k/fs,pt=Math.PI*slope*t*t,pr=Math.PI*slope*(t-delay)**2;tx.re[k]=Math.cos(pt);tx.im[k]=Math.sin(pt);rx.re[k]=Math.cos(pr);rx.im[k]=Math.sin(pr);beat.re[k]=tx.re[k]*rx.re[k]+tx.im[k]*rx.im[k];beat.im[k]=tx.im[k]*rx.re[k]-tx.re[k]*rx.im[k]}
    const spec=spectrum(beat,fs,true),index=peak(spec.values),frequency=spec.frequencies[index];
    return {beat,spec,slope,delay,fs,n,frequency,estimatedRange:C*frequency/(2*slope),expectedFrequency:slope*delay,grid:C*fs/n/(2*slope),aliased:Math.abs(slope*delay)>=fs/2};
  }
  function generateCube({range=150,velocity=6,angle=20,snr=0,seed=17}={}) {
    const cfg={fs:40e6,duration:.8e-6,bandwidth:20e6,samples:192,pulses:32,channels:8,prf:2000,fc:10e9,spacing:.5};
    const cube=[];for(let p=0;p<cfg.pulses;p++){const channels=[];for(let ch=0;ch<cfg.channels;ch++)channels.push(pulseEcho([{range,phase:TAU*(2*velocity*cfg.fc/C)*p/cfg.prf+TAU*cfg.spacing*ch*Math.sin(angle*Math.PI/180)}],{...cfg,variance:10**(-snr/10),seed:seed+p*cfg.channels+ch}));cube.push(channels)}return {cube,cfg};
  }
  // Processor accepts samples and known radar configuration only, never truth.
  function processCube(cube,cfg) {
    const tx=transmit(cfg.fs,cfg.duration,cfg.bandwidth),matched=cube.map(row=>row.map(z=>correlate(z,tx))),nr=matched[0][0].re.length,np=cfg.pulses,nc=cfg.channels;
    const map=Array.from({length:nr},()=>Array(np).fill(0)),vectors=Array.from({length:nr},()=>Array(np));
    const cs=Array.from({length:np},(_,k)=>Array.from({length:np},(_,p)=>Math.cos(TAU*(k-np/2)*p/np))),ss=Array.from({length:np},(_,k)=>Array.from({length:np},(_,p)=>Math.sin(TAU*(k-np/2)*p/np)));
    for(let r=0;r<nr;r++)for(let k=0;k<np;k++){const vector=complex(nc);for(let ch=0;ch<nc;ch++){let re=0,im=0;for(let p=0;p<np;p++){const z=matched[p][ch];re+=z.re[r]*cs[k][p]+z.im[r]*ss[k][p];im+=z.im[r]*cs[k][p]-z.re[r]*ss[k][p]}vector.re[ch]=re/np;vector.im[ch]=im/np;map[r][k]+=(re*re+im*im)/(np*np*nc)}vectors[r][k]=vector}
    let rangeIndex=0,dopplerIndex=0,maximum=-1;for(let r=0;r<nr;r++)for(let k=0;k<np;k++)if(map[r][k]>maximum){maximum=map[r][k];rangeIndex=r;dopplerIndex=k}
    const flattened=map.flat().sort((a,b)=>a-b),background=flattened[Math.floor(flattened.length/2)],threshold=background*16,detected=maximum>threshold;
    const angleResponse=scan(vectors[rangeIndex][dopplerIndex],cfg.spacing);
    return {map,rangeIndex,dopplerIndex,maximum,threshold,detected,range:rangeIndex*C/(2*cfg.fs),velocity:(dopplerIndex-np/2)*cfg.prf/np*C/cfg.fc/2,angle:angleResponse.angle,angleResponse,rangeProfile:map.map(row=>Math.max(...row)),rangeGrid:C/(2*cfg.fs),velocityGrid:cfg.prf/np*C/cfg.fc/2};
  }
  const api={C,complex,power,peak,rng,noise,transmit,pulseEcho,correlate,spectrum,tone,cfar,cfarExperiment,arraySamples,beam,scan,fmcw,generateCube,processCube};root.Simulation=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
