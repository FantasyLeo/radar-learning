"""用临时目录复核各实验、真值隔离与截断记录处理。"""
import csv
import math
import tempfile
from pathlib import Path

from .detection import statistics
from .iq_experiment import iq_experiment
from .radar_design import array_examples, design, fmcw
from .recordings import diagnose, read_record, record, replay, score
from .signal_experiments import paths, signals


def check_iq(directory):
    for f,phase,rate,count,expected in [(125,0,1000,40,125),(125,90,1000,40,125),
                                        (-125,0,1000,40,-125),(137,0,1000,40,125),
                                        (600,0,1000,40,-400),(600,0,2000,80,600)]:
        summary = iq_experiment(directory,f,phase,rate,count)
        assert summary["peak_frequency_Hz"] == expected
        assert math.isclose(summary["first_Q"],math.sin(math.radians(phase)),abs_tol=1e-12)
        assert summary["max_inverse_dft_error"] < 1e-12 and summary["max_alias_sample_error"] < 1e-12
        with (directory/"iq_spectrum.csv").open(encoding="utf-8") as file:
            bins = {float(r["frequency_Hz"]):r for r in csv.DictReader(file)}
        assert len(bins) == count
        if f == 137:
            assert .6 < float(bins[125]["IQ_magnitude_over_N"]) < .75
            assert float(bins[150]["IQ_magnitude_over_N"]) > .5
        else:
            assert math.isclose(summary["peak_magnitude_over_N"],1,abs_tol=1e-12)
        if abs(f) == 125:
            assert all(math.isclose(float(bins[b]["I_only_magnitude_over_N"]),.5,abs_tol=1e-12) for b in (-125,125))
        with (directory/"iq_samples.csv").open(encoding="utf-8") as file:
            samples = list(csv.DictReader(file))
        assert len(samples) == count
        assert math.isclose(float(samples[1]["Q"]),math.sin(2*math.pi*f/rate+math.radians(phase)),abs_tol=1e-12)
        html = (directory/"iq_report.html").read_text(encoding="utf-8")
        assert all(f'data-plot="{name}"' in html for name in ("time","iq","frequency","real"))


def selftest():
    with tempfile.TemporaryDirectory() as tmp:
        directory = Path(tmp)
        check_iq(directory)
        signals(directory)
        paths(directory)
        array_examples(directory)
        statistics(directory, 11)
        diagnose(directory)
        design(directory)
        fmcw(directory)
        for velocity in (0.0, 0.625, -0.625):
            record(directory, velocity, 12.0, 7, 0)
            (directory/"truth.json").rename(directory/"reference.json")
            first = replay(directory, "rect")
            (directory/"reference.json").rename(directory/"truth.json")
            errors = score(directory)
            assert abs(errors["range_error_m"]) < 1e-9 and abs(errors["velocity_error_m_s"]) < 1e-9
            assert replay(directory,"hann")["velocity_m_s"] == first["velocity_m_s"]
        path = directory/"iq.f32"
        path.write_bytes(path.read_bytes()[:-8])
        try:
            read_record(directory)
        except ValueError:
            pass
        else:
            raise AssertionError("截断记录应被拒绝")
        print("PASS: signal, path, variance experiments, waveform, array, file replay and truth isolation")
