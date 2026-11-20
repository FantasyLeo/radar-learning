const complexToneNaming = {
  title: '来龙去脉 · 「复音」为什么有个「音」字？',
  paragraphs: [
    '工程文档用 complex tone 描述复数表示的单频振荡。这里 tone 的语义和「纯音」相通，表示一个频率的振荡。电压和程序生成的样本也可以用 tone 描述。中文若直接写「复音」，容易让人先想到音乐里的多个音，所以应同时写明信号含义和英文原词。',
    '复正弦信号（complex sinusoid）把模型本身说清楚。复数形式为 z(t) = A·exp[j(2πft + φ)]。A 是幅度，t 是时间（s），f 是频率（Hz），φ 是初相（rad），j 是虚数单位。I、Q 来自同一个角度的余弦和正弦。',
    'A2 把控件上的「复音频率」读作「复正弦信号的频率 f」。「复」修饰信号，f 是有符号的实数。「旋转频率」描述这支 I/Q 箭头的转动，也可以描述机械转动，因此在这里用作图解。'
  ],
  links: [
    ['MathWorks · complex sinusoid 的表达式与 Frequency 参数','https://www.mathworks.com/help/dsp/ref/sinewave.html'],
    ['MathWorks · complex tone 的工程用法','https://www.mathworks.com/help/soc/ug/repeated-waveform-transmitter.html']
  ],
  detail: {
    title: '寻踪 · 「复频率」在信号与系统里是什么意思？',
    paragraphs: [
      '拉普拉斯变换使用复变量 s = σ + jω。观察指数模式 e^(st) 时，实部 σ 对应幅度的指数增长或衰减，虚部的系数 ω 是角频率，单位 rad/s。',
      'A2 的箭头长度固定，幅度的指数变化率为零。滑块设置的是有符号的 f，单位 Hz。它和角频率的关系是 ω = 2πf。'
    ],
    links: [['MIT《信号、系统与推断》 · 复变量 s','https://ocw.mit.edu/courses/6-011-introduction-to-communication-control-and-signal-processing-spring-2010/4599f6cff8a3890477f4c4986db032a2_MIT6_011S10_chap02.pdf']]
  }
};

const conceptNotes = [
  {
    labels: '复音频率',
    english: 'Frequency of a complex sinusoid',
    definition: 'A2 的控件名，指复正弦信号的频率 f，单位 Hz。在 I/Q 平面上，它表示相位每秒变化多少圈。本课约定正值逆时针，负值顺时针，0 Hz 表示相位保持固定。',
    example: '+125 Hz 时每 8 ms 逆时针转一圈。每隔 1 ms 取样，两个相邻样本的相位相差 45°。',
    deeper: complexToneNaming
  },
  {
    labels: '复正弦信号|单频复数信号|复音',
    english: 'Complex sinusoid · complex tone',
    definition: '一种用复数表示的单频振荡。它的实部 I 和虚部 Q 由同一角度的余弦和正弦给出。每个样本在 I/Q 平面上对应一个点。',
    example: 'A2 的单位幅度复正弦信号依次经过单位圆上的各点。频率决定相位变化速度，初相决定首样本的位置。',
    deeper: complexToneNaming
  },
  {
    labels: 'DFT 幅度|离散傅里叶变换的幅度',
    english: 'DFT magnitude',
    definition: '离散傅里叶变换按不同候选频率，计算这段样本与参考振荡的匹配程度。每个频点得到一个复系数，取它的模就得到 DFT 幅度。',
    example: 'A2 的图显示归一化幅度 |X[k]| / N。单位幅度的 +125 Hz 信号正好落在频点，归一化峰值为 1。',
    deeper: {
      title: '展开推理 · 为什么这里要除以 40？',
      paragraphs: [
        '在匹配频点，用反向旋转抵消信号的旋转后，40 个单位箭头同向相加，模为 40。图上除以样本数 40，于是读到 1。统一改变初相，只会改变这些箭头共同朝向的角度。',
        '本图采用矩形窗且变换长度与样本数相同。A3 的手算可以保留未缩放的复系数，比较结果前先确认各自的归一化约定。'
      ],
      detail: {
        title: '寻踪 · 查看定义和完整推导',
        paragraphs: ['DFT 给出离散编号 k 上的系数 X[k]。系数的模用于画幅度图，相位可另画一张图。A3 用四个样本逐项算出这些系数。'],
        links: [['A3 · 时域、频域与傅里叶变换','#course-A3'],['MIT · 离散傅里叶变换定义','https://ocw.mit.edu/courses/hst-582j-biomedical-signal-and-image-processing-spring-2007/65956b1f5c262e9118b195b077811d70_ch4_dft.pdf']]
      }
    }
  },
  {
    labels: '频点',
    english: 'Frequency bin',
    definition: 'DFT 实际计算的一个候选频率坐标。A2 每秒采 1000 点，计算 40 点 DFT，相邻频点间隔为 1000 ÷ 40 = 25 Hz。',
    example: '100 Hz、125 Hz 和 150 Hz 是相邻的三个频点，图上的连线连接这些离散读数。',
    deeper: {
      title: '来龙去脉 · 为什么英文叫 bin？',
      paragraphs: ['Bin 在分析数据时常用来指一个有编号的格子。在这张图里，第 k 个格子有确定的频率坐标和一个复系数。光标选中的是格点本身。'],
      detail: {
        title: '寻踪 · 频点间隔和观测时间有什么关系？',
        paragraphs: ['A2 直接用整段记录变换，频点间隔为采样率除以样本数。补零也会改变频点间隔，A4 将比较加长实际记录与只增加计算频点的效果。'],
        links: [['A4 · 采样与谱图质量','#course-A4']]
      }
    }
  },
  {
    labels: '谱峰',
    english: 'Spectral peak',
    definition: '频谱中比邻近频点突出的峰。读一个谱峰时同时记录横轴的频率和纵轴的幅度。',
    example: '本演示自动选出整张图的最高频点。默认主峰为 +125 Hz，归一化幅度为 1。',
    deeper: {
      title: '展开读图 · 为什么要同时看峰位和峰高？',
      paragraphs: ['峰位给出最明显成分落在哪个频点，峰高表示该频点的幅度。固定频率改变初相，整个 I/Q 平面一起转动，本例的峰位和峰高保持一致。'],
      detail: {
        title: '寻踪 · 怎样观察落在两个频点之间的信号？',
        paragraphs: ['有限记录中，落在格点之间的成分通常会把幅度分散到多个频点。试用 A2 的 Python 扩展输入 137 Hz，比较 125 Hz 附近的频点与其邻点。'],
        links: [['A4 · 采样与谱图质量','#course-A4']]
      }
    }
  }
];

for (const concept of conceptNotes) {
  glossary.push([concept.labels, concept.english, concept.definition, concept.example, concept.deeper]);
}
