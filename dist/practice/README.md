# Radar Lab · 离线工作台

用室内小车的合成回波练习读样本、画频谱、测距、测速和误差分析。解压到可写目录。Python 主线需要 Python 3.8 或更新版本，仅使用标准库。命令在本文件所在目录执行。Windows 可以将示例中的 `python` 换成 `py -3`。

## 第一次运行

解压后保留两个入口脚本旁边的 `radar_labs/` 目录。想对照课程阅读代码时，A、B 阶段可从 `signal_experiments.py` 开始，C 阶段的读入、距离–速度处理与检测分别在 `recordings.py` 和 `detection.py`，D、E 阶段的阵列与体制练习在 `radar_design.py`。这些模块都位于 `radar_labs/` 内。两个项目共用 `numerics.py` 中的波形和信号计算，以及 `files.py` 中的文件读写约定。

```sh
python radar_course.py selftest
python radar_course.py all --out first-run
```

用浏览器打开 `first-run/range_velocity.svg`。横轴是靠近为正的径向速度，纵轴是距离，色标为相对峰值功率。默认单点处于 12 m，速度 0.625 m/s。打开 `estimate.json` 看测量，打开 `score.json` 看与独立参考的差值。CSV 可以用表格软件画折线、散点或直方图。

相同目录里的同名实验结果会被重写。参数对照请用不同的 `--out` 或分别保存结果。以下三条命令把生成器、处理器和评分器分开运行。

```sh
python radar_course.py record --out cart --distance 12 --velocity -0.625 --noise 0 --seed 7
python radar_course.py replay --out cart --window rect
python radar_course.py score --out cart
```

| 文件 | 生成者和用途 |
| --- | --- |
| `meta.json`、`iq.f32` | 供回放器读取。按脉冲、快时间排序，每个样本依次为小端 float32 的 I 与 Q，共 8 字节。 |
| `truth.json` | 只供评分，记录首脉冲距离和径向速度。暂时移开后仍可执行 replay。 |
| `range_velocity.csv/.svg`、`range_slice.csv`、`velocity_slice.csv` | 快时间匹配滤波、慢时间频谱得到功率图及穿过估计峰的切片。 |
| `estimate.json`、`score.json` | 单反射点最强峰估计与独立参考的有符号误差。纯背景也会有最高峰；需要对背景做判决时进入 C3、C4。 |

## A–B　从复数到物理回波

| 课次 | 执行与观察 | 本课检查 |
| --- | --- | --- |
| A1 全景 | 运行 `python radar_course.py all --out A1`。打开 `A1/range_velocity.svg`，纵轴读距离，横轴读靠近为正的径向速度。 | 在 `estimate.json` 核对 `range_m` 约 12 m、`velocity_m_s` 约 +0.625 m/s。然后在 `score.json` 查看独立参考下的误差。将 `meta.json` 与 `iq.f32` 复制到空目录也能执行回放。 |
| A2 复数 | 运行 signals，以样本时间分别绘制 rotating_iq.csv 的 I、Q，再用 I、Q 作平面坐标。 | 验证旋转 90° 后的新 I 等于原 −Q，模保持相等。 |
| A3 DFT | 运行 signals，手算 four_points.csv 的第 1 个频点（从 0 编号）。 | 得到频谱 [0,2,0,2]；逆变换恢复四个样本。 |
| A4 采样与谱 | 以窗口、时长和 DFT 长度为组，绘制 two_tones.csv 的频率—幅度曲线。 | 32 个样本只补零与真实采集 128 个样本，对两根近邻谱线有何影响？另从 rotating_iq 的相位读出 600 Hz 在 1 kHz 采样下折返到 −400 Hz。 |
| A5 滤波 | 运行 signals，叠画 correlation.csv 的两列结果。 | 相关峰的数组索引为 5，换成时延为 3 个样本。 |
| B1 传播 | 运行 paths，查看 12 m 和 24 m 两组回波。 | 往返时延分别是 80 ns 和 160 ns，对应 8 个和 16 个样本间隔。 |
| B2 散射 | 固定波形比较上述两组的完整 echo_abs 峰高。 | 在整数时延基准上验证幅度比 1/4、接收功率比 1/16。 |
| B3 叠加 | 选 path_budget.csv 里 12.75 m 的行，叠画解析采样与整数延迟结果。 | 预测并观察 8.5 个样本延迟；同幅反相两路在本模型中的残量为零。 |
| B4 时序 | 在相同横轴画出 tx_abs、echo_abs、gated_abs、correlation_abs。 | 接收窗从第 15 个样本开启，判断两处单点中哪一处完全落入盲区。 |

