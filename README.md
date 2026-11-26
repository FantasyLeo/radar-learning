# Radar Lab · 雷达原理与信号级仿真

当前学习路径包含 6 阶段、24 课。直接打开 `dist/index.html` 可离线阅读、运行演示与作答。首页的课程卡、左侧目录和知识自测均使用 A1–F2 课号。新课链接形如 `#course-A3`，在实验室可按完整实验名称进入对应课程的操作区。原八个实验的独立地址和预备课仍可访问。

## 编辑与构建

知识库使用 Markdown 和 Hugo 0.166.0 维护。项目自带 [Linux 与 Windows x86-64 构建程序](tools/hugo/README.md)。从侧栏进入，或离线打开 [知识库目录](dist/knowledge/index.html)，可按中文名、别名或英文筛选。每个词条有独立 HTML 地址，正文、公式和页内目录均可离线阅读。

词条原稿按主题放在 `src/knowledge/A` 至 `F`。顶部 `+++` 之间是 TOML 元数据，包含标题、英文名、别名、定义摘要和开篇算例。正文使用 Markdown 二级标题、表格、代码块和 LaTeX 公式。Hugo 在构建时将公式转换成 MathML。[查看 CA-CFAR 原稿](src/knowledge/C/ca-cfar.md)

新增词条时使用全库唯一的小写英文文件名，例如 `matched-filter.md`，构建后得到 `dist/knowledge/matched-filter.html`。正文引用其他词条和原始参考资料。需要从某课进入词条时，在课程侧 `src/reader/lesson-topics.json` 添加对应文件短名。术语弹卡使用定义、算例和正文的前两个小节。旧版 `#knowledge/词条名` 书签仍支持跳转。

Hugo 配置见 [hugo.toml](hugo.toml)，模板在 `src/knowledge-layout/`，静态资源在 `src/knowledge-assets/`。在项目根目录运行 `tools/hugo/windows-amd64/hugo.exe`（Windows）或 `./tools/hugo/linux-amd64/hugo`（Linux）可单独生成知识库。Linux 上若跨系统复制丢失了可执行位，可运行 `chmod +x tools/hugo/linux-amd64/hugo`。更新课程入口、术语弹卡和发布目录时，使用下方完整构建命令。

维护源在 `src/` 和 `practice/`。直接打开 `dist/index.html` 即可学习。发布和测试使用同一份静态输出。

| 修改内容 | 维护位置 |
| --- | --- |
| 某一课的全部教材 | 如 `src/content/A/A3.json`，一课一文件，按阶段归档。`foundations` 讲解先备概念，可链接先修课。每个小节直接显示 `question` 和 `answer`，展开后阅读 `paragraphs` 与核对要点 `summary`。 |
| 算例、实验、测验 | 同一课的 `exampleSteps`、`experiment`、`exercise`、`choiceFeedback`。实验的 `observations` 写明读数位置与核对依据。关联独立实验时在 `labs` 填写实验 ID。 |
| 八个独立实验 | `src/content/labs/` 保存导读，`src/labs/` 维护图表、计算和交互。网页与 Python 共用 `practice/radar_labs/lab_controls.json` 中的参数定义。 |
| 随课演示与信号模型 | `src/demos/` 按主题拆分，`src/simulation/` 保存复数采样与处理模型。 |
| 目录、折叠阅读与路由 | `src/reader/` 和 `src/app/`。八课预备教材在 `src/primers/`，样式在 `src/styles/`。 |
| 离线实验 | `practice/` 保存入口、实验手册与对照程序，Python 实现按主题分在 `practice/radar_labs/`。 |

完整构建使用 Python 3.8+ 标准库，并自动调用项目内与主机匹配的 Hugo。前端测试使用 Node.js。在含有 `scripts/` 的项目目录运行以下命令。Windows 可将 `python` 换为 `py -3`。

```sh
python scripts/build.py
node --test tests/*.test.cjs
python tests/check_experiment_package.py
python scripts/build.py --check
```

构建器按课号生成独立静态课件，按顺序组合脚本与样式，同时生成可下载的离线实验 ZIP。更新源文件后重新构建并一并提交静态产物。`--check` 只读核对源码、静态文件和练习包。

## 启动

需要 Node.js，运行 `node server.cjs`（或 `npm start`） 后访问 http://127.0.0.1:4173。服务器仅用于传送静态文件，不参与计算或保存数据。也可将 `dist` 部署到任何静态托管服务。

## Cloudflare Pages 自动发布

将本仓库推送到 GitHub。在 Cloudflare 控制台打开 **Workers & Pages → Create application → Pages → Connect to Git**。安装 **Cloudflare Workers & Pages** GitHub 应用时选择 **Only select repositories**，只选此仓库。回到 Cloudflare 后选择该仓库，并填入以下设置。

