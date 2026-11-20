"""E3–E4 室内小车项目。Python 3.8+；与 radar_course.py 放在同一目录。"""
import argparse
import json
import math
import random
import struct
import tempfile
from pathlib import Path

from radar_labs.files import load_json, save_json
from radar_labs.numerics import C, complex_noise, pulse, signed_bin, tone


# 模拟慢速小车上的点反射物。距离单位 m，靠近速度 m/s，方位角 °，最后一列为散射初相（周）。
SCENES = {"empty": [], "one": [(12, .3125, 15, 0)],
          "separated": [(12, .3125, 15, 0), (18, 0, -20, .125)],
          "adjacent": [(12, 0, 8, 0), (12.15, 0, 8, 0)]}


def generate(folder, scene, seed, noise, gain_error):
    folder.mkdir(parents=True, exist_ok=True)
    count, ports, width = 16, 4, 40
    fs, prf, fc = 100e6, 400.0, 24e9
    positions = [i/2 for i in range(ports)]  # 以波长计，等距线阵
    cfg = {"format": "cart-multirx-v1", "axes": ["pulse","rx","fast_time"], "shape": [count,ports,width],
           "encoding": "little-endian float32 IQ", "sampling_Hz": fs, "repetition_Hz": prf,
           "carrier_Hz": fc, "c_m_s": C, "rx_wavelengths": positions, "template": "sine-chirp-6",
           "window_start_s": 0, "direction": "positive toward receiver; broadside zero"}
    rng = random.Random(seed)
    truth = [{"id": i+1, "range_m": r, "velocity_m_s": v, "angle_deg": a}
             for i,(r,v,a,_) in enumerate(SCENES[scene])]
    with (folder/"multirx.f32").open("wb") as handle:
        for p in range(count):
            for rx,x in enumerate(positions):
                samples = [0j]*width
                for r0,v,angle,phase0 in SCENES[scene]:
                    r = r0 - v*p/prf
                    delay = 2*r*fs/C
                    phase = phase0 - 2*r*fc/C + x*math.sin(math.radians(angle))
                    scale = (12/r)**2*tone(phase)
                    for n in range(max(0,math.ceil(delay)),min(width,math.ceil(delay+6))):
                        samples[n] += scale*pulse(n-delay)
                gain = 10**(gain_error/20) if rx == 1 else 1
                for sample in samples:
                    z = gain*sample + complex_noise(rng,noise)
                    handle.write(struct.pack("<ff",z.real,z.imag))
    save_json(folder,"meta.json",cfg)
    save_json(folder,"truth.json",{"objects":truth,"generator":{"scene":scene,"seed":seed,
              "mean_complex_noise_power":noise,"second_rx_gain_error_db":gain_error}})


def read_iq(folder):
    cfg = load_json(folder,"meta.json")
    count,ports,width = cfg["shape"]
    if (cfg["format"] != "cart-multirx-v1" or cfg["axes"] != ["pulse","rx","fast_time"]
            or cfg["encoding"] != "little-endian float32 IQ" or cfg["template"] != "sine-chirp-6"
            or count < 2 or ports < 2 or width < 6 or len(cfg["rx_wavelengths"]) != ports):
        raise ValueError("不支持的数据格式、维度或模板")
    raw = (folder/"multirx.f32").read_bytes()
    if len(raw) != count*ports*width*8:
        raise ValueError("原始采样字节数与元数据不一致")
    flat = iter(complex(i,q) for i,q in struct.iter_unpack("<ff",raw))
    iq = [[[next(flat) for _ in range(width)] for _ in range(ports)] for _ in range(count)]
    return cfg,iq


def spectra(cfg, iq, transmit=None):
    count,ports,width = cfg["shape"]
    if transmit is None:
        transmit = [pulse(n) for n in range(6)]
    template = [z.conjugate() for z in transmit]
    energy = sum(abs(x)**2 for x in template)
    basis = [[tone(-p*k/count)/count for p in range(count)] for k in range(count)]
    cube = []
    power = []
    for delay in range(width-len(template)+1):
        slow = [[sum(iq[p][rx][delay+n]*h for n,h in enumerate(template))/energy
                 for p in range(count)] for rx in range(ports)]
        cells = [[sum(a*b for a,b in zip(series,rotations)) for series in slow] for rotations in basis]
        cube.append(cells)
        power.append([sum(abs(z)**2 for z in cell)/ports for cell in cells])
    return cube,power


def estimate_angle(z, spacing):
    # 同时刻的两个物理通道形成和差，零度时差通道为零。只报告 ±30° 的标定域。
    total = z[0]+z[1]
    if abs(total) <= 1e-5*max(abs(z[0]),abs(z[1]),1e-12) or spacing <= 0:
        return None
    ratio = ((z[1]-z[0])/total).imag
    u = math.atan(ratio)/(math.pi*spacing)
    return math.degrees(math.asin(u)) if abs(u) <= .5 else None


