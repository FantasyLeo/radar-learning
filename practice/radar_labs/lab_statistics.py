"""独立实验室的功率门限和固定种子试验。"""
import math

from .lab_signal import WebNoise, db
from .detection import wilson_interval


def detection(kind,p,seed,out):
    noise = WebNoise(seed)
    training,guard = p["training"],p["guard"]
    target,n = 64,128
    start = training+guard
    pfa = 10**-p["exponent"]
    alpha = 2*training*(pfa**(-1/(2*training))-1)
    amplitude = math.sqrt(10**(p["snr"]/10))

    def frame(present):
        power = [abs(noise.sample(1)+(amplitude if present and i==target else 0))**2 for i in range(n)]
        thresholds = [None]*n
        detections = []
        for k in range(start,n-start):
            background = sum(power[k-j]+power[k+j] for j in range(guard+1,guard+training+1))
            thresholds[k] = background*alpha/(2*training)
            if power[k]>thresholds[k]:
                detections.append(k)
        return power,thresholds,detections

    power,thresholds,detections = frame(True)
    hits = false = 0
    trials = []
    for i in range(128):
        blank = len(frame(False)[2])
        found = target in frame(True)[2]
        trials.append((i,blank,int(found)))
        false += blank
        hits += found
    cells = 128*(n-2*start)
    low,high = wilson_interval(hits,128)
    out.values = {"首帧目标检出":target in detections,"检出帧数":hits,"目标检出率":hits/128,
                  "纯噪声虚警数":false,"有效噪声单元数":cells,"实测虚警率":false/cells,
                  "设定虚警概率":pfa,"检出率区间下界（95%）":low,"检出率区间上界（95%）":high}
    out.table("cells","首帧功率和门限",["cell","power","threshold","detected"],
              [(i,v,t,int(i in detections) if t is not None else None) for i,(v,t) in enumerate(zip(power,thresholds))])
    out.table("trials","每帧的虚警与检出",["frame","false_alarms","target_detected"],trials)
    out.chart("首帧功率与门限","检测单元","功率 dB",
              [("接收功率",[(i,db(v)) for i,v in enumerate(power)]),
               ("门限",[(i,db(t)) for i,t in enumerate(thresholds) if t is not None])])
    out.notes.append("用 trials.csv 的计数重算检出率和每帧虚警数。首帧示意图另外生成。检出率的 Wilson 区间使用 128 次有目标试验；相邻检测格共享训练数据，应避免将它们视为完全独立的帧。")
