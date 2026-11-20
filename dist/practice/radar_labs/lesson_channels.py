"""室内小车教学数据的切片、通道标定、扫频与时分坐标。"""
import math

from .lesson_signals import centered_spectrum
from .numerics import C, tone


def cube(p, out):
    r,m,ch = p["range"],p["pulse"],p["channel"]
    def sample(r,m,ch):
        return sum(a*math.exp(-(r-pos)**2/1.7)*tone(k*m/16+ch*phase)
                   for pos,k,a,phase in ((7,2,1,.08),(16,-3,.6,-.13)))
    data = [[sample(i,j,ch) for i in range(24)] for j in range(16)]
    slow = [row[r] for row in data]
    spectra = [centered_spectrum([row[i] for row in data],16,16) for i in range(24)]
    frequency,amplitude = max(spectra[r],key=lambda row:row[1])
    out.values = {"所选样本 I":slow[m].real,"所选样本 Q":slow[m].imag,
                  "慢时间谱峰 Hz":frequency if amplitude>=.01 else "幅度过低，频率读数缺乏意义",
                  "所选距离峰幅度":amplitude}
    out.chart("当前脉冲的距离剖面","距离（m）","相对幅度",[("距离剖面",enumerate(map(abs,data[m])))],
              markers=[("当前距离",r,abs(slow[m]))])
    out.chart("当前距离的慢时间切片","脉冲下标","复分量",
              [("I",[(j,v.real) for j,v in enumerate(slow)]),("Q",[(j,v.imag) for j,v in enumerate(slow)])])
    cells = []
    for i,spec in enumerate(spectra):
        for f,a in spec:
            shade = round(min(a,1)*190)
            color = f"rgb({18+shade},{52+shade},{62+round(shade*.5)})"
            cells.append(f'<rect x="{55+i*14}" y="{24+int(7-f)*12}" width="14" height="12" fill="{color}"><title>{i} m，{f:g} Hz，幅度 {a:.6g}</title></rect>')
    out.figures.append('<figure><figcaption>距离–多普勒幅度图</figcaption><svg viewBox="0 0 435 252" role="img" aria-label="横轴距离 0 至 23 米，纵轴慢时间频率负 8 至正 7 赫兹">'
                       +''.join(cells)+f'<circle cx="{62+r*14}" cy="{30+int(7-frequency)*12}" r="4" fill="none" stroke="#ffa23c" stroke-width="2"/>'
                       +'<text x="9" y="33">+7 Hz</text><text x="9" y="214">−8 Hz</text><text x="55" y="235">0 m</text><text x="356" y="235">23 m</text></svg>'
                       +'<p>暗到亮对应相对幅度 0 到 1，圆圈标出所选列的最高格。指向任一格可读数。</p></figure>')
    out.table("cube_samples","所选通道的全部快慢时间复样本",["pulse","range_m","I","Q","amplitude"],
              [(j,i,v.real,v.imag,abs(v)) for j,row in enumerate(data) for i,v in enumerate(row)])
    out.table("map","二维幅度图的每一格",["range_m","slow_frequency_Hz","amplitude"],
              [(i,f,a) for i,spec in enumerate(spectra) for f,a in spec])
    rows = []
    for i in (7,16):
        for channel in range(3):
            seq = [sample(i,j,channel) for j in range(16)]
            f,a = max(centered_spectrum(seq,16,16),key=lambda row:row[1])
            rows.append((i,channel,seq[0].real,seq[0].imag,math.degrees(math.atan2(seq[0].imag,seq[0].real)),f,a))
    out.table("channels","两处反射点的跨通道对照",["range_m","channel","first_I","first_Q","first_phase_deg","peak_Hz","amplitude"],rows)
    out.notes.append("在 map.csv 固定所选距离，寻找最大幅度所在行，再去 cube_samples.csv 查同一距离的 16 个复样本。channels.csv 同时列出两处反射点的三个通道，比较首点相位与慢时间峰位。")


