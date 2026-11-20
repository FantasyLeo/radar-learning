"""复现八个独立网页实验。例：python laboratory.py range --set range=300 --out run-300"""
import argparse
import json
import math
from pathlib import Path

from radar_labs.lab_cube import pipeline
from radar_labs.lab_signal import antenna, fmcw, pulse_experiment, velocity
from radar_labs.lab_statistics import detection
from radar_labs.lesson_report import Report

DIRECTORY = Path(__file__).resolve().parent
DEFINITIONS = {d["id"]:d for d in json.loads((DIRECTORY/"radar_labs"/"lab_controls.json").read_text(encoding="utf-8"))}
MODELS = {"range":pulse_experiment, "compression":pulse_experiment, "velocity":velocity,
          "detection":detection, "angle":antenna, "beamforming":antenna, "fmcw":fmcw}


def parameters(controls, overrides):
    values = {}
    for name,label,low,high,step,initial,unit in controls:
        raw = float(overrides.get(name,initial))
        if not math.isfinite(raw) or not low<=raw<=high:
            raise ValueError(f"{label} 应在 {low} 至 {high} {unit} 内")
        count = (raw-low)/step
        if not math.isclose(count,round(count),abs_tol=1e-8):
            raise ValueError(f"{label} 的步长为 {step} {unit}")
        values[name] = int(raw) if raw.is_integer() else raw
    unknown = overrides.keys()-values.keys()
    if unknown:
        raise ValueError("未知控件 "+", ".join(sorted(unknown)))
    return values


def run(kind, seed, overrides, directory):
    definition = DEFINITIONS[kind]
    controls = definition["controls"]
    params = parameters(controls,overrides)
    out = Report()
    directory.mkdir(parents=True,exist_ok=True)
    if kind == "pipeline":
        pipeline(params,seed,out,directory)
    else:
        MODELS[kind](kind,params,seed,out)
    config = {key:(f"{label} {unit}".strip(),) for key,label,_,_,_,_,unit in controls}
    out.write(directory,kind,definition["title"],dict(params,seed=seed),dict(config,seed=("噪声种子",)))
    return out.values


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("experiment",choices=DEFINITIONS,nargs="?",help="网页实验的英文代号")
    parser.add_argument("--from-web",type=Path,help="从网页下载的 JSON 读取参数和种子并重新计算")
    parser.add_argument("--set",action="append",default=[],metavar="名称=值",help="可重复指定")
    parser.add_argument("--seed",type=int,help="初始噪声种子，网页重置时为 17")
    parser.add_argument("--out",type=Path,help="报告目录，默认 lab-实验代号")
    args = parser.parse_args()
    try:
        settings = {}
        kind,seed = args.experiment,17
        if args.from_web:
            data = json.loads(args.from_web.read_text(encoding="utf-8-sig"))
            if kind and kind != data["experiment"]:
                raise ValueError("实验代号与所选的网页导出文件不匹配")
            kind,seed = data["experiment"],int(data["seed"])
            settings.update(data["parameters"])
        if kind not in DEFINITIONS:
            raise ValueError("请选择实验或提供 --from-web")
        for option in args.set:
            key,sep,value = option.partition("=")
            if not sep:
                raise ValueError("请使用 --set 名称=值")
            settings[key] = value
        directory = args.out or Path("lab-"+kind)
        run(kind,args.seed if args.seed is not None else seed,settings,directory)
    except (ValueError,KeyError,OSError,TypeError) as exc:
        parser.error(str(exc))
    print(directory.resolve()/"report.html")


if __name__ == "__main__":
    main()