| 设置 | 值 |
| --- | --- |
| Production branch | `main` |
| Framework preset | `None` |
| Root directory | 留空，使用仓库根目录 |
| Build command | `python3 scripts/build.py --output pages-dist` |
| Build output directory | `pages-dist` |
| Environment variable | `SKIP_DEPENDENCY_INSTALL` = `1` |

选择 **Save and Deploy**。Pages 使用构建环境中的 Python 和仓库内的 Linux x86-64 Hugo 生成 `pages-dist/`，并发布其中的静态文件。以后推送到 `main` 会自动更新正式站点。首次部署成功后，可在项目的 **Custom domains → Set up a domain** 绑定自己的域名。

## 八课实验预备课与独立实验

- 八阶段中文课程、目录导航、完成标记与学习进度。
- 八课对应八个实验，见下表；包含真实复数采样与数值处理。
- 八道测验、即时解释、错题回顾、本地最佳成绩。
- 可点击的雷达处理流程、MIT / MathWorks / TI 官方拓展资料。

## 模型边界

全链路为单点目标、单基地、远场窄带阵列和相干脉冲，使用固定包络时延加慢时间多普勒；忽略距离迁移、脉内多普勒、收发盲区、杂波、多径与通道误差。处理器只接收 I/Q 与配置，不读目标真值。教学检测使用全图中位功率乘 16，最多报告一个目标，未标定虚警率；CA-CFAR 的独立统计演示位于第 4 课。第 7 课 FMCW 仅处理静止目标，移动 FMCW、TDM-MIMO 留作后续扩展。

脉冲回波含 10 GHz 参考载频的往返相位，复基带包络按连续 chirp 在分数延迟处求值。首课用 LFM 波形验证相关测距。幅度均为归一化值，第二课单独展示距离与 RCS 的相对功率关系。DFT 直接求和，等价于 FFT 所计算的离散傅里叶变换；小样本数据下便于验证。无补零、插值或窗函数。

光速取 3e8 m/s，速度正值代表靠近，角度从线阵法线计量。阵列模型采用远场、窄带、各向同性阵元，限制前半空间。

## 文件与验证

`dist/data.js` 为课程与题库；`dist/physics.js` 为基础物理关系；`dist/simulation.js` 为可独立测试的信号生成和处理；`dist/labs.js` 为实验、图表、交互和导出；`dist/app.js` 为导航与测验；`dist/style.css` 为响应式样式。

运行 `node --test tests/*.test.cjs`（或 `npm test`）检查物理基准、CFAR 统计、全链路估计、课程入口映射、实验输出和术语展开。运行 `python tests/check_experiment_package.py` 可临时解压发布用 ZIP，逐课核对 Python 结果与网页图中数据。学习进度保存在当前浏览器的 localStorage；禁用存储时只在本次会话内保存。

## 课程与实验地址

| 课程 | 地址 | 实际计算 |
| --- | --- | --- |
| 1 测距 | `#lab-range` | 复数 LFM 发射、分数时延回波、相关峰测距；比例距离与传播动画 |
| 2 回波与脉压 | `#lab-compression` | 两目标复回波、RCS 与 R⁻⁴ 功率衰减、匹配滤波 |
| 3 测速 | `#lab-velocity` | 含噪慢时间 I/Q、DFT 与速度估计、速度模糊 |
| 4 检测 | `#lab-detection` | CA-CFAR、训练与保护单元、128 帧带目标检出和纯噪声虚警统计 |
| 5 测角 | `#lab-angle` | 逐阵元含噪 I/Q、0.5° 网格扫描、角度估计与栅瓣 |
| 6 相控阵 | `#lab-beamforming` | 独立目标角与波束指向、复共轭权重接收合成、通道相位 |
| 7 FMCW | `#lab-fmcw` | 延迟 chirp 相位去斜、10 MHz 采样、DFT 差拍测距与混叠 |
| 8 全链路 | `#lab-pipeline` | 32 × 8 × 192 复数 I/Q、距离相关、多普勒、检测、测角、真值误差 |

每课实验链接直接定位对应模块，刷新及前进后退保留模块地址。切换模块保留本次参数，刷新恢复默认值。支持重置、更换噪声样本（适用模块）和下载 JSON 数据，全链路下载包含 I/Q 数据立方体。

左侧导航采用独立滚动区域；低高度桌面与手机菜单均可访问最后一课。浏览器已验收第 7 课跳转 FMCW、滑块联动、刷新定位、实验重置、低信噪比未检出、1100×480 侧栏滚动和 390×520 手机菜单。
