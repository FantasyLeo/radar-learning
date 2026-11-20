"""独立实验室的合成样本。频谱功率采用 |DFT/N|²。"""
import cmath
import math

from .numerics import C, TAU, dft, signed_bin, tone


class WebNoise:
    """复用网页的均匀数序列和 Box–Muller 取样顺序，种子相同即可逐点核对。"""
    def __init__(self, seed):
        self.state = seed & 0xffffffff

    def uniform(self):
        self.state = (1664525*self.state+1013904223) & 0xffffffff
        return (self.state+.5)/2**32

    def normal(self):
        return math.sqrt(-2*math.log(self.uniform()))*math.cos(TAU*self.uniform())

    def sample(self, variance):
        return math.sqrt(variance/2)*complex(self.normal(),self.normal())


def chirp(t, width, bandwidth):
    if 0 <= t < width:
        return cmath.exp(1j*math.pi*bandwidth/width*(t-width/2)**2)
    return 0j


def correlate(rx, tx):
    weights = [z.conjugate()/len(tx) for z in tx]
    return [sum(z*w for z,w in zip(rx[k:k+len(tx)],weights)) for k in range(len(rx)-len(tx)+1)]


def centered_power(samples, fs):
    size = len(samples)
    return sorted((signed_bin(k,size)*fs/size,abs(z/size)**2) for k,z in enumerate(dft(samples)))


def db(power):
    return 10*math.log10(max(power,1e-10))


def samples_plot(report, samples, x, title, unit):
    rows = [(a,z.real,z.imag) for a,z in zip(x,samples)]
    report.table("samples",title,[unit,"I","Q"],rows)
    report.chart(title,unit,"归一化振幅",[("I",[(a,i) for a,i,_ in rows]),("Q",[(a,q) for a,_,q in rows])])


def pulse_experiment(kind, p, seed, out):
    two = kind == "compression"
    fs = 80e6 if two else p["fs"]*1e6
    width = 1.6e-6 if two else .8e-6
    bandwidth = p["bandwidth"]*1e6
    tx = [chirp(n/fs,width,bandwidth) for n in range(round(fs*width))]
    targets = [(p["range"],(150/p["range"])**2 if two else 1)]
    if two:
        r2 = p["range"]+p["gap"]
        targets.append((r2,math.sqrt(p["rcs"])*(150/r2)**2))
    count = math.ceil(2*550/C*fs)+len(tx)+8
    rx = [0j]*count
    for distance, amplitude in targets:
        delay = 2*distance/C
        phase = cmath.exp(-1j*TAU*10e9*delay)
        for n in range(count):
            rx[n] += amplitude*phase*chirp(n/fs-delay,width,bandwidth)
    powers = [abs(z)**2 for z in correlate(rx,tx)]
    grid = C/(2*fs)
    peak = max(range(len(powers)),key=powers.__getitem__)
    out.values = {"最强峰测距 m":peak*grid,"往返时延 μs":2*p["range"]/C*1e6,
                  "距离网格 m":grid,"理想距离分辨率 m":C/(2*bandwidth)}
    if two:
        out.values["第一目标相对功率 dB"] = db(targets[0][1]**2)
    samples_plot(out,rx,[n/fs*1e6 for n in range(count)],"接收 I/Q","时间 μs")
    profile = [(i*grid,v) for i,v in enumerate(powers)]
    out.chart("距离响应","距离 m","归一化功率",[("匹配滤波",profile)])
    out.table("profile","各距离格功率",["range_m","power"],profile)
    out.notes.append("用 profile.csv 独立寻找局部极大值。只改一个参数重复实验，用两个报告比较峰与峰之间的谷、网格间距和理想分辨率。")


