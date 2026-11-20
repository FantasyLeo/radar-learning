  function practiceGuide(id) {
    if (id === 'A2') return iqPracticeGuide();
    const {baseline,extend} = CourseCatalog[id].offlineReading;
    const command = 'python radar_course.py lesson '+id;
    const baselineCommand = command+' --out '+id;
    return `<h4>先复现「${escape(CourseDemos.title(id))}」</h4>
      <p>下载并解压离线实验包，在 radar_course.py 所在目录打开终端。使用 Python 3.8 或以上版本，Windows 也可用 <code>py -3</code> 启动。</p>
      <pre class="course-command"><code>${baselineCommand}</code></pre>
      <p>用浏览器打开 <code>${id}/report.html</code> 看图，按报告里的 CSV 链接核对逐点数值。<code>summary.json</code> 保存本次参数和读数。</p>
      <p>${textWithTerms(baseline)}</p>
      ${readingPanel('换成网页当前参数',`<p>调整本课演示的控件，下面的命令会同步更新。运行后打开 <code>${id}-compare/report.html</code> 与默认报告对照。</p><pre class="course-command"><code data-demo-command>${command} --out ${id}-compare</code></pre><p>运行 <code>${command} --controls</code> 可查看每个参数的范围和选项。</p>`)}
      ${readingPanel('继续做 Python 对照实验', '<p>'+textWithTerms(extend)+'</p>'+projectPractice(id))}
      <a class="source-link" href="practice/README.md" download>下载中文实验手册</a>`;
  }

  function projectPractice(id) {
    if (id[0] === 'F') return '<p>做实测时，将设备说明、参考量和时间记录填入实测记录表，再对照本课验收条件。</p><a class="source-link" href="practice/field-notes.md" download>下载实测记录表</a>';
    const actions = {
      A1:'all', A3:'signals', A4:'signals', A5:'signals',
      B1:'paths', B2:'paths', B3:'paths', B4:'paths',
      C1:'diagnose', C2:'all', C3:'stats', C4:'stats', C5:'all',
      D1:'array', D2:'array', D3:'fmcw', D4:'array', E1:'all', E2:'design'
    };
    const command = actions[id] ? 'python radar_course.py '+actions[id]+' --out '+id+'-project' :
      'python cart_project.py run --scene separated --out two-carts\npython cart_project.py run --scene adjacent --out near-carts';
    return '<p>要把本节方法用于另一组数据，可运行下面的项目练习。实验手册的 '+id+' 条目给出结果文件和验收方法。</p><pre class="course-command"><code>'+escape(command)+'</code></pre>';
  }

  function iqPracticeGuide() {
    return `<h4>先复现网页实验</h4>
      <p>下载并解压实验包，在含有 radar_course.py 的目录打开终端。使用 Python 3.8 或更新版本。Windows 也可以用 <code>py -3</code> 代替 <code>python</code>。</p>
      <pre class="course-command"><code>python radar_course.py iq --out A2</code></pre>
      <p>用浏览器打开 <code>A2/iq_report.html</code>。默认采用 +125 Hz、初相 0°、采样率 1000 Hz，共 40 个样本，与网页一致。核对 1 ms 的 I、Q 均约为 0.7071，最高谱峰为 +125 Hz、幅度 1。报告底部可以打开同目录的 <code>iq_samples.csv</code> 和 <code>iq_spectrum.csv</code> 查看完整数值。</p>
      <pre class="course-command"><code>python radar_course.py iq --out A2-phase90 --phase 90
python radar_course.py iq --out A2-negative --frequency -125</code></pre>
      <p>分别打开两个新目录里的同名 HTML。初相变为 90° 时，首样本变为 (0, 1)，谱峰仍在 +125 Hz。改为 −125 Hz 时，首样本仍是 (1, 0)，1 ms 时 Q 约为 −0.7071，谱峰移至 −125 Hz。</p>
      ${readingPanel('继续做 Python 对照实验', `<ol>
        <li>对比正、负频率报告里的「只保留 I」谱图。默认初相为 0°，两次 I 时间序列一致，±125 Hz 两侧幅度各约 0.5。</li>
        <li>改用 <code>--frequency 137</code>，比较 125 Hz 与 150 Hz 的幅度，再用 <code>--samples 80</code> 改变实际记录长度。用不同的输出目录保存每次结果。</li>
        <li>比较 <code>--frequency 600</code> 和 <code>--frequency -400</code> 的 I/Q 表，再将 +600 Hz 的采样率改为 <code>--sample-rate 2000</code>。到 A4 追踪混叠的原因。<a class="source-link" href="#course-A4">A4 · 采样与谱图质量</a></li>
        <li>用 <code>iq_spectrum.csv</code> 的复系数复算幅度和逆变换，和 <code>iq_summary.json</code> 里的最大重建误差核对。</li>
      </ol>`)}
      <a class="source-link" href="practice/README.md" download>下载中文实验手册</a>`;
  }
