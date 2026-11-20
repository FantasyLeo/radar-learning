"""按网页控件生成可离线阅读的数值、图和完整表。"""
from html import escape
from math import isfinite

from .files import save_json, write_table
from .iq_experiment import number, plot


class Report:
    def __init__(self):
        self.values = {}
        self.tables = {}
        self.figures = []
        self.notes = []

    def table(self, key, title, columns, rows):
        self.tables[key] = (title, columns, list(rows))

    def chart(self, title, x_label, y_label, series, *, markers=()):
        """每条线都保留原始坐标，点可以通过 SVG 标题逐项读取。"""
        colors = ["#086d67", "#a4480b", "#42678e"]
        lines = [(label, colors[i % len(colors)], list(points)) for i, (label, points) in enumerate(series)]
        coords = [point for _, _, pairs in lines for point in pairs] + [(x, y) for _, x, y in markers]
        def limits(values):
            lo, hi = min(values), max(values)
            pad = (hi - lo) * .04 if lo < hi else max(1, abs(lo) * .05)
            return (lo - pad, hi + pad)
        x, y = zip(*coords)
        self.figures.append(plot("plot-" + str(len(self.figures)), title, x_label, y_label,
                                 limits(x), limits(y), lines,
                                 markers=[(label, "#b04b12", a, b) for label, a, b in markers]))

    def write(self, directory, lesson, title, params, controls):
        heading = lesson + " · " + title
        config = " · ".join(f"{controls[k][0]} {v:g}" for k, v in params.items())
        readings = "".join(f"<dt>{escape(k)}</dt><dd>{escape(display(v))}</dd>"
                           for k, v in self.values.items())
        links = []
        for key, (label, columns, rows) in self.tables.items():
            write_table(directory, key, columns, rows)
            links.append(f'<li><a href="{key}.csv">{escape(label)}（{len(rows)} 行 CSV）</a></li>')
        notes = "".join(f"<li>{escape(s)}</li>" for s in self.notes)
        save_json(directory, "summary.json", {"lesson":lesson, "experiment":title,
                                              "parameters":params, "readings":self.values})
        page = f'''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>{escape(heading)}</title><style>
body{{max-width:64rem;margin:auto;padding:1rem;color:#18333b;background:#f7faf8;font:16px/1.7 system-ui,sans-serif}}
h1,h2{{line-height:1.35}}figure{{margin:0;padding:1rem;background:white;border:1px solid #bed2ce}}figcaption{{font-weight:bold}}
.plots{{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,23rem),1fr));gap:1rem}}svg{{width:100%;display:block}}
svg text{{font:12px system-ui;fill:#253c41}}.grid{{stroke:#dae6e5;stroke-width:.8;fill:none}}.axis{{stroke:#8da7ac;fill:none}}
.legend span{{margin-right:1rem}}dl{{display:grid;grid-template-columns:max-content auto;gap:.2rem 1rem}}
dd{{margin:0}}a{{color:#075b55}}li{{margin:.4rem 0}}
</style></head><body><h1>{escape(heading)}</h1><p>{escape(config)}</p><h2>本次读数</h2>
<dl>{readings}</dl><div class="plots">{"".join(self.figures)}</div><h2>验证与拓展</h2><ol>{notes}</ol>
<h2>逐点数据</h2><ul>{"".join(links)}<li><a href="summary.json">本次参数与全部读数（JSON）</a></li></ul></body></html>'''
        (directory / "report.html").write_text(page, encoding="utf-8")


def display(value):
    if value is None:
        return "未形成有效估计"
    if isinstance(value, bool):
        return "是" if value else "否"
    if isinstance(value, float) and isfinite(value):
        return number(value)
    return str(value)
