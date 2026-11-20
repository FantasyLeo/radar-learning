"""生成和核查单通道 I/Q 记录，并从采样回放距离–速度图。"""
import math
import random
import struct
from itertools import groupby

from .files import load_json, save_json, write_table
from .numerics import C, TAU, complex_noise, dft, pulse, signed_bin, tone


def record(directory, velocity, distance, seed, noise):
    meta = dict(format="RadarLab-IQ-v1", axes=["pulse", "fast_time"], data_type="little-endian-float32-IQ",
                pulse_count=32, samples_per_pulse=64, sampling_Hz=100e6, repetition_Hz=400,
                carrier_Hz=24e9, propagation_m_s=C, window_start_s=0, template_samples=6,
                positive_speed="approaching", amplitude_unit="normalized", seed=seed)
    rng = random.Random(seed)
    wavelength = C/meta["carrier_Hz"]
    if min(distance, distance - velocity*(meta["pulse_count"]-1)/meta["repetition_Hz"]) <= 0:
        raise ValueError("轨迹穿过雷达原点，请增大距离或减小速度")
    with (directory/"iq.f32").open("wb") as handle:
        for p in range(meta["pulse_count"]):
            # 脉内冻结、逐脉冲更新；延迟包络和载波相位共用同一条路径。
            r = distance - velocity*p/meta["repetition_Hz"]
            delay = 2*r/C*meta["sampling_Hz"]
            phase = tone(-2*r/wavelength)
            for n in range(meta["samples_per_pulse"]):
                z = (12/r)**2 * phase * pulse(n-delay) + complex_noise(rng, noise)
                handle.write(struct.pack("<ff", z.real, z.imag))
    save_json(directory, "meta.json", meta)
    save_json(directory, "truth.json", {"range_first_pulse_m": distance, "velocity_m_s": velocity})


def read_record(directory):
    meta = load_json(directory, "meta.json")
    if (meta["format"] != "RadarLab-IQ-v1" or meta["data_type"] != "little-endian-float32-IQ"
            or meta["axes"] != ["pulse", "fast_time"] or meta["template_samples"] != 6):
        raise ValueError("需要课程约定的单通道脉冲 I/Q 和六样本参考模板")
    raw = (directory/"iq.f32").read_bytes()
    width, pulses = meta["samples_per_pulse"], meta["pulse_count"]
    if width < 6 or pulses < 2 or len(raw) != width*pulses*8:
        raise ValueError("文件字节数或维度有误；检查截断、帧数和数据类型")
    samples = [complex(i, q) for i, q in struct.iter_unpack("<ff", raw)]
    return meta, [samples[p*width:(p+1)*width] for p in range(pulses)]


def replay(directory, window):
    meta, pulses = read_record(directory)
    count = len(pulses)
    template = [pulse(n).conjugate() for n in range(meta["template_samples"])]
    gain = sum(abs(z)**2 for z in template)
    weights = [(1-math.cos(TAU*n/(count-1)))/2 if window == "hann" else 1 for n in range(count)]
    if sum(weights) == 0:
        raise ValueError("Hann 窗至少需要三个脉冲")
    rows = []
    best = (-1.0, 0.0, 0.0)
    for delay in range(len(pulses[0])-len(template)+1):
        r = (meta["window_start_s"]+delay/meta["sampling_Hz"])*meta["propagation_m_s"]/2
        series = [w*sum(x*y for x, y in zip(row[delay:], template))/gain
                  for row, w in zip(pulses, weights)]
        for k, z in enumerate(dft(series)):
            fd = signed_bin(k, count)*meta["repetition_Hz"]/count
            v = fd*meta["propagation_m_s"]/(2*meta["carrier_Hz"])
            power = abs(z/sum(weights))**2
            rows.append((r, v, power))
            if power > best[0]:
                best = (power, r, v)
    write_table(directory, "range_velocity", ["range_m", "approaching_velocity_m_s", "power"], rows)
    estimate = {"range_m": best[1], "velocity_m_s": best[2], "peak_power": best[0], "window": window,
                "estimator": "dominant peak, single-reflector exercise"}
    save_json(directory, "estimate.json", estimate)
    write_table(directory, "range_slice", ["range_m", "power"], ((r,p) for r,v,p in rows if v == best[2]))
    write_table(directory, "velocity_slice", ["velocity_m_s", "power"], ((v,p) for r,v,p in rows if r == best[1]))
    draw_range_velocity(directory, rows, best)
    return estimate


