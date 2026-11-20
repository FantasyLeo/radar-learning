"""字节、帧率与有限次随机试验的读数。"""
import math
import struct

from .lesson_signals import centered_spectrum
from .numerics import TAU, tone


def recorder(p, out):
    frame = p["fast"] * p["slow"] * p["channels"] * 4
    demand = frame*p["rate"]/1e6
    out.values = {"每帧字节 B":frame,"理想数据率 MB/s":demand,
                  "吞吐余量 MB/s":p["link"]-demand,"帧周期 ms":1000/p["rate"]}
    rows = [(rate,frame*rate/1e6,p["link"],p["link"]-frame*rate/1e6) for rate in range(1,31)]
    out.table("throughput","数据率与预算",["rate_fps","demand_MB_s","budget_MB_s","margin_MB_s"],rows)
    out.chart("原始记录对吞吐的要求","帧率（帧/s）","十进制 MB/s",
              [("样本数据率",[(r,d) for r,d,_,_ in rows]),("接口预算",[(r,b) for r,_,b,_ in rows])],
              markers=[("当前帧率",p["rate"],demand)])
    # 给定每帧附加字节与整数帧率，检验边界前后的一对速率。
    rates = []
    for overhead in (0,32,128,512):
        total = frame+overhead
        limit = int(p["link"]*1_000_000//total)
        rates.append((overhead,total,limit,total*limit/1e6,total*(limit+1)/1e6))
    out.table("frame_limits","计入固定帧头后的最大整数帧率",["header_B","total_frame_B","max_fps","demand_at_limit_MB_s","next_fps_MB_s"],rates)
    out.notes.append("在 throughput.csv 对照当前帧率与预算。frame_limits.csv 再计入每帧 0、32、128、512 字节开销，逐行核对最大整数帧率还能满足预算，而再加一帧每秒就会超出。表中只计算吞吐上限。")


def unpack(p, out):
    raw = b"".join(struct.pack("<hh",round(1000*tone(4*n/32).real),round(1000*tone(4*n/32).imag)) for n in range(16))
    def decode(big,swap):
        cells = struct.iter_unpack(">hh" if big else "<hh",raw)
        return [complex(b,a) if swap else complex(a,b) for a,b in cells]
    z = decode(p["big"],p["swap"])
    spec = centered_spectrum(z,32,16)
    peak = max(spec,key=lambda row:row[1])
    out.values = {"前八字节（十六进制）":raw[:8].hex(" "),"首点 I":int(z[0].real),"首点 Q":int(z[0].imag),
                  "最高幅度谱线 Hz":peak[0],"峰幅度（ADC 计数）":peak[1]}
    out.chart("解码后的有符号幅度谱","频率（Hz）","幅度（ADC 计数）",[("幅度谱",spec)],markers=[("最高谱线",*peak)])
    out.table("samples","各样本的四个原始字节及解码值",["n","bytes_hex","I","Q"],
              [(n,raw[4*n:4*n+4].hex(" "),int(v.real),int(v.imag)) for n,v in enumerate(z)])
    out.table("spectrum","按当前格式解码后的频谱",["frequency_Hz","amplitude_counts"],spec)
    rows = []
    for big in (0,1):
        for swap in (0,1):
            decoded = decode(big,swap)
            f,amp = max(centered_spectrum(decoded,32,16),key=lambda row:row[1])
            rows.append((big,swap,decoded[0].real,decoded[0].imag,f,amp,sum(abs(v)**2 for v in decoded)/16))
    out.table("format_grid","四种解码组合的峰与平均功率",["big","swap","I0","Q0","peak_Hz","peak_amplitude","mean_power_counts2"],rows)
    out.notes.append("在 samples.csv 用前四字节手算第一个复样本。format_grid.csv 复用同一份字节做四种解码，对比只调换 I/Q 时的平均功率与谱峰符号，再比较只改端序的读数。")


def noise_pairs():
    """与网页使用相同的 32 位线性同余生成器和复高斯变换。"""
    state = 9237
    def uniform():
        nonlocal state
        state = (1664525*state+1013904223) % (2**32)
        return (state+.5)/2**32
    while True:
        radius,angle = math.sqrt(-math.log(uniform())),TAU*uniform()
        yield complex(radius*math.cos(angle),radius*math.sin(angle))


def detection(p, out):
    noise = noise_pairs()
    amp = 10**(p["snr"]/20)
    n,cut = p["n"],p["threshold"]
    h0,h1 = [],[]
    for _ in range(n):
        h0.append(abs(next(noise))**2)
        h1.append(abs(next(noise)+amp)**2)
    def hits(values,threshold):
        return sum(x > threshold for x in values)
    fa,hit = hits(h0,cut),hits(h1,cut)
    highest = max(max(h0),max(h1))+.001
    rows = []
    for i in range(81):
        t = highest*(1-i/80)**2
        rows.append((t,hits(h0,t)/n,hits(h1,t)/n))
    out.values = {"每种假设的试验数":n,"纯噪声虚警数":fa,"有反射检出数":hit,"虚警比例":fa/n,"检出比例":hit/n}
    out.chart("接收机工作特性（ROC）","虚警概率","检出概率",
              [("扫描门限",[(a,b) for _,a,b in rows]),("随机猜测",[(0,0),(1,1)])],
              markers=[("当前门限",fa/n,hit/n)])
    out.table("roc","80 段门限扫描",["threshold","Pfa","Pd"],rows)
    out.table("trials","每次试验的两种功率读数",["trial","noise_power","signal_noise_power","false_alarm","detected"],
              [(i,a,b,int(a>cut),int(b>cut)) for i,(a,b) in enumerate(zip(h0,h1))])
    rows = [(k,hits(h0[:k],cut)/k,math.exp(-cut),hits(h1[:k],cut)/k) for k in sorted({16,32,64,128,n//2,n})]
    out.table("sample_size","有限样本的虚警比例与理论概率",["n","empirical_Pfa","expected_Pfa","empirical_Pd"],rows)
    out.notes.append("用 trials.csv 统计超过门限的行数。sample_size.csv 逐步扩大样本量，比较经验虚警比例与理论值 exp(−门限)。归一化纯复高斯噪声的功率服从均值为 1 的指数分布。有限次抽样的误差可在相邻两行增大。")
