"""C 阶段。相同试验条件下比较门限、检出与虚警。"""
import math
import random

from .files import write_table
from .numerics import complex_noise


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
