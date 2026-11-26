# Radar Lab · 离线工作台

用室内小车的合成回波练习读样本、画频谱、测距、测速和误差分析。解压到可写目录。Python 主线需要 Python 3.8 或更新版本，仅使用标准库。命令在本文件所在目录执行。Windows 可以将示例中的 `python` 换成 `py -3`。

## 第一次运行

**复现正在读的那一课。** 在网页「动手与验收」展开「运行本课的离线练习」。先运行默认命令，再看「换成网页当前参数」里的命令。以下用 A3 举例，其他课可换成自己的课号；A2 使用下文的 `iq` 入口。

```sh
python radar_course.py lesson A3 --out A3
python radar_course.py lesson A3 --controls
python radar_course.py lesson A3 --set shift=1 --set k=1 --out A3-shift
```

双击两个目录里的 `report.html`，可离线看图。默认第 1 个频点的复系数为 2＋0j，右移后为 0−2j。两次峰高都等于 2。点报告末尾的 CSV 链接可查看全部样本或频点，`summary.json` 保留参数和读数。「验证与拓展」给出这一课可继续推演的问题。

**复现独立实验室。** 八个独立实验页都有「用 Python 复现当前实验」。例如重新进行 300 m 的回波测距，或根据网页下载的实验 JSON 重新生成同一批数据：

```sh
python laboratory.py range --set range=300 --out lab-300
python laboratory.py --from-web radar-range.json --out replay-range
```

用浏览器打开输出目录的 `report.html`。300 m 例的往返时延为 2 μs；在距离响应 CSV 中寻找最强峰，与网页测距比较。对于含噪实验，网页的「更换噪声样本」也会更新 Python 命令中的种子。以不同目录保留各次实验。若要做更大的项目，下面的工作台练习提供额外数据、参数和任务。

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

## A2　用 Python 复现「从 I/Q 样本读频率」

网页控件「复音频率」对应 `--frequency`，即复正弦信号（complex sinusoid）的频率 f，单位 Hz。按 A2 的符号约定，以 I 为横轴、Q 为纵轴读图，正值对应逆时针，负值对应顺时针。

先运行默认例并用浏览器打开 `A2/iq_report.html`。报告内的时间图、复平面轨迹、复音双边频谱与只保留 I 的双边频谱全部随本次参数生成，可在离线环境阅读。

```sh
python radar_course.py iq --out A2 --frequency 125 --phase 0 --sample-rate 1000 --samples 40
python radar_course.py iq --out A2-phase90 --phase 90
python radar_course.py iq --out A2-negative --frequency -125
python radar_course.py iq --out A2-leak --frequency 137
python radar_course.py iq --out A2-alias --frequency 600
python radar_course.py iq --out A2-folded --frequency -400
```

| 逐次只改一项 | 先预测，再打开相应目录内的 iq_report.html 核对 |
| --- | --- |
| +125 Hz，0° | 每毫秒旋转 +45°。首点 (1,0)，次点约 (0.7071,0.7071)。取 40 点得到 25 Hz 的频率网格，谱峰在 +125 Hz，归一化幅度为 1。 |
| +125 Hz，+90° | 首点变为 (0,1)，整组样本相对默认例转过四分之一圈。复音谱峰仍在 +125 Hz。 |
| −125 Hz，0° | 首点与默认例相同，次点 Q 约为 −0.7071。复音谱峰移到 −125 Hz。两次只取实部 I 得到同一串余弦，在 ±125 Hz 各有幅度 0.5 的谱线。 |
| +137 Hz，0° | 40 点记录含 5.48 个周期，输入落在 125 和 150 Hz 两格之间。两格和更远频点都有非零幅度，可在 iq_spectrum.csv 读数。再用 `--samples 80` 运行，检查格距变为 12.5 Hz。 |
| +600 与 −400 Hz，0° | 1 kHz 采样时，这两个频率每个间隔的相位差恰好相差一整圈，两组 I/Q 在数值精度内一致。改用 `--sample-rate 2000` 重新采集 +600 Hz，检查其有符号谱峰回到 +600 Hz。 |

**读原始数值。** `iq_samples.csv` 列出样本编号、秒和毫秒、I、Q、模与 atan2 得到的有符号相位（度）。`iq_spectrum.csv` 按有符号频率递增排列，保留原始 DFT 索引、复谱实部与虚部，以及复数输入和仅取 I 的双边幅度。两者均取 DFT 的模并除以实际样本数 N，使用矩形窗。复平面中按时间顺序有 40 个样本，默认例每一圈有八个不同位置，其余点随后重合。

**检验差值。** `iq_summary.json` 给出首点、格距、峰的有符号坐标与幅度、输入频率折返后的值和逆变换最大误差。默认例首末采样时刻相隔 39 ms，40 个采样间隔对应的记录长度为 40 ms。运行 `python radar_course.py iq --out A2` 可恢复网页默认参数。源码入口为 `radar_labs/iq_experiment.py`。

## A–B　从复数到物理回波

| 课次 | 执行与观察 | 本课检查 |
| --- | --- | --- |
| A1 全景 | 运行 `python radar_course.py all --out A1`。打开 `A1/range_velocity.svg`，纵轴读距离，横轴读靠近为正的径向速度。 | 在 `estimate.json` 核对 `range_m` 约 12 m、`velocity_m_s` 约 +0.625 m/s。然后在 `score.json` 查看独立参考下的误差。将 `meta.json` 与 `iq.f32` 复制到空目录也能执行回放。 |
| A2 复数 | 运行 `python radar_course.py iq --out A2`，对照「从 I/Q 样本读频率」的时间样本、复平面和有符号谱峰。 | 改变初相和频率符号，再以 +137 Hz、+600 Hz 两例解释泄漏与混叠。具体命令见上节。 |
| A3 DFT | 运行 signals，手算 four_points.csv 的第 1 个频点（从 0 编号）。 | 得到频谱 [0,2,0,2]；逆变换恢复四个样本。 |
| A4 采样与谱 | 运行 signals。用 two_tones.csv 比较补零和延长记录。用 chirp_samples.csv、chirp_spectrum.csv、chirp_spectrogram.csv 核对本课扫频的包络、瞬时频率、整段幅度谱和时频图。 | 到 200 ms 时，包络为 1，瞬时频率为 0 Hz。比较 chirp_spectrogram.csv 中同一窗中心的 17 点与 97 点频谱，看看频率方向的亮带谁更宽。 |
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