## C–D　从离线文件到估计

| 课次 | 执行与观察 | 本课检查 |
| --- | --- | --- |
| C1 读入 | 运行 diagnose。三个 check 文件应各有 16 个小端复样本，标记复音应落在正 3 号频点。先自行解码，再对照 diagnosis.csv。 | 分别认出正确、I/Q 对调和缺尾样本的文件，给出长度或频率符号证据。 |
| C2 测速 | 在三个目录分别以 --velocity 0、0.625、-0.625 运行 all。另测 1.5 m/s。 | 速度无模糊区间本例为 [−1.25,1.25) m/s，1.5 m/s 会折返到约 −1 m/s；读数受频点间距影响。 |
| C3 统计 | 运行 stats --seed 7，用 roc.csv 的 Pfa 作横轴、Pd 作纵轴，标注门限与每组试验数。 | 门限抬高后，两种计数如何变？观察零次虚警行对应的置信上限。 |
| C4 检测 | 用 cfar.csv 对照同一有效观测区域里的固定阈值与 CA-CFAR。比较均匀背景、背景台阶和两个相邻反射点。 | 用计数复算每单元虚警概率、每帧虚警数和有目标单元的检出率；均匀噪声结果应在统计波动范围内接近设定水平。 |
| C5 图与误差 | 打开 range_velocity.svg 和两份 slice，固定输入切换 rect、hann 两种慢时间窗。 | 定位同一峰并解释谱形差异。以三个 C2 用例计算平均有符号误差及均方根误差；另从 cfar.csv 记录一次漏检计数。 |
| D1 阵列 | 运行 array，对照 angle_calibration.csv 中的正负方位；对照网页「接收阵列与目标测角」查看阵元间距变化。 | 解释为什么交换左右通道会使差和比反号。 |
| D2 单脉冲 | 用 angle_calibration.csv 标定。检查 angle_blind_test.csv 中独立于标定网格的 −17°、12°，并比较加入 12° 通道相位偏置前后。 | 给出零点、标定角域、左右估角误差。超域样本保留无效状态，和通道接近零时不计算比值。 |
| D3 FMCW | 运行 fmcw。按速度分组以 static_formula_range_m 为横轴绘制 fmcw.csv，查找每组峰；与脉冲链的 range_slice 比。 | 正靠近时，TX×共轭RX 约定下差拍降低；本例静止点差拍为 12 kHz，0.75 m/s 使其降低约 120 Hz。 |
| D4 MIMO | 运行 array，按发射时刻排列 mimo_port_map.csv 中的收发组合。 | 找出物理端口不同却处于相同虚拟位置的行。写出移动场景中两个时刻的相位为何可能不同。 |

## E–F　毕业项目与实测

| 课次 | 操作与提交物 |
| --- | --- |
| E1 需求 | 自定两条小车测量约束，记录“被测量、单位、通过条件、实验文件、独立参考”，用单点回放说明哪些观测能验收。 |
| E2 取舍 | 运行 design。比较 16、32、64 脉冲下的速度网格、采集时长和数据量。以不重叠更新至少 10 Hz、速度网格不超过 0.1 m/s 为例，标出满足两项约束的方案和失败原因。 |
| E3 模块 | 用 record、replay、score 分别运行。只把 meta.json、iq.f32 放入一个空目录，执行 replay，和第一遍核对 estimate.json。 |
| E4 复现 | 保留配置、版本、数据和容差，试验不同随机种子或处理窗，统计误差。另可运行 MATLAB 参考链或 C++ 四点验证。 |
| F1 数据格式 | 填写 field-notes.md 第一张表。按设备的数据层和采样说明接入回放，先用已知距离验算一帧。 |
| F2 实测 | 用 field-notes.md 记录背景、两个尺量位置和一次移动。树莓派作为主机时记录数据率、处理时间及丢帧数。 |