def draw_range_velocity(directory, rows, best):
    """输出可用浏览器离线打开的物理坐标热图。"""
    groups = [(r, sorted(group, key=lambda cell: cell[1])) for r, group in groupby(rows, key=lambda cell: cell[0])]
    left, top, width, height = 86, 42, 554, 310
    nx, ny = len(groups[0][1]), len(groups)
    dx, dy = width/nx, height/ny
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 435" font-family="sans-serif">',
           '<title>距离与径向速度，颜色为相对峰值功率</title><rect width="100%" height="100%" fill="white"/>',
           '<text x="80" y="26">距离–径向速度　｜　相对峰值功率 (dB)</text>']
    for j, (r, cells) in enumerate(groups):
        for i, (_,v,power) in enumerate(cells):
            db = 10*math.log10(max(power/max(best[0],1e-30),1e-6))
            frac = max(0, min(1,(db+60)/60))
            color = f"rgb({int(15+230*frac)},{int(35+125*frac)},{int(60-45*frac)})"
            svg.append(f'<rect x="{left+i*dx:.2f}" y="{top+(ny-1-j)*dy:.2f}" '
                       f'width="{dx+0.02:.2f}" height="{dy+0.02:.2f}" fill="{color}">'
                       f'<title>{r:.2f} m, {v:.3f} m/s, {db:.1f} dB</title></rect>')
    for j in {0, ny//2, ny-1}:
        svg.append(f'<text x="{left-8}" y="{top+(ny-j-.5)*dy+4:.2f}" text-anchor="end">{groups[j][0]:g}</text>')
    for i in {0, nx//2, nx-1}:
        svg.append(f'<text x="{left+(i+.5)*dx:.2f}" y="373" text-anchor="middle">{groups[0][1][i][1]:.3g}</text>')
    svg.extend(['<text x="285" y="395">径向速度 (m/s)，靠近为正</text>',
                '<text transform="translate(26,226) rotate(-90)">距离 (m)</text>',
                '<text x="86" y="423">色标：深蓝 ≤ −60 dB，橙色 0 dB。指向像素可读值。</text></svg>'])
    (directory/"range_velocity.svg").write_text("\n".join(svg), encoding="utf-8")


def diagnose(directory):
    """带正频率标记的已知小文件；生成三种盲测记录。"""
    size = 16
    known = [tone(3*n/size) for n in range(size)]
    for label, data in (("A",known),("B",[complex(z.imag,z.real) for z in known]),("C",known[:-1])):
        (directory/f"check_{label}.f32").write_bytes(b"".join(struct.pack("<ff",z.real,z.imag) for z in data))
    rows = []
    for label in ("A","B","C"):
        raw = (directory/f"check_{label}.f32").read_bytes()
        data = [complex(i,q) for i,q in struct.iter_unpack("<ff",raw)]
        if len(data)!=size:
            rows.append((label,len(raw),size*8,"","length mismatch"))
            continue
        transformed = dft(data)
        k = max(range(size),key=lambda j: abs(transformed[j]))
        rows.append((label,len(raw),size*8,signed_bin(k,size),"expected +3"))
    write_table(directory,"diagnosis",["file","bytes","expected_bytes","measured_signed_bin","check"],rows)


def score(directory):
    truth, estimate = load_json(directory, "truth.json"), load_json(directory, "estimate.json")
    errors = {"range_error_m": estimate["range_m"]-truth["range_first_pulse_m"],
              "velocity_error_m_s": estimate["velocity_m_s"]-truth["velocity_m_s"]}
    save_json(directory, "score.json", errors)
    return errors
