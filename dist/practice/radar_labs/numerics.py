"""课程共享的物理常数、信号表示与直接数值运算。"""
import cmath
import math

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


def pulse(u):
    """带有缓变包络的教学脉冲，时间 u 以采样间隔计。"""
    if not 0 <= u < 6:
        return 0j
    return math.sin(math.pi*u/6)**2 * tone(u*u/32)


def complex_noise(rng, power):
    scale = math.sqrt(power/2)
    return complex(rng.gauss(0, scale), rng.gauss(0, scale))