def replay(folder, threshold):
    cfg,iq = read_iq(folder)
    cube,power = spectra(cfg,iq)
    count,_,_ = cfg["shape"]
    dr = cfg["c_m_s"]/(2*cfg["sampling_Hz"])
    dv = cfg["c_m_s"]*cfg["repetition_Hz"]/(2*cfg["carrier_Hz"]*count)
    results = []
    for r,row in enumerate(power):
        for k,value in enumerate(row):
            if value <= threshold:
                continue
            # 局部 3×3 极大值；速度索引周期连接，距离边界截断。平顶按较小索引优先。
            neighbours = [(rr,(k+offset)%count) for rr in range(max(0,r-1),min(len(power),r+2))
                          for offset in (-1,0,1)]
            if any((power[rr][kk],-rr,-kk) > (value,-r,-k) for rr,kk in neighbours):
                continue
            cell = cube[r][k]
            spacing = cfg["rx_wavelengths"][1]-cfg["rx_wavelengths"][0]
            results.append({"range_m":r*dr + cfg["window_start_s"]*cfg["c_m_s"]/2,
                            "velocity_m_s":signed_bin(k,count)*dv,"angle_deg":estimate_angle(cell,spacing),
                            "peak_power":value,"range_index":r,"doppler_index":k,
                            "complex_rx":[[z.real,z.imag] for z in cell]})
    output = {"threshold":threshold,"power_unit":"normalized; mean across channel powers",
              "range_cell_m":dr,"speed_cell_m_s":dv,"detections":results}
    save_json(folder,"detections.json",output)
    return output


def score(folder):
    report = load_json(folder,"detections.json")
    objects = load_json(folder,"truth.json")["objects"]
    detections = report["detections"]
    # 在一个距离格、一个速度格的门内，先最大化配对数，再最小化归一化平方误差。
    # 本教具真值至多两个点。以真值占用掩码保存候选，避免顺序贪心重复认领一个检测。
    states = {0:(0.0,[])}
    for j,det in enumerate(detections):
        updated = dict(states)
        for mask,(cost,pairs) in states.items():
            for i,obj in enumerate(objects):
                if mask & (1<<i):
                    continue
                er = (det["range_m"]-obj["range_m"])/report["range_cell_m"]
                ev = (det["velocity_m_s"]-obj["velocity_m_s"])/report["speed_cell_m_s"]
                if abs(er)>1 or abs(ev)>1:
                    continue
                new_mask = mask | (1<<i)
                candidate = (cost+er*er+ev*ev,pairs+[(i,j)])
                if new_mask not in updated or candidate < updated[new_mask]:
                    updated[new_mask] = candidate
        states = updated
    _,pairs = min(states.values(),key=lambda entry:(-len(entry[1]),entry[0],entry[1]))
    matches = []
    for i,j in pairs:
        t,d = objects[i],detections[j]
        matches.append({"truth_id":t["id"],"detection_index":j,"range_error_m":d["range_m"]-t["range_m"],
                        "velocity_error_m_s":d["velocity_m_s"]-t["velocity_m_s"],
                        "angle_error_deg":None if d["angle_deg"] is None else d["angle_deg"]-t["angle_deg"]})
    missed = [o["id"] for i,o in enumerate(objects) if all(a!=i for a,_ in pairs)]
    false = [j for j in range(len(detections)) if all(b!=j for _,b in pairs)]
    result = {"matches":matches,"missed_truth_ids":missed,"false_detection_indices":false}
    save_json(folder,"score.json",result)
    return result


def selftest():
    with tempfile.TemporaryDirectory() as directory:
        for name,expected_hits,expected_misses in [("empty",0,0),("one",1,0),("separated",2,0),("adjacent",1,1)]:
            folder = Path(directory)/name
            generate(folder,name,4,0.0001,0)
            (folder/"truth.json").rename(folder/"hidden.json")
            first = replay(folder,0.06)
            assert replay(folder,0.06) == first
            (folder/"hidden.json").rename(folder/"truth.json")
            result = score(folder)
            assert len(result["matches"]) == expected_hits and len(result["missed_truth_ids"]) == expected_misses, result
            assert not result["false_detection_indices"], result
            assert all(abs(m["angle_error_deg"])<1 for m in result["matches"])
            assert all(abs(m["range_error_m"])<0.2 and abs(m["velocity_error_m_s"])<1e-10 for m in result["matches"])
            print(name, len(first["detections"]), "detections,", len(result["missed_truth_ids"]), "misses")
        folder = Path(directory)/"empty"
        replay(folder,0)
        assert score(folder)["false_detection_indices"]
        folder = Path(directory)/"bias"
        generate(folder,"one",4,0,6)
        replay(folder,0.06)
        biased = score(folder)
        assert 1 < abs(biased["matches"][0]["angle_error_deg"]) < 5


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action",choices=["record","replay","score","run","selftest"])
    parser.add_argument("--out",type=Path,default=Path("cart-project"))
    parser.add_argument("--scene",choices=SCENES,default="one")
    parser.add_argument("--seed",type=int,default=7)
    parser.add_argument("--noise",type=float,default=0.0001,help="每个复采样的平均加性噪声功率")
    parser.add_argument("--gain-error-db",type=float,default=0,help="第二接收端口的幅度增益偏差，dB")
    parser.add_argument("--threshold",type=float,default=.06,help="归一化通道平均功率的固定门限")
    args = parser.parse_args()
    if (not all(math.isfinite(x) for x in (args.noise,args.threshold,args.gain_error_db)) or
            args.noise < 0 or args.threshold < 0 or abs(args.gain_error_db)>60):
        parser.error("噪声和门限须为有限非负数，增益误差须在 ±60 dB 内")
    if args.action == "selftest":
        selftest()
        return
    if args.action in ("record","run"):
        generate(args.out,args.scene,args.seed,args.noise,args.gain_error_db)
    if args.action in ("replay","run"):
        print(len(replay(args.out,args.threshold)["detections"]),"detections")
    if args.action in ("score","run"):
        print(json.dumps(score(args.out),indent=2))


if __name__ == "__main__":
    main()
