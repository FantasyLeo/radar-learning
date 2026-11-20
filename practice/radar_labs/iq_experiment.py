"""A2 复音采样、复平面与有符号频谱，采用与网页相同的矩形窗和幅度约定。"""
import cmath
import math
from html import escape

from .files import save_json, write_table
from .numerics import dft, signed_bin, tone


def number(x):
    return f"{x:.6g}" if abs(x) >= 1e-12 else "0"


def plot(key, title, x_label, y_label, xlim, ylim, series, *, markers=(), square=False, stems=False):
    """用数据坐标画轴、逐点读数和曲线。复平面使用等比例横纵轴。"""
    left, top, height = 72, 22, 232
    width = height if square else 472
    bottom = top+height
    xmin, xmax = xlim
    ymin, ymax = ylim

    def px(x):
        return left+(x-xmin)/(xmax-xmin)*width

    def py(y):
        return bottom-(y-ymin)/(ymax-ymin)*height

    svg = [f'<svg class="chart" data-plot="{key}" viewBox="0 0 {left+width+26} {bottom+60}" '
           f'role="img" aria-label="{escape(title)}"><title>{escape(title)}</title>']
    for index in range(5):
        fraction = index/4
        x = xmin+(xmax-xmin)*fraction
        y = ymin+(ymax-ymin)*fraction
        svg.append(f'<path class="grid" d="M{px(x):.2f} {top}V{bottom} M{left} {py(y):.2f}H{left+width}"/>'
                   f'<text x="{px(x):.2f}" y="{bottom+19}" text-anchor="middle">{number(x)}</text>'
                   f'<text x="{left-7}" y="{py(y)+4:.2f}" text-anchor="end">{number(y)}</text>')
    if xmin < 0 < xmax:
        svg.append(f'<path class="axis" d="M{px(0):.2f} {top}V{bottom}"/>')
    if ymin <= 0 <= ymax:
        svg.append(f'<path class="axis" d="M{left} {py(0):.2f}H{left+width}"/>')
    svg.append(f'<text x="{left+width/2}" y="{bottom+47}" text-anchor="middle">{escape(x_label)}</text>'
               f'<text transform="translate(18 {top+height/2}) rotate(-90)" text-anchor="middle">{escape(y_label)}</text>')
    legends = []
    for label, color, points in series:
        if stems:
            path = " ".join(f"M{px(x):.2f} {py(0):.2f}V{py(y):.2f}" for x,y in points)
            svg.append(f'<path d="{path}" fill="none" stroke="{color}"/>')
        else:
            coords = " ".join(f"{px(x):.2f},{py(y):.2f}" for x,y in points)
            svg.append(f'<polyline points="{coords}" fill="none" stroke="{color}" stroke-width="1.6"/>')
        for index,(x,y) in enumerate(points):
            svg.append(f'<circle cx="{px(x):.2f}" cy="{py(y):.2f}" r="2" fill="{color}">'
                       f'<title>{escape(label)} [{index}] · ({x:.8g}, {y:.8g})</title></circle>')
        legends.append(f'<span style="color:{color}">● {escape(label)}</span>')
    for label,color,x,y in markers:
        svg.append(f'<circle cx="{px(x):.2f}" cy="{py(y):.2f}" r="4.5" fill="none" stroke="{color}" '
                   f'stroke-width="2.5"><title>{escape(label)} · ({x:.8g}, {y:.8g})</title></circle>')
        legends.append(f'<span style="color:{color}">○ {escape(label)}</span>')
    svg.append("</svg>")
    return f'<figure><figcaption>{escape(title)}</figcaption>{"".join(svg)}<div class="legend">{" ".join(legends)}</div></figure>'


