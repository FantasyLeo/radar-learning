"""Radar Lab 离线练习。Python 3.8+，仅用标准库；运行 python radar_course.py -h。"""
import argparse
import bisect
import cmath
import csv
import json
import math
import random
import struct
import tempfile
from itertools import groupby
from pathlib import Path


C = 300_000_000.0  # 教学近似，m/s
TAU = 2.0 * math.pi


def tone(cycles):
    return cmath.exp(1j * TAU * cycles)


def dft(samples, size=None, inverse=False):
    """直接求和；正变换不缩放，逆变换除以长度；size 可用于补零。"""
    size = len(samples) if size is None else size
    if size < len(samples):
        raise ValueError("DFT 长度小于样本数")
    sign = 1 if inverse else -1
    return [sum(x * tone(sign * k * n / size) for n, x in enumerate(samples))
            / (size if inverse else 1) for k in range(size)]


def signed_bin(index, size):
    return (index + size // 2) % size - size // 2


def write_table(directory, name, columns, rows):
    with (directory / (name + ".csv")).open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(columns)
        writer.writerows(rows)


def save_json(directory, name, obj):
    (directory / name).write_text(json.dumps(obj, ensure_ascii=False, indent=2),
                                  encoding="utf-8")


def load_json(directory, name):
    return json.loads((directory / name).read_text(encoding="utf-8"))


def signals(directory):
    samples = [1, 0, -1, 0]
    transform = dft(samples)
    reconstructed = dft(transform, inverse=True)
    assert max(abs(a-b) for a, b in zip(samples, reconstructed)) < 1e-12
    write_table(directory, "four_points", ["index", "x", "DFT_real", "DFT_imag", "reconstructed"],
                ((k, x, z.real, z.imag, y.real) for k, (x, z, y)
                 in enumerate(zip(samples, transform, reconstructed))))
    iq = [tone(600 * n / 1000) for n in range(20)]
    write_table(directory, "rotating_iq", ["time_s", "I", "Q", "after_90deg_I", "after_90deg_Q"],
                ((n/1000, z.real, z.imag, -z.imag, z.real) for n, z in enumerate(iq)))
    spectrum = dft(iq)
    peak = max(range(len(iq)), key=lambda k: abs(spectrum[k]))
    assert signed_bin(peak, len(iq)) * 1000 / len(iq) == -400
    rows = []
    for count, size, window in [(32, 32, "rect"), (32, 256, "rect"),
                                (128, 256, "rect"), (128, 256, "hann")]:
        dual = [tone(100*n/1000) + tone(118*n/1000) for n in range(count)]
        weights = [(1-math.cos(TAU*n/(count-1)))/2 if window == "hann" else 1
                   for n in range(count)]
        spectrum = dft([x*w for x, w in zip(dual, weights)], size)
        rows.extend((count, count/1000, size, window, k*1000/size, abs(z)/sum(weights))
                    for k, z in enumerate(spectrum[:size//2]))
    write_table(directory, "two_tones", ["samples", "duration_s", "DFT_size", "window",
                                          "frequency_Hz", "amplitude"], rows)
    template = [1, 1j, -1]
    received = [0]*3 + template + [0]*2
    impulse = [z.conjugate() for z in reversed(template)]
    length = len(received) + len(impulse) - 1
    direct = [sum(received[n-k]*v for k, v in enumerate(impulse) if 0 <= n-k < len(received))
              for n in range(length)]
    product = [x*y for x, y in zip(dft(received, length), dft(impulse, length))]
    via_spectrum = dft(product, inverse=True)
    peak_index = max(range(length), key=lambda n: abs(direct[n]))
    assert peak_index-len(template)+1 == 3
    assert max(abs(x-y) for x, y in zip(direct, via_spectrum)) < 1e-10
    write_table(directory, "correlation", ["index", "lag_samples", "direct_abs", "DFT_abs"],
                ((n, n-len(template)+1, abs(x), abs(y))
                 for n, (x, y) in enumerate(zip(direct, via_spectrum))))


def pulse(u):
    """带有缓变包络的教学脉冲，时间 u 以采样间隔计。"""
    if not 0 <= u < 6:
        return 0j
    return math.sin(math.pi*u/6)**2 * tone(u*u/32)


def paths(directory):
    sampling = 100e6
    rows = []
    for distance in (12.0, 12.75, 24.0):
        delay_samples = 2*distance/C * sampling
        amplitude = (12/distance)**2
        reference = [pulse(n) for n in range(6)]
        echoes = [amplitude*pulse(n-delay_samples) for n in range(40)]
        gated = [z if n >= 15 else 0j for n, z in enumerate(echoes)]
        for n, z in enumerate(echoes):
            corr = sum(x * y.conjugate() for x, y in zip(gated[n:], reference))
            rows.append((distance, n/sampling, n, delay_samples, abs(pulse(n)), abs(z),
                         abs(amplitude*pulse(n-round(delay_samples))), abs(gated[n]), abs(corr),
                         abs(z+(-z))))
    write_table(directory, "path_budget", ["range_m", "time_s", "sample", "delay_samples", "tx_abs",
                "echo_abs", "rounded_echo_abs", "gated_abs", "correlation_abs", "antiphase_sum_abs"], rows)


def complex_noise(rng, power):
    scale = math.sqrt(power/2)
    return complex(rng.gauss(0, scale), rng.gauss(0, scale))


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


def wilson_interval(hits, count):
    """二项比例的 Wilson 95% 区间。"""
    z = 1.95996398454
    rate = hits/count
    den = 1+z*z/count
    center = (rate+z*z/(2*count))/den
    half = z*math.sqrt(rate*(1-rate)/count+z*z/(4*count*count))/den
    return max(0, center-half), min(1, center+half)


def statistics(directory, seed):
    rng = random.Random(seed)
    count = 4000
    absent = [abs(complex_noise(rng, 1))**2 for _ in range(count)]
    present = [abs(2+complex_noise(rng, 1))**2 for _ in range(count)]
    rows = []
    for threshold in (0, 0.5, 1, 2, 3, 4, 6, 8, 12, 20):
        fa = sum(x > threshold for x in absent)
        hits = sum(x > threshold for x in present)
        rows.append((threshold, count, fa, hits, fa/count, hits/count,
                     *wilson_interval(fa, count), *wilson_interval(hits, count)))
    write_table(directory, "roc", ["threshold", "trials_each", "false_alarms", "hits",
                "Pfa", "Pd", "Pfa_low", "Pfa_high", "Pd_low", "Pd_high"], rows)
    training, guard, pfa = 8, 2, 0.01
    factor = 2*training*(pfa**(-1/(2*training))-1)
    results = []
    for scene in ("uniform_empty", "background_step", "nearby_reflectors"):
        counts = {"fixed": [0,0,0,0], "ca_cfar": [0,0,0,0]}
        frames = 300
        active = {28: 2, 34: 4} if scene == "nearby_reflectors" else {}
        for _ in range(frames):
            power = [abs(active.get(k,0)+complex_noise(rng, 4 if scene=="background_step" and k>=32 else 1))**2
                     for k in range(64)]
            for k in range(training+guard, len(power)-training-guard):
                background = power[k-training-guard:k-guard] + power[k+guard+1:k+guard+1+training]
                thresholds = {"fixed": -math.log(pfa), "ca_cfar": factor*sum(background)/len(background)}
                for method, threshold in thresholds.items():
                    total = counts[method]
                    # 分母仅统计实施检测的 CUT；两种算法用相同边缘规则。
                    if k in active:
                        total[2] += power[k] > threshold
                        total[3] += 1
                    else:
                        total[0] += power[k] > threshold
                        total[1] += 1
        for method, (fa, empty_count, hits, target_count) in counts.items():
            results.append((scene,method,fa,empty_count,fa/empty_count,fa/frames,hits,target_count,
                            hits/target_count if target_count else ""))
    write_table(directory, "cfar", ["scene", "method", "false_alarms", "empty_cells", "Pfa_cell",
                "false_alarms_per_frame", "hits", "target_cells", "Pd"], results)


def array_examples(directory):
    def channels(angle_deg, phase_bias=0):
        u = math.sin(math.radians(angle_deg))
        return [tone(n*u/2 + (phase_bias/360 if n == 1 else 0)) for n in range(2)]

    def ratio(pair):
        total = pair[1]+pair[0]
        return ((pair[1]-pair[0])/total).imag if abs(total)>1e-8 else None

    angles = list(range(-25, 26, 5))
    curve = [ratio(channels(angle)) for angle in angles]
    write_table(directory, "angle_calibration", ["angle_deg", "imag_difference_over_sum"], zip(angles,curve))
    rows = []
    for true_deg in (-40, -17, 0, 12, 40, 90):
        for bias, corrected in [(0,False),(12,False),(12,True)]:
            pair = channels(true_deg,bias)
            if corrected:
                pair[1] *= tone(-bias/360)
            value = ratio(pair)
            angle = None
            if value is not None and curve[0] <= value <= curve[-1]:
                i = min(max(1, bisect.bisect_left(curve, value)), len(curve)-1)
                f = (value-curve[i-1])/(curve[i]-curve[i-1])
                angle = angles[i-1] + f*(angles[i]-angles[i-1])
            rows.append((true_deg,bias,corrected,value,angle,
                         angle-true_deg if angle is not None else "", "valid" if angle is not None else "outside"))
    write_table(directory, "angle_blind_test", ["reference_deg", "bias_deg", "corrected", "ratio",
                "estimated_deg", "error_deg", "status"], rows)
    rows = []
    for tx, tx_x in enumerate((0, 1)):
        for rx, rx_x in enumerate((0, 0.5, 1)):
            rows.append((tx, rx, tx*0.001, tx_x, rx_x, tx_x+rx_x))
    write_table(directory, "mimo_port_map", ["tx", "rx", "event_time_s", "tx_wavelengths",
                "rx_wavelengths", "virtual_wavelengths"], rows)


def fmcw(directory):
    # 近似单上扫频模型：TX 乘以 conj(RX)，正靠近产生负的多普勒贡献。
    fc, bandwidth, sweep_time, fs, nfft = 24e9, 150e6, 0.001, 100_000, 1000
    slope = bandwidth/sweep_time
    rows = []
    for v in (0.0,0.75,-0.75):
        r = 12
        beat = slope*2*r/C - 2*v*fc/C
        samples = [tone(beat*n/fs) for n in range(round(sweep_time*fs))]
        spectrum = dft(samples,nfft)
        for k,z in enumerate(spectrum[:nfft//2]):
            f = k*fs/nfft
            rows.append((r,v,beat,f,C*f/(2*slope),abs(z)/len(samples)))
    write_table(directory, "fmcw", ["true_range_m", "approaching_speed_m_s", "expected_beat_Hz",
                "frequency_Hz", "static_formula_range_m", "amplitude"], rows)


def design(directory):
    rows = []
    for count in (16, 32, 64):
        prf, fc, fast_samples, channels = 400, 24e9, 64, 1
        duration = count/prf
        grid = C*prf/(2*fc*count)
        rows.append((count, duration, 1/duration, grid, count*fast_samples*channels*8,
                     1/duration >= 10, grid <= 0.1))
    write_table(directory, "design", ["pulse_count", "acquisition_s", "max_nonoverlap_updates_Hz",
                "velocity_grid_m_s", "bytes_per_frame", "meets_10_Hz", "meets_grid_0p1_m_s"], rows)


def selftest():
    with tempfile.TemporaryDirectory() as tmp:
        directory = Path(tmp)
        signals(directory)
        paths(directory)
        array_examples(directory)
        statistics(directory, 11)
        diagnose(directory)
        design(directory)
        fmcw(directory)
        for velocity in (0.0, 0.625, -0.625):
            record(directory, velocity, 12.0, 7, 0)
            (directory/"truth.json").rename(directory/"reference.json")
            first = replay(directory, "rect")
            (directory/"reference.json").rename(directory/"truth.json")
            errors = score(directory)
            assert abs(errors["range_error_m"]) < 1e-9 and abs(errors["velocity_error_m_s"]) < 1e-9
            assert replay(directory,"hann")["velocity_m_s"] == first["velocity_m_s"]
        path = directory/"iq.f32"
        path.write_bytes(path.read_bytes()[:-8])
        try:
            read_record(directory)
        except ValueError:
            pass
        else:
            raise AssertionError("截断记录应被拒绝")
        print("PASS: signal, path, variance experiments, waveform, array, file replay and truth isolation")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["signals","paths","diagnose","record","replay","score","stats",
                        "array","fmcw","design","all","selftest"])
    parser.add_argument("--out", type=Path, default=Path("radar-output"), help="该次练习的输入/输出目录")
    parser.add_argument("--velocity", type=float, default=0.625, help="靠近为正，m/s")
    parser.add_argument("--distance", type=float, default=12.0, help="首脉冲距离，m")
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("--noise", type=float, default=0.0001, help="每个复采样的平均噪声功率")
    parser.add_argument("--window", choices=["rect","hann"], default="rect")
    args = parser.parse_args()
    if args.action == "selftest":
        selftest()
        return
    if not all(math.isfinite(v) for v in (args.distance,args.velocity,args.noise)) or args.distance <= 0 or args.noise < 0:
        parser.error("距离须为有限正数，速度须有限，噪声功率须为有限非负数")
    directory = args.out
    directory.mkdir(parents=True, exist_ok=True)
    # 纯回放只读取元数据与采样，不引用真值或生成器的场景参数。
    actions = {"signals": lambda: signals(directory), "paths": lambda: paths(directory),
               "diagnose": lambda: diagnose(directory),
               "record": lambda: record(directory,args.velocity,args.distance,args.seed,args.noise),
               "replay": lambda: replay(directory,args.window), "score": lambda: score(directory),
               "stats": lambda: statistics(directory,args.seed), "array": lambda: array_examples(directory),
               "fmcw": lambda: fmcw(directory), "design": lambda: design(directory)}
    for name in (actions if args.action=="all" else [args.action]):
        result = actions[name]()
        print(name, result if result else str(directory.resolve()))


if __name__ == "__main__":
    main()