## E3–E4 毕业项目　四通道、空场景与两辆小车

先用单点练习确认距离与速度坐标，再运行毕业项目。将 `cart_project.py` 和 `radar_course.py` 放在一起。四个场景使用同一配置与处理器，在不同目录保存观测。

```sh
python cart_project.py selftest
python cart_project.py run --scene empty --out empty-cart
python cart_project.py run --scene one --out one-cart
python cart_project.py run --scene separated --out two-carts
python cart_project.py run --scene adjacent --out near-carts
```

**数据通路。** `record` 逐路径合成复包络，用脉冲、接收端口、快时间的顺序写入 `multirx.f32`，其余公开采样信息写入 `meta.json`。目标位置、注入增益误差与生成器种子单独保存在 `truth.json`。每个样本有两个小端 float32 分量。四通道、16 脉冲、每次 40 个样本，原始记录共 20 480 字节。

**回放。** `replay` 对各通道作距离相关与慢时间变换，再取各通道功率的均值。默认固定门限为归一化功率 0.06，在 3×3 邻域选择局部峰。结果 `detections.json` 保存每个峰的索引、各通道复值、距离、靠近速度和角度。前两个通道的间距为半个波长，通过同一单元的和差比估角，标定域为正前方 ±30°，比值超域时角度为空。固定门限在这里用于比较场景；虚警概率随噪声功率和处理窗改变。

**评分。** `score` 在各一个距离、速度网格宽度的容差内，对真值与检测做一对一匹配。先最大化匹配数，再最小化归一化距离–速度平方误差。角度留作独立误差项。查看 `score.json` 的 matches、missed_truth_ids、false_detection_indices。小车靠得很近时，一份检测只能认领一个真值。

| 实验 | 请先预测，再核对 |
| --- | --- |
| 空场景 | 默认门限下示例应无检测；仅回放同一记录，使用 `--threshold 0`，观察被列为虚警的噪声峰。 |
| 单车 | 12 m、靠近 0.3125 m/s、方位 +15°。复制该目录内的 meta.json 和 multirx.f32 至空目录，独立执行 replay，与原检测列表逐项比较。 |
| 相离两车 | 两车距离 12 m、18 m，速度和方位也不同。记录第二辆车的通道复值与估角符号。 |
| 近邻两车 | 相差 0.15 m，两车同速同向；本例距离采样格为 1.5 m。查看默认用例中的两个真值、一个检测与一个漏检。 |
| 接收误差 | 固定 seed 再运行 `python cart_project.py run --scene one --noise 0 --gain-error-db 6 --out biased-cart`。对照理想单车，检查距离、速度、角度中哪个量首先受第二端口增益偏差影响。 |

保存两套处理配置时，将同一份 meta.json 和 multirx.f32 复制到两个目录后分别执行 `python cart_project.py replay --out 目录 --threshold 门限`。需评分时再放回对应的 truth.json。F1/F2 可沿用这种采样、配置、结果与参考分开保存的方式。

## 另一种语言的对照

MATLAB 在本目录执行 `radar_reference` 可生成一个独立的无噪声记录，得到二维热图和两条切片。执行 `radar_reference('cart')` 可直接用 Python 的同一份 I/Q；用 `matlab_estimate.json` 核对峰坐标和功率。也可让 Python 用 `replay --out matlab-radar-output` 读 MATLAB 生成的记录。两条链均用相同归一化和矩形慢时间窗做对照。

C++17 选修将 A3 的四点 DFT 移植到 `spectrum.cpp`。用 `c++ -std=c++17 spectrum.cpp -o spectrum` 或开发者命令提示符中的 `cl /EHsc /std:c++17 spectrum.cpp` 编译。运行可执行文件后，与 four_points.csv 核对实部、虚部，误差容限为 1e-12。

**模型范围。** 距离与速度回放采用理想相干脉冲、归一化复包络、点散射和脉内冻结假设。正靠近定义在元数据中。独立的 FMCW 练习使用缓慢运动、小延迟的窄带差拍近似。统计练习在独立复高斯噪声功率单元上验证检测规律，和差练习使用远场双阵元和已知标定角域。不同练习各自写明测量参考面，以免把单点最强峰估计当成经过虚警标定的多目标列表。