def velocity(kind, p, seed, out):
    wavelength = C/(p["carrier"]*1e9)
    fs,n = p["prf"],p["pulses"]
    noise = WebNoise(seed)
    samples = [tone(2*p["velocity"]/wavelength*i/fs)+noise.sample(10**(-p["snr"]/10)) for i in range(n)]
    spectrum = centered_power(samples,fs)
    f,_ = max(spectrum,key=lambda row:row[1])
    out.values = {"估计速度 m/s":f*wavelength/2,"速度网格 m/s":fs*wavelength/(2*n),
                  "无模糊区间正边界 m/s":fs*wavelength/4}
    samples_plot(out,samples,range(n),"慢时间 I/Q","脉冲编号")
    profile = [(f*wavelength/2,db(power)) for f,power in spectrum]
    out.chart("多普勒频谱","径向速度 m/s","功率 dB",[("功率谱",profile)])
    out.table("spectrum","多普勒频点",["velocity_m_s","power_dB"],profile)
    out.notes.append("用 samples.csv 相邻复样本的相位差估计速度，与全组频谱峰比较。保持速度和种子，只改变相干脉冲数并记录两种估计的误差。")


def beam(samples, angle, spacing):
    step = -spacing*math.sin(math.radians(angle))
    return sum(z*tone(n*step) for n,z in enumerate(samples))/len(samples)


def antenna(kind,p,seed,out):
    steer = kind == "beamforming"
    n,spacing = p["elements"],p["spacing"]
    noise = WebNoise(seed)
    signal = [tone(k*spacing*math.sin(math.radians(p["angle"]))) for k in range(n)]
    samples = signal if steer else [z+noise.sample(10**(-p["snr"]/10)) for z in signal]
    angles = [i/2 for i in range(-180,181)]
    direction = p["steer"] if steer else p["angle"]
    scan_samples = [tone(k*spacing*math.sin(math.radians(direction))) for k in range(n)] if steer else samples
    powers = [abs(beam(scan_samples,a,spacing))**2 for a in angles]
    peak = angles[max(range(len(powers)),key=powers.__getitem__)]
    out.values = ({"波束指向 °":direction,"合成输出功率 dB":db(abs(beam(samples,direction,spacing))**2)}
                  if steer else {"扫描角度 °":peak,"估计误差 °":peak-p["angle"],"孔径（波长）":(n-1)*spacing})
    rows = [(i,z.real,z.imag,math.degrees(cmath.phase(z))) for i,z in enumerate(samples)]
    out.chart("各接收通道相位","阵元编号","相位 °",[("相位",[(i,a) for i,_,_,a in rows])])
    out.table("channels","全部通道的复样本",["index","I","Q","phase_deg"],rows)
    out.chart("接收方向图" if steer else "扫描角谱","方位 °","归一化功率 dB",
              [("功率",[(a,max(-50,db(v))) for a,v in zip(angles,powers)])])
    out.table("angles","全部方位的线性功率",["angle_deg","power"],zip(angles,powers))
    out.notes.append("从 angles.csv 找出所有局部功率峰。改变阵元间距后，比较最高两处峰的角度和功率。通道相位表可用来核对相邻阵元的相位差。")


def fmcw(kind,p,seed,out):
    slope = p["bandwidth"]*1e6/(p["duration"]*1e-6)
    delay = 2*p["range"]/C
    fs,n = 10e6,256
    samples = []
    for k in range(n):
        t = delay+k/fs
        tx = cmath.exp(1j*math.pi*slope*t*t)
        rx = cmath.exp(1j*math.pi*slope*(t-delay)**2)
        samples.append(tx*rx.conjugate())
    spec = centered_power(samples,fs)
    f,_ = max(spec,key=lambda row:row[1])
    out.values = {"理论差拍 MHz":slope*delay/1e6,"读得差拍 MHz":f/1e6,
                  "按峰计算的距离 m":C*f/(2*slope),"距离网格 m":C*fs/(2*slope*n),
                  "发生混叠":abs(slope*delay)>=fs/2}
    samples_plot(out,samples,[k/fs*1e6 for k in range(n)],"去斜后的完整复样本","时间 μs")
    profile = [(hz/1e6,db(v)) for hz,v in spec]
    out.chart("差拍频谱","差拍频率 MHz","功率 dB",[("谱线",profile)])
    out.table("spectrum","差拍双边频谱",["frequency_MHz","power_dB"],profile)
    out.notes.append("在 samples.csv 比较首 80 点和完整 256 点，后者用于网页测距。差拍超出 ±5 MHz 时，峰给出折返频率，此时按该峰计算的距离不再有效。")
