  const mint = '#94e6c2', gold = '#ffbd74', blue = '#a6ccff'
  const tau = Math.PI * 2
  const series = (count, callback) => Array.from({ length: count }, (_, index) => callback(index))
  const fmt = (v, places = 2) => Number(v.toFixed(places)).toString()
  const slider = (key, label, min, max, step, initial, unit = '') => ({ key, label, min, max, step, initial, unit })
  const menu = (key, label, entries, initial = entries[0][0]) => ({ key, label, entries, initial })
  function chart({title, xUnit, yUnit, xMin, xMax, yMin, yMax, lines = [], dots = [], extra = () => '', legend = '', inspect, heatRows, heatUnit = '线性幅度', square = false, captionHelp = ''}) {
    const top = 25, bottom = 133
    const left = square ? 133 : 46, right = square ? left + bottom - top : 329
    const sx = v => left + (v - xMin) / (xMax - xMin) * (right - left)
    const sy = v => bottom - (v - yMin) / (yMax - yMin) * (bottom - top)
    const ticks = series(5, i => {
      const x = xMin + i * (xMax - xMin) / 4, y = yMin + i * (yMax - yMin) / 4
      return `<path class="cd-grid" d="M${sx(x)} ${top}V${bottom} M${left} ${sy(y)}H${right}"/><text x="${sx(x)}" y="${bottom + 13}" text-anchor="middle">${fmt(x)}</text><text x="${left-4}" y="${sy(y)+3}" text-anchor="end">${fmt(y)}</text>`
    }).join('')
    const traces = lines.map(({points, color = mint, dashed = false, pointsOnly = false}) => {
      if (pointsOnly) return points.map(([x,y]) => `<circle cx="${sx(x)}" cy="${sy(y)}" r="3" fill="${color}"/>`).join('')
      let next = 'M'
      const path = points.map(([x,y]) => {
        if (y === null) {next = 'M'; return ''}
        const point = `${next}${sx(x).toFixed(2)} ${sy(y).toFixed(2)}`
        next = 'L'
        return point
      }).join(' ')
      return `<path fill="none" stroke="${color}" ${dashed ? 'stroke-dasharray="4 3"' : ''} stroke-width="1.6" d="${path}"/>`
    }).join('')
    const marks = dots.map(([x,y]) => `<circle cx="${sx(x)}" cy="${sy(y)}" r="3.8" fill="${gold}" stroke="#15363e"/>`).join('')
    const targets = inspect ? inspect.points.map(({x,y,value,reading},i,points) => {
      const data = `class="cd-pick" data-demo-key="${inspect.key}" data-demo-value="${value}" data-demo-reading="${reading}"`;
      if (!inspect.columns) return `<circle cx="${sx(x)}" cy="${sy(y)}" r="2" fill="#c6dbd6" opacity=".55"/>
        <circle ${data} cx="${sx(x)}" cy="${sy(y)}" r="8"/>`;
      const start = i === 0 ? left : sx((points[i-1].x + x)/2);
      const end = i === points.length - 1 ? right : sx((points[i+1].x + x)/2);
      return `<rect ${data} x="${start}" y="${top}" width="${end-start}" height="${bottom-top}"/>`;
    }).join('') : '';
    const readings = lines.map(({name,points}) => ({name:name || title,points}));
    if (dots.length && !heatRows && !inspect) readings.push({name:'标记点',points:dots});
    const reader = inspect ? '' : PlotReader.controls({
      xLabel:xUnit, yLabel:yUnit, series:heatRows || readings,
      zLabel:heatRows ? heatUnit : undefined,
      bounds:{left,right,top,bottom,xMin,xMax,yMin,yMax}
    });
    return `<figure><figcaption>${title} ${captionHelp}</figcaption><svg class="cd-chart" viewBox="0 0 350 166" role="img" aria-label="${title}，横轴${xUnit}，纵轴${yUnit}"><text x="${left}" y="13">${yUnit}</text>${ticks}${extra(sx,sy)}${traces}${marks}${targets}<text x="${right}" y="163" text-anchor="end">${xUnit}</text></svg>${legend ? `<div class="cd-legend">${legend}</div>` : ''}${reader}</figure>`
  }
  function result(figures, reading, note) {
    return `<div class="cd-figures">${figures}</div><div class="cd-readout" role="status">${reading}</div><div class="cd-note">${note}</div>`
  }
  function frequencyCoefficients(iq, fs, size, hann = false) {
    const window = iq.map((_, n) => hann ? .5 - .5 * Math.cos(tau * n / (iq.length - 1)) : 1)
    const scale = window.reduce((a,b) => a+b,0)
    return series(size, k => {
      const bin = k - Math.floor(size / 2)
      let real = 0, imaginary = 0
      iq.forEach(([i,q],n) => {
        const angle = -tau * bin * n / size, c = Math.cos(angle), s = Math.sin(angle)
        real += window[n] * (i*c - q*s)
        imaginary += window[n] * (i*s + q*c)
      })
      return [bin * fs / size, real / scale, imaginary / scale]
    })
  }
  function spectrum(iq, fs, size, hann = false) {
    return frequencyCoefficients(iq, fs, size, hann).map(([frequency, real, imaginary]) =>
      [frequency, Math.hypot(real, imaginary)])
  }
  function spectralPhase(real, imaginary) {
    return Math.hypot(real, imaginary) < 1e-9 ? null : Math.atan2(imaginary, real) * 180 / Math.PI
  }
  function wave(f, n, fs, phase) { return tau * f * n / fs + phase * Math.PI / 180 }
