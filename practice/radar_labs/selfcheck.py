"""用临时目录复核各实验、真值隔离与截断记录处理。"""
import tempfile
from pathlib import Path

from .detection import statistics
from .radar_design import array_examples, design, fmcw
from .recordings import diagnose, read_record, record, replay, score
from .signal_experiments import paths, signals


def selftest():
    with tempfile.TemporaryDirectory() as tmp:
        directory = Path(tmp)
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
