"""有限记录的 DFT、采样、相关、时延与相对功率。"""
import math

from .numerics import TAU, dft, signed_bin, tone


def centered_spectrum(samples, fs, size, hann=False):
    weights = [.5 - .5 * math.cos(TAU*n/(len(samples)-1)) if hann else 1
               for n in range(len(samples))]
    coeffs = dft([value*w for value, w in zip(samples, weights)], size)
    scale = sum(weights)
    return sorted((signed_bin(k, size)*fs/size, abs(value)/scale)
                  for k, value in enumerate(coeffs))


def fourier(p, out):
    base = [1, 0, -1, 0]
    seq = [base[(n-p["shift"]) % 4] for n in range(4)]
    spec = dft(seq)
    restored = dft(spec, inverse=True)
    k = p["k"]
    frequency = signed_bin(k, 4)
    bins = [(k, signed_bin(k, 4), v.real, v.imag, abs(v),
             math.degrees(math.atan2(v.imag, v.real)) if abs(v) >= 1e-9 else None)
            for k, v in enumerate(spec)]
    products = [x*tone(-k*n/4) for n, x in enumerate(seq)]
    out.values = {"频点编号":k, "复系数实部":spec[k].real, "复系数虚部":spec[k].imag,
                  "复系数的模":abs(spec[k]), "逆变换最大绝对误差":max(abs(a-b) for a,b in zip(restored,seq))}
    out.chart("有限长输入序列", "样本编号", "样本值", [("输入", enumerate(seq))])
    out.chart("幅度谱（未缩放）", "频率（Hz）", "DFT 幅度", [],
              markers=[("当前频点" if f == frequency else "幅度", f, magnitude)
                       for _, f, _, _, magnitude, _ in bins])
    out.chart("相位谱", "频率（Hz）", "频点相位（°）", [],
              markers=[("当前频点" if f == frequency else "频点相位", f, phase)
                       for _, f, _, _, _, phase in bins if phase is not None])
    out.table("samples", "输入、选中频点的逐项乘积与逆变换", ["n","x","term_I","term_Q","IDFT_I","IDFT_Q"],
              [(n,x,t.real,t.imag,r.real,r.imag) for n,(x,t,r) in enumerate(zip(seq,products,restored))])
    out.table("spectrum", "四个有符号频点", ["k","frequency_Hz","DFT_I","DFT_Q","abs","phase_deg"], bins)
    out.notes.append("把 samples.csv 中 term_I 和 term_Q 分别求和，与选中频点的复系数核对。拓展用全谱逆变换重建输入，查看各行 IDFT_I、IDFT_Q 和报告的最大误差。")


def sampling(p, out):
    fs = 1000
    def sample(count):
        return [tone(p["f"]*n/fs) + .8*p["second"]*tone((p["f"]+36)*n/fs) for n in range(count)]
    n = p["count"]
    m = p["pad"]*n
    seq = sample(n)
    spec = centered_spectrum(seq, fs, m, p["window"])
    peak = max(spec, key=lambda row:row[1])
    out.values = {"第一音调折返位置 Hz":(p["f"]+500)%1000-500, "最高谱线 Hz":peak[0],
                  "最高幅度":peak[1], "记录时长 ms":n, "频点间隔 Hz":fs/m}
    out.chart("复样本的有符号频谱", "频率（Hz）", "按窗增益归一化的幅度",
              [("频谱", spec)], markers=[("最高谱线", *peak)])
    out.table("samples", "加窗前的复样本", ["n","time_ms","I","Q"], [(i,i,z.real,z.imag) for i,z in enumerate(seq)])
    out.table("spectrum", "窗增益归一化双边幅度", ["frequency_Hz","amplitude"], spec)
    paired = centered_spectrum(seq, fs, 2*m, p["window"])
    longer = centered_spectrum(sample(2*n), fs, 2*m, p["window"])
    out.table("compare_grid", "同一频率轴对比补零和延长记录", ["frequency_Hz","zero_padded","twice_as_many_samples"],
              [(f,a,b) for (f,a),(_,b) in zip(paired,longer)])
    out.notes.append("打开 compare_grid.csv。两列都用两倍的变换长度，一列沿用已有记录并补零，另一列再采同样多的新样本。先核对相同的频点间隔，再比较双音峰间的谷深。")


