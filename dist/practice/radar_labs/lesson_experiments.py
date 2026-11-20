"""课程编号、实验模型与网页控件的数值约定。"""
import math

from . import lesson_channels, lesson_records, lesson_signals
from .lesson_report import Report


def scale(label, start, stop, step, initial):
    values = [start+i*step for i in range(round((stop-start)/step)+1)]
    return label, values, initial


def choices(label, values, initial):
    return label, values, initial


EXPERIMENTS = [
    (("A1","B1","B4"), "把往返传播放到距离尺和接收窗上", lesson_signals.propagation, {
        "range":scale("反射点距离（m）",15,450,15,150), "gate":scale("开始接收时刻（μs）",0,3.5,.1,.5)}),
    (("A3",), "手算四点 DFT", lesson_signals.fourier, {
        "shift":scale("循环右移（点）",0,3,1,0),"k":scale("频点编号",0,3,1,1)}),
    (("A4",), "采样、加窗与补零", lesson_signals.sampling, {
        "f":scale("第一音调（Hz）",100,800,5,400),"second":choices("输入模型（0 单音，1 双音）",[0,1],0),
        "count":choices("真实采样数",[16,32,64],32),"window":choices("时间窗（0 矩形，1 Hann）",[0,1],0),
        "pad":choices("变换长度相对记录的倍数",[1,4,8],1)}),
    (("A5","B3"), "模板在样本序列中滑动", lesson_signals.correlate, {
        "delay":scale("回波延迟（点）",0,12,1,5),"lag":scale("模板滞后（点）",0,12,1,3)}),
    (("B2",), "距离变化时的回波功率账本", lesson_signals.path_power, {
        "r":scale("反射体距离（m）",75,450,15,150),"rcs":scale("相对散射截面（倍）",.25,2,.25,1)}),
    (("C1","E3","F1"), "同一段字节，三种读法", lesson_records.unpack, {
        "swap":choices("分量排列（0 I 后接 Q，1 Q 后接 I）",[0,1],0),"big":choices("端序（0 小端，1 大端）",[0,1],0)}),
    (("C2","C5","D1"), "从一帧复样本切出距离和慢时间", lesson_channels.cube, {
        "range":scale("距离单元",0,23,1,7),"pulse":scale("脉冲编号",0,15,1,0),"channel":scale("接收通道",0,2,1,0)}),
    (("C3","C4","E4"), "用独立试验估计 ROC", lesson_records.detection, {
        "snr":scale("输入信噪比（dB）",-8,12,1,2),"threshold":scale("功率门限",.25,8,.25,2.5),
        "n":choices("每种假设的试验数",[128,512,2048],512)}),
    (("D2",), "小车方位的和差曲线与盲测", lesson_channels.monopulse, {
        "angle":scale("试验台参考方位（°）",-40,40,1,6),"gain":scale("右通道增益偏差（dB）",-3,3,.25,0)}),
    (("D3",), "运动小车的扫频间相位", lesson_channels.chirp, {
        "r":scale("参考距离（m）",1,12,.5,6),"speed":scale("径向速度（远离为正，m/s）",-3,3,.25,0),
        "slope":scale("扫频斜率（MHz/μs）",1,8,.5,2)}),
    (("D4",), "把发射时刻和虚拟阵元逐项配对", lesson_channels.virtual_array, {
        "tx":scale("发射端口编号",0,1,1,0),"rx":scale("接收端口编号",0,1,1,0),
        "spacing":choices("发射间距（半波长）",[1,2],2),"v":scale("径向速度（远离为正，m/s）",-2,2,.25,0)}),
    (("E1","E2","F2"), "一帧原始记录有多少字节", lesson_records.recorder, {
        "fast":choices("每脉冲快时间采样数",[64,128,256,512],128),"slow":choices("每帧发射次数",[16,32,64],32),
        "channels":choices("接收通道数",[1,2,4,8],2),"rate":scale("每秒记录帧数",1,30,1,10),
        "link":scale("允许吞吐（MB/s）",1,32,1,5)})
]
BY_LESSON = {lesson:(title,model,controls) for lessons,title,model,controls in EXPERIMENTS for lesson in lessons}


def describe_controls(lesson):
    title,_,controls = BY_LESSON[lesson]
    lines = [lesson+" · "+title]
    for key,(label,options,initial) in controls.items():
        values = "、".join(f"{v:g}" for v in options) if len(options)<10 else (
            f"{options[0]:g} 至 {options[-1]:g}，步长 {options[1]-options[0]:g}")
        lines.append(f"  {key}  {label}，可选 {values}，默认 {initial:g}")
    return "\n".join(lines)


def run_lesson(lesson, directory, assignments):
    title,model,controls = BY_LESSON[lesson]
    params = {key:initial for key,(_,_,initial) in controls.items()}
    for assignment in assignments:
        key,sep,literal = assignment.partition("=")
        if not sep or key not in controls:
            raise ValueError(f"未知设置 {assignment}，用 --controls 查看本课参数")
        value = float(literal)
        allowed = next((v for v in controls[key][1] if math.isclose(value,v,rel_tol=0,abs_tol=1e-9)),None)
        if allowed is None:
            raise ValueError(f"{key}={literal} 不在控件允许值内，用 --controls 查看范围和步长")
        params[key] = allowed
    out = Report()
    model(params,out)
    directory.mkdir(parents=True,exist_ok=True)
    out.write(directory,lesson,title,params,controls)
    return out.values