def iq_experiment(directory, frequency=125, phase=0, sample_rate=1000, count=40):
    if not all(math.isfinite(x) for x in (frequency,phase,sample_rate)) or sample_rate <= 0 or count < 2:
        raise ValueError("频率和初相须为有限数，采样率须为有限正数，至少需要两个样本")
    step = frequency/sample_rate
    times = [n/sample_rate for n in range(count)]
    z = [tone(step*n+phase/360) for n in range(count)]
    phases = [math.degrees(cmath.phase(value)) for value in z]
    samples = [(n,t,1000*t,value.real,value.imag,abs(value),arg)
               for n,(t,value,arg) in enumerate(zip(times,z,phases))]
    write_table(directory,"iq_samples",
                ["sample","time_s","time_ms","I","Q","magnitude","phase_deg_atan2"],samples)

    spectrum = dft(z)
    i_only = dft([value.real for value in z])
    grid = sample_rate/count
    bins = sorted(range(count),key=lambda k:signed_bin(k,count))
    rows = [(k,signed_bin(k,count),signed_bin(k,count)*grid,spectrum[k].real,spectrum[k].imag,
             abs(spectrum[k])/count,abs(i_only[k])/count) for k in bins]
    write_table(directory,"iq_spectrum",
                ["dft_index","signed_bin","frequency_Hz","DFT_real","DFT_imag","IQ_magnitude_over_N","I_only_magnitude_over_N"],rows)
    # 等高峰时同时报告候选频点；与网页的有符号轴顺序及单峰约定一致。
    peak = max(rows,key=lambda row:row[5])
    tied = [row[2] for row in rows if math.isclose(row[5],peak[5],rel_tol=1e-12,abs_tol=1e-15)]
    folded = frequency % sample_rate
    if folded >= sample_rate/2:
        folded -= sample_rate
    alias_error = max(abs(value-tone(folded*n/sample_rate+phase/360)) for n,value in enumerate(z))
    restored = dft(spectrum,inverse=True)
    error = max(abs(a-b) for a,b in zip(z,restored))
    summary = {"input_frequency_Hz":frequency,"initial_phase_deg":phase,"sample_rate_Hz":sample_rate,
               "sample_count":count,"record_duration_s":count/sample_rate,"last_sample_s":times[-1],
               "bin_spacing_Hz":grid,"principal_alias_Hz":folded,"first_I":z[0].real,"first_Q":z[0].imag,
               "peak_bin":peak[1],"peak_frequency_Hz":peak[2],"peak_magnitude_over_N":peak[5],
               "co_maximal_frequencies_Hz":tied,"max_alias_sample_error":alias_error,
               "max_inverse_dft_error":error,"window":"rectangular","forward_dft":"negative exponent, unscaled",
               "spectrum_display":"two-sided, magnitude divided by sample count"}
    save_json(directory,"iq_summary.json",summary)

    ms = [1000*t for t in times]
    time = plot("time","I 与 Q 的时间样本","时间 (ms)","归一化振幅",(0,ms[-1]),(-1.05,1.05),
                [("I","#086d67",list(zip(ms,[a.real for a in z]))),("Q","#a4480b",list(zip(ms,[a.imag for a in z])))])
    plane = plot("iq","全部样本的复平面位置","I（归一化）","Q（归一化）",(-1.1,1.1),(-1.1,1.1),
                 [("按采样顺序连线","#42678e",[(a.real,a.imag) for a in z])],square=True,
                 markers=[("首点 n=0","#086d67",z[0].real,z[0].imag),("次点 n=1","#a4480b",z[1].real,z[1].imag)])
    xlim = (-sample_rate/2,sample_rate/2)
    freq = plot("frequency","复音的有符号幅度谱","频率 (Hz)","|DFT| / N",xlim,(0,1.05),
                [("复数 I+jQ","#086d67",[(row[2],row[5]) for row in rows])],stems=True,
                markers=[("最高谱线","#a4480b",peak[2],peak[5])])
    real = plot("real","仅保留 I 的双边幅度谱","频率 (Hz)","|DFT| / N",xlim,(0,1.05),
                [("实数 I","#42678e",[(row[2],row[6]) for row in rows])],stems=True)
    lead = (f'输入 {number(frequency)} Hz，初相 {number(phase)}°，采样率 {number(sample_rate)} Hz，'
            f'共 {count} 点。首末样本在 0 与 {number(ms[-1])} ms，记录长度为 {number(1000*count/sample_rate)} ms。')
    samples_html = "".join(f'<tr><td>{n}</td><td>{number(t)}</td><td>{number(i)}</td><td>{number(q)}</td>'
                           f'<td>{number(arg)}</td></tr>' for n,_,t,i,q,_,arg in samples[:8])
    report = f'''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>A2 · 从 I/Q 样本读频率</title><style>
*{{box-sizing:border-box}}body{{margin:0 auto;padding:2rem 1rem 4rem;max-width:1100px;background:#f7f9fa;color:#172d39;font:16px/1.65 system-ui,sans-serif}}
h1,h2,p{{margin:.55rem 0}}h2{{margin-top:1.6rem;font-size:1.22rem}}.plots{{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:1rem}}
figure{{margin:0;padding:.8rem;background:white;border:1px solid #c7d4d8;border-radius:10px;text-align:center}}figcaption{{font-weight:650}}
.chart{{width:100%;height:clamp(230px,30vw,310px);display:block}}svg text{{font:11.5px system-ui;fill:#283d47}}.grid{{stroke:#dde5e8;stroke-width:.8}}
.axis{{stroke:#889a9e;stroke-width:1}}.legend span{{margin:0 .5rem;font-size:.9rem}}a{{color:#075b55}}table{{border-collapse:collapse}}
td,th{{border-bottom:1px solid #ccd6da;text-align:right;padding:.25rem .7rem}}code{{font-size:.95em}}
</style><main><h1>A2 · 从 I/Q 样本读频率</h1><p>{lead}</p>
<p>首点 (I, Q) = ({number(z[0].real)}, {number(z[0].imag)})，次点 = ({number(z[1].real)}, {number(z[1].imag)})。
有符号谱峰位于 {number(peak[2])} Hz，归一化幅度 {number(peak[5])}。</p>
<div class="plots">{time}{plane}{freq}{real}</div>
<h2>怎样对照四幅图</h2><ol><li>在时间图找最初两点，再按顺序在复平面找它们。每个采样都画一个点，周期复音多次经过相同坐标时点会重合。</li>
<li>频率格相距 {number(grid)} Hz。每根谱线是真实计算出的一个离散傅里叶频点。复音正好落在格上时能量集中；偏离格点时，可在相邻多根谱线上读到幅度。</li>
<li>只保留 I 时，实序列的双边谱幅度对称。复序列与它的共轭有相同的 I，它们的旋转方向相反。直流与偶数点记录的奈奎斯特频点各自与自身镜像重合。</li>
<li>输入在主采样带内的等效频率为 {number(folded)} Hz。用此频率和原初相重新采样，最大复样本差为 {alias_error:.3g}；对原始复频谱作逆变换，最大重建误差为 {error:.3g}。</li></ol>
<details><summary>查看最初 {min(count,8)} 个样本及幅度约定</summary><table><thead><tr><th>n</th><th>时间 ms</th><th>I</th><th>Q</th><th>相位 °</th></tr></thead><tbody>{samples_html}</tbody></table>
<p>相位由 atan2(Q, I) 得到，单位为度，显示在 −180° 至 +180°。原始 DFT 使用负指数且正变换不缩放，绘图时对每个频点取模再除以样本数 N。两幅谱均保持双边幅度。</p></details>
<p><a href="iq_samples.csv">全部时间样本 CSV</a> · <a href="iq_spectrum.csv">完整双边频谱 CSV</a> · <a href="iq_summary.json">实验参数与检验 JSON</a></p>
</main></html>'''
    (directory/"iq_report.html").write_text(report,encoding="utf-8")
    return summary
