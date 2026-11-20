"""与网页教学帧对照，同一数据上保留三维样本及全图切片。"""
import cmath
import math

from cart_project import spectra
from .lab_signal import WebNoise, beam, chirp, db
from .numerics import C, TAU, signed_bin
from .recordings import draw_range_velocity


def pipeline(p,seed,out,directory):
    fs,width,bandwidth = 40e6,.8e-6,20e6
    prf,fc,ports,pulses,count = 2000,10e9,8,32,192
    delay = 2*p["range"]/C
    pulse = [chirp(n/fs-delay,width,bandwidth) for n in range(count)]
    transmit = [chirp(n/fs,width,bandwidth) for n in range(round(fs*width))]
    cube = []
    for m in range(pulses):
        channels = []
        for ch in range(ports):
            phase = TAU*(2*p["velocity"]*fc/C)*m/prf+TAU*.5*ch*math.sin(math.radians(p["angle"]))
            rotation = cmath.exp(1j*(phase-TAU*fc*delay))
            noise = WebNoise(seed+m*ports+ch)
            channels.append([z*rotation+noise.sample(10**(-p["snr"]/10)) for z in pulse])
        cube.append(channels)
    vectors,power = spectra({"shape":[pulses,ports,count]},cube,transmit)
    dr,dv = C/(2*fs),prf/pulses*C/(2*fc)
    rows = [(r*dr,signed_bin(k,pulses)*dv,row[k]) for r,row in enumerate(power)
            for k in sorted(range(pulses),key=lambda i:signed_bin(i,pulses))]
    r,k = max(((r,k) for r,row in enumerate(power) for k in range(pulses)), key=lambda rk:power[rk[0]][rk[1]])
    peak = power[r][k]
    ordered = sorted(row[2] for row in rows)
    threshold = 16*ordered[len(ordered)//2]
    angles = [n/2 for n in range(-180,181)]
    scan = [abs(beam(vectors[r][k],a,.5))**2 for a in angles]
    angle = angles[max(range(len(scan)),key=scan.__getitem__)]
    detected = peak>threshold
    out.values = {"检出":detected,"候选功率 dB":db(peak),"门限 dB":db(threshold),
                  "距离估计 m":r*dr if detected else None,
                  "速度估计 m/s":signed_bin(k,pulses)*dv if detected else None,
                  "方位估计 °":angle if detected else None,"距离网格 m":dr,"速度网格 m/s":dv}
    out.table("samples","完整复数据立方体",["pulse","rx","fast","I","Q"],
              [(m,ch,n,z.real,z.imag) for m,channels in enumerate(cube)
               for ch,seq in enumerate(channels) for n,z in enumerate(seq)])
    out.table("map","所有距离与速度单元",["range_m","velocity_m_s","power"],rows)
    out.table("angles","候选单元的角谱",["angle_deg","power"],zip(angles,scan))
    draw_range_velocity(directory,rows,(peak,))
    out.figures.append('<figure><figcaption>距离–速度功率图</figcaption><a href="range_velocity.svg"><img width="100%" src="range_velocity.svg" alt="横轴为靠近速度，纵轴为距离。点击可打开逐格读数图。"></a></figure>')
    out.chart("候选单元的角谱","方位 °","功率 dB",[("扫描功率",[(a,max(-60,db(v))) for a,v in zip(angles,scan)])])
    out.notes.append("报告热图的显示下限是 −60 dB，网页是 −45 dB。map.csv 中的线性功率保留全部精度。将门限以下的候选格与有效检测区分，再沿选中距离或速度取完整切片。")