def monopulse(p, out):
    def response(angle,gain):
        left = math.exp(-.5*((angle+8)/12)**2)
        right = 10**(gain/20)*math.exp(-.5*((angle-8)/12)**2)
        return right+left,right-left,(right-left)/(right+left)
    curve = [(a,response(a,0)[2]) for a in range(-15,16)]
    def estimate(total,ratio):
        if total > .2 and curve[0][1] <= ratio <= curve[-1][1]:
            for (x,a),(y,b) in zip(curve,curve[1:]):
                if a <= ratio <= b:
                    return x+(ratio-a)/(b-a)*(y-x)
        return None
    total,diff,ratio = response(p["angle"],p["gain"])
    inferred = estimate(total,ratio)
    out.values = {"和通道":total,"差通道":diff,"差和比":ratio,"反查方位 °":inferred if inferred is not None else "超出标定域或和通道过弱"}
    beams = [(a,*response(a,p["gain"])) for a in range(-40,41)]
    out.chart("同时接收的和、差通道","参考方位（°）","相对复幅度的实部",
              [("和",[(a,s) for a,s,_,_ in beams]),("差",[(a,d) for a,_,d,_ in beams])])
    out.chart("理想标定曲线与当前读数","参考方位（°）","差／和（无量纲）",
              [("标定曲线",curve)],markers=[("试验读数",p["angle"],ratio)])
    out.table("channels","含当前通道偏差的扫描",["angle_deg","sum","difference","ratio"],beams)
    out.table("calibration","零增益偏差的标定表",["angle_deg","ratio"],curve)
    rows = []
    for g in (-3,-1.5,0,1.5,3):
        s,d,y = response(p["angle"],g)
        value = estimate(s,y)
        rows.append((g,s,d,y,value,value-p["angle"] if value is not None else None))
    out.table("gain_bias","保持方位时的通道失配误差",["gain_dB","sum","difference","ratio","estimate_deg","error_deg"],rows)
    out.notes.append("在 calibration.csv 找到包围当前比值的相邻两行，线性插值复核反查方位。gain_bias.csv 改变右通道增益，估计超出标定范围时留空。将参考方位调到 0° 可直接观察零点偏移。")


def chirp(p, out):
    slope = p["slope"]*1e12
    def readings(speed):
        fd = 2*speed/.0125
        beat = slope*2*p["r"]/C+fd
        return fd,beat,(beat*C/(2*slope)-p["r"])*100
    fd,beat,bias = readings(p["speed"])
    seq = [tone(fd*n*.0005) for n in range(16)]
    out.values = {"单次差拍 kHz":beat/1000,"慢时间频率 Hz":fd,"按静止关系测距的偏差 cm":bias}
    out.chart("同一快时间位置的跨扫频样本","扫频下标","归一化复分量",
              [("I",[(n,z.real) for n,z in enumerate(seq)]),("Q",[(n,z.imag) for n,z in enumerate(seq)])])
    out.table("samples","当前速度的跨扫频样本",["n","time_ms","I","Q"],[(n,n*.5,z.real,z.imag) for n,z in enumerate(seq)])
    out.table("speed_sweep","固定距离和斜率的正负速度对照",["speed_away_m_s","slow_Hz","beat_Hz","static_range_bias_cm"],
              [(v/4,*readings(v/4)) for v in range(-12,13)])
    out.notes.append("从 samples.csv 读相邻样本相位差，除以扫频间隔 0.5 ms 并将圈数换成赫兹。speed_sweep.csv 对照等大正负速度的差拍与静止测距偏差，远离为正。")


def virtual_array(p, out):
    def row(tx,rx,spacing,speed):
        return 2*tx+rx,tx,rx,tx*.5,tx*spacing+rx,tx*.0005*2*speed/.0125*360
    rows = [row(tx,rx,p["spacing"],p["v"]) for tx in range(2) for rx in range(2)]
    index,tx,rx,time,pos,phase = rows[2*p["tx"]+p["rx"]]
    out.values = {"发射时刻 ms":time,"组合编号":index,"虚拟位置（半波长）":pos,"运动相位 °":phase}
    out.chart("收发组合与虚拟位置","虚拟位置（半波长）","组合编号",
              [("端口映射",[(v[4],v[0]) for v in rows])],markers=[("所选组合",pos,index)])
    out.table("port_map","四组收发组合",["index","tx","rx","time_ms","position_half_wavelength","motion_phase_deg"],rows)
    scan = [(s,v,*row(tx,rx,s,v)) for s in (1,2) for v in (-2,0,2) for tx in range(2) for rx in range(2)]
    out.table("scan","两种间距和三种速度的逐端口对照",
              ["spacing","speed_away_m_s","index","tx","rx","time_ms","position_half_wavelength","motion_phase_deg"],scan)
    out.notes.append("在 scan.csv 先筛选间距 1 和 +2 m/s。找到虚拟位置相同而发射时刻不同的两行，计算相位差；再筛选静止或 −2 m/s，验证运动项归零或变号。")
