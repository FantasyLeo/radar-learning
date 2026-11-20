"""Radar Lab 离线练习。Python 3.8+，仅用标准库；运行 python radar_course.py -h。"""
import argparse
import math
from pathlib import Path

# 保留原先供练习脚本导入的函数与常数。
from radar_labs.detection import statistics, wilson_interval
from radar_labs.files import load_json, save_json, write_table
from radar_labs.iq_experiment import iq_experiment
from radar_labs.lesson_experiments import BY_LESSON, describe_controls, run_lesson
from radar_labs.numerics import C, TAU, complex_noise, dft, pulse, signed_bin, tone
from radar_labs.radar_design import array_examples, design, fmcw
from radar_labs.recordings import diagnose, draw_range_velocity, read_record, record, replay, score
from radar_labs.selfcheck import selftest
from radar_labs.signal_experiments import paths, signals


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["lesson","iq","signals","paths","diagnose","record","replay","score","stats",
                        "array","fmcw","design","all","selftest"])
    parser.add_argument("lesson_id", nargs="?", help="lesson 动作的课程编号，例如 A3")
    parser.add_argument("--controls", action="store_true", help="列出指定课内实验的全部参数、默认值和范围")
    parser.add_argument("--set", dest="settings", action="append", default=[], metavar="参数=数值",
                        help="设置一个课内实验参数，可以重复使用")
    parser.add_argument("--out", type=Path, default=Path("radar-output"), help="该次练习的输入/输出目录")
    parser.add_argument("--frequency", type=float, default=125, help="A2 复音频率，即复正弦信号的频率 f，单位 Hz")
    parser.add_argument("--phase", type=float, default=0, help="A2 初始相位，度")
    parser.add_argument("--sample-rate", type=float, default=1000, help="A2 每秒的复采样数，Hz")
    parser.add_argument("--samples", type=int, default=40, help="A2 实际采样点数")
    parser.add_argument("--velocity", type=float, default=0.625, help="靠近为正，m/s")
    parser.add_argument("--distance", type=float, default=12.0, help="首脉冲距离，m")
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("--noise", type=float, default=0.0001, help="每个复采样的平均噪声功率")
    parser.add_argument("--window", choices=["rect","hann"], default="rect")
    args = parser.parse_args()
    if args.action == "lesson":
        lesson = (args.lesson_id or "").upper()
        if lesson not in BY_LESSON:
            parser.error("A2 请使用 iq。其他课号可选 " + "、".join(sorted(BY_LESSON)))
        if args.controls:
            print(describe_controls(lesson))
            return
        try:
            run_lesson(lesson,args.out,args.settings)
        except ValueError as error:
            parser.error(str(error))
        print(f"用浏览器打开 {args.out.resolve()/'report.html'}")
        return
    if args.lesson_id or args.controls or args.settings:
        parser.error("只有 lesson 动作接受课号、--controls 和 --set")
    if args.action == "selftest":
        selftest()
        return
    if not all(math.isfinite(v) for v in (args.distance,args.velocity,args.noise)) or args.distance <= 0 or args.noise < 0:
        parser.error("距离须为有限正数，速度须有限，噪声功率须为有限非负数")
    directory = args.out
    directory.mkdir(parents=True, exist_ok=True)
    if args.action == "iq":
        try:
            result = iq_experiment(directory,args.frequency,args.phase,args.sample_rate,args.samples)
        except ValueError as error:
            parser.error(str(error))
        print(f"谱峰 {result['peak_frequency_Hz']:g} Hz · {directory.resolve()/'iq_report.html'}")
        return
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
