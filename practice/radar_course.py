"""Radar Lab 离线练习。Python 3.8+，仅用标准库；运行 python radar_course.py -h。"""
import argparse
import math
from pathlib import Path

# 保留原先供练习脚本导入的函数与常数。
from radar_labs.detection import statistics, wilson_interval
from radar_labs.files import load_json, save_json, write_table
from radar_labs.numerics import C, TAU, complex_noise, dft, pulse, signed_bin, tone
from radar_labs.radar_design import array_examples, design, fmcw
from radar_labs.recordings import diagnose, draw_range_velocity, read_record, record, replay, score
from radar_labs.selfcheck import selftest
from radar_labs.signal_experiments import paths, signals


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
