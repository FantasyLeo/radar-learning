"""Build the offline-compatible static site using only the Python standard library."""
import argparse
import io
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
PRACTICE = ROOT / "practice"
DIST = ROOT / "dist"


def source(path):
    return (SRC / path).read_text(encoding="utf-8-sig")


def bundle(folder, names, extension="js"):
    return "\n".join(source(f"{folder}/{name}.{extension}").rstrip() for name in names.split()) + "\n"


def load_data(path):
    return json.loads(path.read_text(encoding="utf-8"))


def js(value):
    return json.dumps(value, ensure_ascii=False, indent=2)


def lab_files():
    return sorted(p for p in PRACTICE.rglob("*") if p.is_file()
                  and "__pycache__" not in p.parts and (p.suffix in {".py", ".m", ".cpp", ".md"} or p == PRACTICE/"radar_labs"/"lab_controls.json")
                  and (p.parent == PRACTICE or (p.parent / "__init__.py").is_file()))


def site_files():
    files = {}
    content = SRC / "content"
    tags = ['<script src="content/catalog.js"></script>']
    files["content/catalog.js"] = "globalThis.CourseCatalog = {};\n"
    for lesson in sorted(content.glob("[A-F]/*.json")):
        code = lesson.stem
        path = f"content/{code}.js"
        files[path] = f"CourseCatalog.{code} = {js(load_data(lesson))};\n"
        tags.append(f'<script src="{path}"></script>')
    files["index.html"] = source("index.html").replace("<!-- lesson-scripts -->", "\n".join(tags))
    guides = {p.stem: load_data(p) for p in sorted((content / "labs").glob("*.json"))}
    files["course-tables.js"] = (
        "const courseTables = " + js(load_data(content / "reference-tables.json")) +
        ";\nconst labGuides = " + js(guides) + ";\n"
    )
    files["course.js"] = (
        "const Course = (() => {\n" +
        bundle("reader", "state catalog deep-reading practice-guide lesson") +
        "return {ids, valid, parseRoute, side, overview, lesson, assessment, workshops, bindLesson, reset, labsFor, labGuide};\n})();\n"
    )
    files["labs.js"] = (
        "const Laboratory = (() => {\nconst S = Simulation;\n" +
        "const definitions = " + js(load_data(PRACTICE / "radar_labs/lab_controls.json")) + ";\n" +
        bundle("labs", "charts pulse velocity detection array fmcw pipeline compute laboratory") +
        "return {definitions, lessonIds, render, mount, dispose, resolve, compute};\n})();\n"
    )
    files["course-demos.js"] = (
        "(() => {\n'use strict';\n" +
        bundle("demos", "plot-tools signal iq echo data-cube detection monopulse fourier path-power recording waveform-array mount") +
        "})();\n"
    )
    files["app.js"] = bundle("app", "state layout legacy-pages navigation")
    files["data.js"] = bundle("primers", "lessons questions")
    files["teaching-data.js"] = bundle("primers",
        "glossary concept-notes-a concept-notes-b concept-notes-c concept-notes-d "
        "concept-notes-e concept-notes-f concept-notes summaries symbols formulas")
    files["teaching.js"] = source("primers/reader.js")
    files["plot-reader.js"] = source("reader/plot-reader.js")
    files["simulation.js"] = source("simulation/signal-model.js")
    files["physics.js"] = source("simulation/physics.js")
    files["style.css"] = bundle("styles", "base overview reading responsive labs typography", "css")
    files["course.css"] = bundle("styles", "course book", "css")
    files["course-demos.css"] = source("styles/demos.css")

    archive = io.BytesIO()
    with ZipFile(archive, "w") as package:
        for item in lab_files():
            name = item.relative_to(PRACTICE).as_posix()
            # Normalize text for identical packages in checkouts with different line endings.
            data = item.read_text(encoding="utf-8-sig").encode("utf-8")
            files["practice/" + name] = data
            entry = ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            package.writestr(entry, data, compress_type=ZIP_DEFLATED)
    files["practice/radar-practice.zip"] = archive.getvalue()
    return files


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify existing outputs without writing")
    args = parser.parse_args()
    differences = []
    for name, value in site_files().items():
        path = DIST / name
        data = value.encode("utf-8") if isinstance(value, str) else value
        actual = path.read_bytes() if path.exists() else None
        if actual == data or (actual and not name.endswith(".zip") and actual.replace(b"\r\n", b"\n") == data):
            continue
        if args.check:
            differences.append(name)
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    if differences:
        raise SystemExit("Outdated static assets: " + ", ".join(differences))
    print("Static site verified." if args.check else "Static site built in dist/.")


if __name__ == "__main__":
    main()
