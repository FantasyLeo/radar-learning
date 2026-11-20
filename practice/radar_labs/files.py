"""用 UTF-8 编写课程实验的 CSV 和 JSON 记录。"""
import csv
import json


def write_table(directory, name, columns, rows):
    with (directory / (name + ".csv")).open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(columns)
        writer.writerows(rows)


def save_json(directory, name, obj):
    (directory / name).write_text(json.dumps(obj, ensure_ascii=False, indent=2),
                                  encoding="utf-8")


def load_json(directory, name):
    return json.loads((directory / name).read_text(encoding="utf-8"))
