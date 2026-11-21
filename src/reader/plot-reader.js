/* Read actual plotted samples, including discontinuities and repeated coordinates. */
const PlotReader = (() => {
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  const cache = new WeakMap();
  const number = value => Number(value.toPrecision(6)).toString();
  let tooltip;

  function hideTooltip() {
    if (tooltip) tooltip.hidden = true;
  }

  function showTooltip(event, description) {
    if (!tooltip) {
      tooltip = document.createElement('div');
      tooltip.className = 'plot-tooltip';
      // Keyboard readers get their values from the slider and the selection output.
      tooltip.setAttribute('aria-hidden','true');
      document.body.append(tooltip);
    }
    if (tooltip.textContent !== description) tooltip.textContent = description;
    tooltip.hidden = false;
    const margin = 8, gap = 14;
    const {width,height} = tooltip.getBoundingClientRect();
    const view = window.visualViewport;
    const left = view?.offsetLeft || 0, top = view?.offsetTop || 0;
    const right = left + (view?.width ?? document.documentElement.clientWidth);
    const bottom = top + (view?.height ?? document.documentElement.clientHeight);
    function place(cursor, size, start, end) {
      const preferred = cursor + gap + size <= end - margin ? cursor + gap : cursor - gap - size;
      return Math.max(start+margin,Math.min(preferred,end-margin-size));
    }
    tooltip.style.left = place(event.clientX,width,left,right)+'px';
    tooltip.style.top = place(event.clientY,height,top,bottom)+'px';
  }

  function controls(model) {
    const {series, xLabel, yLabel} = model;
    const options = series.map((row, i) => `<option value="${i}">${escape(row.name)}</option>`).join('');
    return `<div class="plot-reader"><script type="application/json">${JSON.stringify(model).replace(/</g,'\\u003c')}</script>
      <details><summary>逐点查阅</summary>
        <label ${series.length === 1 ? 'hidden' : ''}>${model.zLabel ? escape(yLabel) : '数据系列'}<select data-series>${options}</select></label>
        <label>${escape(xLabel)} · 按方向键逐点查看<input data-point type="range" min="0" max="${series[0].points.length-1}" value="0"></label>
        <output class="plot-selection" aria-live="polite"></output>
      </details></div>`;
  }

  function modelFor(reader) {
    if (!cache.has(reader)) cache.set(reader, JSON.parse(reader.querySelector('script').textContent));
    return cache.get(reader);
  }
  function read(reader, row, index, committed) {
    const model = modelFor(reader);
    const series = model.series[row];
    const [x, y] = series.points[index];
    const value = y === null ? '无有效读数' : number(y);
    const description = `${series.name} · ${model.xLabel} ${number(x)} · ${model.zLabel || model.yLabel} ${value}`;
    if (committed) {
      reader.querySelector('[data-series]').value = row;
      const input = reader.querySelector('[data-point]');
      input.max = series.points.length-1;
      input.value = index;
      input.setAttribute('aria-valuetext', description);
      reader.querySelector('.plot-selection').textContent = description;
    }
    const svg = reader.closest('figure').querySelector('svg');
    let marker = svg.querySelector('.plot-marker');
    if (!marker) {
      marker = document.createElementNS('http://www.w3.org/2000/svg','circle');
      marker.setAttribute('class','plot-marker');
      marker.setAttribute('r',3.7);
      svg.append(marker);
    }
    const {left,right,top,bottom,xMin,xMax,yMin,yMax} = model.bounds;
    const vertical = model.zLabel ? series.coordinate : y;
    marker.setAttribute('visibility',vertical === null ? 'hidden' : 'visible');
    marker.setAttribute('cx', left + (x-xMin)/(xMax-xMin)*(right-left));
    marker.setAttribute('cy', bottom - (Math.max(yMin,Math.min(yMax,vertical))-yMin)/(yMax-yMin)*(bottom-top));
    return description;
  }

  function pick(event) {
    const point = event.target.closest?.('[data-demo-reading]');
    if (point) {
      showTooltip(event,point.dataset.demoReading);
      return;
    }
    const svg = event.target.closest?.('svg');
    const reader = svg?.closest('figure')?.querySelector('.plot-reader');
    if (!reader) return hideTooltip();
    const model = modelFor(reader), b = model.bounds;
    const transform = svg.getScreenCTM();
    if (!transform) return hideTooltip();
    const cursor = new DOMPoint(event.clientX,event.clientY).matrixTransform(transform.inverse());
    if (cursor.x < b.left || cursor.x > b.right || cursor.y < b.top || cursor.y > b.bottom) return hideTooltip();
    const x = b.xMin + (cursor.x-b.left)/(b.right-b.left)*(b.xMax-b.xMin);
    const y = b.yMin + (b.bottom-cursor.y)/(b.bottom-b.top)*(b.yMax-b.yMin);
    let best = Infinity, rowIndex = 0, pointIndex = 0;
    // In a heatmap one row suffices. Several traces may share the same abscissa.
    const heatRow = model.zLabel ? model.series.reduce((a,s,i) =>
      Math.abs(s.coordinate-y) < Math.abs(model.series[a].coordinate-y) ? i : a, 0) : null;
    model.series.forEach((series,row) => {
      if (heatRow !== null && heatRow !== row) return;
      series.points.forEach(([px,py],index) => {
        if (py === null) return;
        const dx = (px-x)/(b.xMax-b.xMin)*(b.right-b.left);
        const dy = heatRow === null ? (Math.max(b.yMin,Math.min(b.yMax,py))-y)/(b.yMax-b.yMin)*(b.bottom-b.top) : 0;
        const distance = dx*dx+dy*dy;
        if (distance < best) { best=distance; rowIndex=row; pointIndex=index; }
      });
    });
    if (Number.isFinite(best)) showTooltip(event,read(reader,rowIndex,pointIndex,event.type==='click'));
    else hideTooltip();
  }

  function readControls(reader) {
    const row = Number(reader.querySelector('[data-series]').value);
    const point = Number(reader.querySelector('[data-point]').value);
    read(reader,row,Math.min(point,modelFor(reader).series[row].points.length-1),true);
  }
  document.addEventListener('pointermove',pick);
  // Capture the tapped I/Q sample before the lesson redraws its SVG on selection.
  document.addEventListener('click',pick,true);
  document.addEventListener('pointerout',event=>{
    const plot = event.target.closest?.('svg');
    if (plot && !plot.contains(event.relatedTarget)) hideTooltip();
  });
  document.addEventListener('pointercancel',hideTooltip);
  document.addEventListener('scroll',hideTooltip,true);
  document.addEventListener('keydown',hideTooltip);
  window.addEventListener('resize',hideTooltip);
  window.addEventListener('blur',hideTooltip);
  window.addEventListener('hashchange',hideTooltip);
  document.addEventListener('input',event => {
    hideTooltip();
    const reader = event.target.closest('.plot-reader');
    if (reader) readControls(reader);
  });
  document.addEventListener('toggle',event => {
    const reader = event.target.closest?.('.plot-reader');
    if (reader && event.target.open) readControls(reader);
  },true);
  return {controls};
})();
