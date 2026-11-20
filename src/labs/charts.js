  const db=x=>10*Math.log10(Math.max(x,1e-10));
  const fmt=(n,d=2)=>Number(n).toFixed(d);
  const metric=(label,value,unit='')=>`<div class="metric"><small>${label}</small><b>${value}</b> <span>${unit}</span></div>`;
  const info=text=>`<p class="experiment-note">${Teaching.annotate(text)}</p>`;
  const chart=(title,x,series,{xlabel='',ylabel='',min,max}={})=>{
    const w=640,h=235,left=57,right=622,top=20,bottom=190,finite=series.flatMap(s=>s.values.filter(v=>v!==null&&Number.isFinite(v))),ymin=min??Math.min(0,...finite),ymax=max??Math.max(...finite)*1.08,span=ymax-ymin||1,xmin=x[0],xmax=x.at(-1),px=i=>left+(x[i]-xmin)/(xmax-xmin||1)*(right-left),py=v=>bottom-(v-ymin)/span*(bottom-top);
    let grid='';for(let i=0;i<=4;i++){const y=top+(bottom-top)*i/4,v=ymax-span*i/4;grid+=`<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" stroke="#31505b"/><text x="${left-8}" y="${y+4}" text-anchor="end">${Math.abs(v)>=1000?v.toExponential(0):Number(v.toFixed(2))}</text>`}for(let i=0;i<=4;i++){const xx=left+(right-left)*i/4;grid+=`<text x="${xx}" y="211" text-anchor="middle">${Number((xmin+(xmax-xmin)*i/4).toFixed(1))}</text>`}
    const colors=['#9ee1c4','#efb46d','#91b9ff'];
    const reader=PlotReader.controls({xLabel:xlabel,yLabel:ylabel,
      series:series.map(s=>({name:s.name,points:x.map((v,i)=>[v,s.values[i]])})),
      bounds:{left,right,top,bottom,xMin:xmin,xMax:xmax,yMin:ymin,yMax:ymin+span}});
    return `<figure class="signal-chart"><figcaption>${title}</figcaption><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}；横轴 ${xlabel}，纵轴 ${ylabel}"><g fill="#9dbbc2" font-size="10" font-family="monospace">${grid}<text x="${left}" y="11">${ylabel}</text><text x="${right}" y="231" text-anchor="end">${xlabel}</text></g>${series.map((s,j)=>{let path='',pen=false;s.values.forEach((v,i)=>{if(v===null||!Number.isFinite(v)){pen=false;return}path+=`${pen?'L':'M'}${px(i).toFixed(2)},${py(Math.min(ymax,Math.max(ymin,v))).toFixed(2)} `;pen=true});return `<path d="${path}" fill="none" stroke="${colors[j%3]}" stroke-width="1.7"/>`}).join('')}</svg><div class="chart-legend">${series.map((s,j)=>`<span style="--series:${colors[j%3]}">${s.name}</span>`).join('')}</div>${reader}</figure>`;
  };
  const indices=n=>Array.from({length:n},(_,i)=>i);
  function resultMetrics(html){return `<div class="metrics experiment-metrics" aria-live="polite">${html}</div>`;}
  function heatmap(result, velocities) {
    const {map, maximum, rangeGrid, rangeIndex, dopplerIndex} = result;
    const rows = map.length;
    const cols = velocities.length;
    const cellWidth = 560 / cols;
    const cellHeight = 180 / rows;
    const cellX = column => 55 + column * cellWidth;
    const cellY = row => 20 + (rows - 1 - row) * cellHeight;
    let cells = '';
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < cols; column++) {
        const value = Math.max(0, 1 + db(map[row][column] / maximum) / 45);
        const hue = 210 - value * 65;
        cells += `<rect x="${cellX(column)}" y="${cellY(row)}" width="${cellWidth+.2}" height="${cellHeight+.2}" fill="hsl(${hue} 55% ${12+value*63}%)"/>`;
      }
    }
    const centerY = cellY(rangeIndex) + cellHeight / 2;
    const grid = result.velocityGrid;
    const reader = PlotReader.controls({
      xLabel:'径向速度（m/s）', yLabel:'距离（m）', zLabel:'相对峰值功率（dB）',
      series:map.map((row,r)=>({name:`距离 ${fmt(r*rangeGrid)} m`,coordinate:r*rangeGrid,
        points:row.map((v,i)=>[velocities[i],db(v/maximum)])})),
      bounds:{left:55,right:615,top:20,bottom:200,xMin:velocities[0]-grid/2,
        xMax:velocities.at(-1)+grid/2,yMin:-rangeGrid/2,yMax:(rows-.5)*rangeGrid}
    });
    const marks = `<path d="M${cellX(0)} ${centerY}H${cellX(cols)}" stroke="#fff" stroke-opacity=".55" stroke-dasharray="4 3"/>`
      + `<rect x="${cellX(dopplerIndex)}" y="${centerY-4}" width="${cellWidth}" height="8" fill="none" stroke="#fff" stroke-width="1.3"/>`;
    return `<figure class="signal-chart"><figcaption>距离–多普勒图 · 归一化显示 −45 至 0 dB</figcaption>
      <svg viewBox="0 0 640 240" role="img" aria-label="距离–多普勒图，横轴径向速度，纵轴距离">
      <text x="6" y="18" fill="#9dbbc2" font-size="10">距离 m</text>${cells}${marks}
      <g fill="#9dbbc2" font-size="10"><text x="5" y="35">${Math.round((rows-1)*rangeGrid)}</text><text x="30" y="202">0</text><text x="55" y="222">${velocities[0]}</text><text x="330" y="222">0</text><text x="570" y="222">${fmt(velocities.at(-1),1)}</text><text x="260" y="238">径向速度 m/s</text></g></svg>
      <div class="chart-legend">白框标记候选峰 · 距离 ${fmt(result.range)} m · 径向速度 ${fmt(result.velocity)} m/s。低于 −45 dB 的格子同色，逐格读数保留更低的功率。</div>${reader}</figure>`;
  }