def correlate(p, out):
    pulse = [1,-1,1,1,-1]
    def pulse_at(n, start):
        return pulse[n-start] if start <= n < start+len(pulse) else 0
    receive = [pulse_at(n,p["delay"]) for n in range(17)]
    reference = [pulse_at(n,p["lag"]) for n in range(17)]
    corr = [sum(a*receive[k+i] for i,a in enumerate(pulse)) for k in range(13)]
    conv = [sum(receive[k-i]*a for i,a in enumerate(reversed(pulse)) if 0 <= k-i < len(receive))
            for k in range(len(receive)+len(pulse)-1)]
    peak = max(range(len(corr)),key=corr.__getitem__)
    out.values = {"当前相关值":corr[p["lag"]], "相关峰滞后（样本）":peak,
                  "完整线性卷积峰下标":max(range(len(conv)),key=conv.__getitem__)}
    out.chart("接收序列与当前模板","样本下标","归一化振幅",[("接收",enumerate(receive)),("模板",enumerate(reference))])
    out.chart("各个滞后的相关值","滞后（样本）","相关值",[("相关",enumerate(corr))],
              markers=[("当前滞后",p["lag"],corr[p["lag"]])])
    out.table("samples","接收与模板逐点对照",["n","received","template","product"],
              [(n,x,y,x*y) for n,(x,y) in enumerate(zip(receive,reference))])
    out.table("lags","从相关到完整卷积",["lag","correlation","convolution_index","convolution_value"],
              [(k,v,k+4,conv[k+4]) for k,v in enumerate(corr)])
    out.table("convolution","包含边缘的完整线性卷积",["index","value"],enumerate(conv))
    out.notes.append("在 samples.csv 将 product 求和，核对当前滞后的读数。拓展在 lags.csv 逐行比较相关与卷积列，索引差 4 等于模板长度减一。再查完整卷积两端部分重叠的输出。")


def propagation(p, out):
    delay, width, gate = p["range"]/150, .4, p["gate"]
    def overlap(start):
        return max(0,min(delay+width,start+1.5)-max(delay,start))
    duration = overlap(gate)
    state = "未收到回波" if duration < 1e-6 else "完整接收" if width-duration < 1e-6 else "回波被截断"
    out.values = {"单程距离 m":p["range"], "往返时延 μs":delay,"接收窗起点 μs":gate,
                  "接收窗终点 μs":gate+1.5,"接收窗内回波时长 μs":duration,"接收状态":state}
    def rectangle(start,stop,height):
        return [(0,0),(start,0),(start,height),(stop,height),(stop,0),(5,0)]
    lines = [("发射",rectangle(0,width,.9)),("理想回波",rectangle(delay,delay+width,.65)),
             ("接收窗",rectangle(gate,gate+1.5,1))]
    if duration > 1e-6:
        lines.append(("收到的回波",rectangle(max(gate,delay),min(gate+1.5,delay+width),.4)))
    out.chart("发射、回波与接收窗","时间（μs）","示意幅度",lines)
    out.table("pulse_edges","波形的全部转折点",["trace","time_us","height"],[(name,t,h) for name,pts in lines for t,h in pts])
    path = [(0,0),(delay/2,p["range"]),(delay,0)]
    out.chart("传播途中距发射点多远","时间（μs）","单程距离（m）",[("去程和回程",path)])
    out.table("travel","去程与回程的节点",["time_us","position_m"],path)
    sweep = [(i/20,overlap(i/20)) for i in range(71)]
    out.table("gate_sweep","以 0.05 μs 间隔扫描接收窗起点",["gate_start_us","overlap_us"],sweep)
    out.notes.append("在 travel.csv 核对反射时刻是往返时延的一半。在 gate_sweep.csv 找到接收时长恰为 0.4 μs 的连续区间，再找部分截断的窗位置。")


def path_power(p, out):
    def power(r):
        return p["rcs"]*(150/r)**4
    r = p["r"]
    model = [(d,power(d),math.sqrt(power(d)),10*math.log10(power(d))) for d in range(75,451,3)]
    out.values = {"相对功率（倍）":power(r),"相对功率 dB":10*math.log10(power(r)),"相对复幅度模（倍）":math.sqrt(power(r))}
    out.chart("理想点反射体的相对接收功率","距离（m）","相对功率（dB）",
              [("相对功率",[(d,db) for d,_,_,db in model])],markers=[("当前距离",r,10*math.log10(power(r)))])
    out.table("power","功率、幅度与分贝逐点对照",["range_m","relative_power","relative_amplitude","power_dB"],model)
    rows = [(s,power(s*r)/power(r),math.sqrt(power(s*r)/power(r)),10*math.log10(power(s*r)/power(r))) for s in (.5,1,2,4)]
    out.table("distance_ratios","相对当前距离的成比例扫描",["range_factor","power_ratio","amplitude_ratio","change_dB"],rows)
    out.notes.append("用 distance_ratios.csv 验证距离加倍时功率变成 1/16、幅度变成 1/4。功率比取十倍常用对数，与幅度比取二十倍常用对数得到同一分贝变化。")
