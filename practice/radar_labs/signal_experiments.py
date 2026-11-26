"""A、B 阶段。傅里叶变换、线性相关与延迟传播实验。"""
import math

from .files import write_table
from .lesson_signals import centered_spectrum
from .numerics import C, TAU, dft, pulse, signed_bin, tone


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
    sweep_tables(directory)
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


def sweep_tables(directory):
    fs, count, start_ms, end_ms = 1000, 400, 40, 360
    start_hz, slope = -160, 1000
    iq = [0j] * count
    frequency = [None] * count
    for n in range(start_ms, end_ms):
        elapsed = (n-start_ms)/fs
        iq[n] = tone(start_hz*elapsed + slope*elapsed**2/2)
        frequency[n] = start_hz + slope*elapsed
    write_table(directory, "chirp_samples", ["time_ms", "I", "Q", "envelope", "instantaneous_Hz"],
                [(n, z.real, z.imag, abs(z), frequency[n]) for n, z in enumerate(iq)])
    write_table(directory, "chirp_spectrum", ["frequency_Hz", "amplitude"],
                [(f, a) for f, a in centered_spectrum(iq, fs, count) if abs(f) <= 250])
    powers = []
    for size in (17, 33, 97):
        half = size//2
        for center in range(0, count+1, 8):
            frame = [iq[n] if 0 <= n < count else 0j for n in range(center-half, center+half+1)]
            powers.extend((size, center, f, a*a) for f, a in centered_spectrum(frame, fs, 128, True)
                          if abs(f) <= 250)
    write_table(directory, "chirp_spectrogram", ["window_samples", "center_ms", "frequency_Hz", "normalized_power"], powers)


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
