+++
title = "复音频率"
english = "Frequency of a complex sinusoid"
synonyms = []
abstract = "复正弦的频率是相量每秒转过的有符号圈数。记录包含实部与虚部时，相邻样本的相位变化还保留了转向信息。"
example = "一个相量每隔 2 ms 顺时针转 36°。在每步的真实转角介于 −180° 和 +180° 的条件下，它的频率是 −50 Hz。"
+++

复音是用复数表示的单频振荡，频率 f 是实数。它与拉普拉斯变量 s=σ+jω 有不同的量纲表达：σ 描述指数包络的增长或衰减率，ω=2πf 描述每秒转过的弧度。即使模长随时间衰减，转动速度仍可保持恒定。

## 从相邻复样本直接读一个频率

若 z[n]=A exp[j(2πfn/fₛ+φ)] 且 A 恒定，则 z[n+1]z[n]* 的相角恰好消去初相 φ。用主值相角 Δφ（弧度）计算 f̂=fₛΔφ/(2π)。以 1000 Hz 采样，从 1 走到 (1+j)/√2 时，乘积相角为 π/4，得到 +125 Hz。

## 判断读数何时失去意义

若某一个样本的模接近零，噪声可以大幅改变它的方向。对稳定单音可先累加多个相邻乘积，再取总和的相角。若把两种音调相加，相邻乘积还会产生随时间变化的交叉项，此时一个角度难以代表两个频率。若真实频率为 +625 Hz，主值算法会返回 −375 Hz；这是采样造成的等价，见[频率混叠](aliasing.html)。

## 参考资料

- [MathWorks · complex tone 的工程用法](https://www.mathworks.com/help/soc/ug/repeated-waveform-transmitter.html)
- [MIT《信号、系统与推断》 · 复变量 s](https://ocw.mit.edu/courses/6-011-introduction-to-communication-control-and-signal-processing-spring-2010/4599f6cff8a3890477f4c4986db032a2_MIT6_011S10_chap02.pdf)
