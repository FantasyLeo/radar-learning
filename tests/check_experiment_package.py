"""Run the downloadable Python package and compare its numbers with the built web course."""
import csv
import json
import math
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]


def close(actual,expected):
    assert math.isclose(actual,expected,rel_tol=1e-8,abs_tol=1e-8),(actual,expected)


def csv_rows(directory,filename):
    with (directory/(filename+".csv")).open(encoding="utf-8",newline="") as handle:
        return list(csv.DictReader(handle))


def compare_trace(rows,x,y,points):
    assert len(rows)==len(points),(x,y,len(rows),len(points))
    for row,(px,py) in zip(rows,points):
        close(float(row[x]),px)
        close(float(row[y]),py)


def verify_lesson(case,directory):
    id = case["id"]
    plots = case["plots"]
    series = [plot["series"] for plot in plots]
    def trace(plot,line,filename,x,y):
        compare_trace(csv_rows(directory,filename),x,y,series[plot][line]["points"])
    if id in ("A1","B1","B4"):
        edges = csv_rows(directory,"pulse_edges")
        for line in series[0]:
            name = "收到的回波" if line["name"]=="窗内回波" else line["name"]
            compare_trace([r for r in edges if r["trace"]==name],"time_us","height",line["points"])
    elif id=="A3":
        trace(0,0,"samples","n","x")
        bins = sorted(csv_rows(directory,"spectrum"), key=lambda row:float(row["frequency_Hz"]))
        compare_trace(bins,"frequency_Hz","abs",series[1][0]["points"])
        compare_trace([row for row in bins if row["phase_deg"]],"frequency_Hz","phase_deg",series[2][0]["points"])
    elif id=="A4":
        trace(0,0,"spectrum","frequency_Hz","amplitude")
    elif id in ("A5","B3"):
        trace(0,0,"samples","n","received")
        trace(1,0,"lags","lag","correlation")
    elif id=="B2":
        trace(0,0,"power","range_m","power_dB")
    elif id in ("C1","E3","F1"):
        trace(0,0,"spectrum","frequency_Hz","amplitude_counts")
    elif id in ("C2","C5","D1"):
        cells = csv_rows(directory,"map")
        for line in series[2]:
            compare_trace([r for r in cells if float(r["slow_frequency_Hz"])==line["coordinate"]],
                          "range_m","amplitude",line["points"])
    elif id in ("C3","C4","E4"):
        trace(0,1,"roc","Pfa","Pd")
        totals = [int(x) for x in re.findall(r"(\d+) / \d+",case["readout"])]
        rows = csv_rows(directory,"trials")
        assert totals==[sum(int(r[key]) for r in rows) for key in ("false_alarm","detected")]
    elif id=="D2":
        trace(0,0,"channels","angle_deg","sum")
        trace(1,0,"calibration","angle_deg","ratio")
    elif id=="D3":
        trace(0,0,"samples","n","I")
        trace(0,1,"samples","n","Q")
    elif id=="D4":
        trace(0,0,"port_map","position_half_wavelength","index")
    elif id in ("E1","E2","F2"):
        trace(0,0,"throughput","rate_fps","demand_MB_s")
    else:
        raise AssertionError(id)


def run(directory,*args):
    subprocess.run([sys.executable,"-B",*args],cwd=directory,stdout=subprocess.DEVNULL,check=True)


def check_report(directory):
    html = (directory/"report.html").read_text(encoding="utf-8")
    assert "<svg" in html and 'href="summary.json"' in html
    for name in re.findall(r'(?:href|src)="([^"]+)"',html):
        assert (directory/name).is_file(),name
    return json.loads((directory/"summary.json").read_text(encoding="utf-8"))


def verify_sweep(cases, directory):
    samples = csv_rows(directory,"chirp_samples")
    whole = csv_rows(directory,"chirp_spectrum")
    cells = {}
    for row in csv_rows(directory,"chirp_spectrogram"):
        key = (int(row["window_samples"]), float(row["frequency_Hz"]))
        cells.setdefault(key, []).append(row)
    widths, peaks = {}, {}
    for case in cases:
        size = case["windowSize"]
        envelope, instantaneous, spectrum, heat = (plot["series"] for plot in case["plots"])
        compare_trace(samples,"time_ms","envelope",envelope[0]["points"])
        frequency_points = instantaneous[0]["points"]
        assert len(samples) == len(frequency_points)
        for row, (time, frequency) in zip(samples, frequency_points):
            close(float(row["time_ms"]), time)
            if row["instantaneous_Hz"]:
                close(float(row["instantaneous_Hz"]), frequency)
            else:
                assert frequency is None
        compare_trace(whole,"frequency_Hz","amplitude",spectrum[0]["points"])
        center = []
        for row in heat:
            freq = row["coordinate"]
            compare_trace(cells[size,freq],"center_ms","normalized_power",row["points"])
            time, power = row["points"][25]
            assert time == 200
            center.append((freq, power))
        peak, power = max(center, key=lambda point:point[1])
        assert peak == 0 and power > 0
        widths[size] = sum(value >= 0.5*power for _, value in center)
        peaks[size] = power
    assert widths[17] > widths[97]
    assert peaks[17] > peaks[97]


def main():
    reference = subprocess.check_output(["node",str(ROOT/"tests"/"experiment-reference.cjs")],cwd=ROOT)
    cases = json.loads(reference)
    with tempfile.TemporaryDirectory() as tmp:
        directory = Path(tmp)
        with ZipFile(ROOT/"dist/practice/radar-practice.zip") as package:
            package.extractall(directory)
        run(directory,"radar_course.py","iq","--out","A2")
        assert (directory/"A2/iq_report.html").is_file()
        run(directory,"radar_course.py","signals","--out","A4-sweep")
        verify_sweep(cases["sweep"],directory/"A4-sweep")
        for case in cases["lessons"]:
            folder = directory/case["id"]
            args = [a for k,v in case["parameters"].items() for a in ("--set",f"{k}={v}")]
            run(directory,"radar_course.py","lesson",case["id"],"--out",str(folder),*args)
            report = check_report(folder)
            assert report["experiment"]==case["title"] and report["parameters"]==case["parameters"]
            verify_lesson(case,folder)
        for case in cases["labs"]:
            folder = directory/case["experiment"]
            export = directory/"web.json"
            export.write_text(json.dumps(case),encoding="utf-8")
            run(directory,"laboratory.py","--from-web",str(export),"--out",str(folder))
            readings = check_report(folder)["readings"]
            for key,expected in case["values"].items():
                actual = readings[key]
                if type(expected) in (int,float):
                    close(actual,expected)
                else:
                    assert actual==expected,(case["experiment"],key,actual,expected)
    print(f"All 24 lessons and 8 laboratories passed. Compared {len(cases['lessons'])} lesson runs "
          f"and {len(cases['labs'])} laboratory runs against the shipped JavaScript.")


if __name__ == "__main__":
    main()
