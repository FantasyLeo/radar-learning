"""D、E 阶段。阵列标定、调频连续波与参数取舍。"""
import bisect
import math

from .files import write_table
from .numerics import C, dft, tone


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
