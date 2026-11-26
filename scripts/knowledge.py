"""Run the bundled Hugo, then connect its published articles to the course reader."""
import json
import os
import platform
import re
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urljoin

ROOT = Path(__file__).resolve().parents[1]


def knowledge_files(courses):
    system = platform.system()
    if system not in {"Windows", "Linux"} or platform.machine().lower() not in {"x86_64", "amd64"}:
        raise SystemExit("The bundled Hugo 0.166.0 supports Linux and Windows x86-64.")
    binary = ROOT / "tools/hugo" / (system.lower() + "-amd64") / ("hugo.exe" if system == "Windows" else "hugo")
    with TemporaryDirectory() as scratch:
        work = Path(scratch)
        if system == "Linux" and not os.access(binary, os.X_OK):
            # Some ZIP tools discard Unix executable bits when unpacking on Linux.
            binary = Path(shutil.copyfile(binary, work / "hugo"))
            binary.chmod(0o755)
        destination = work / "public"
        subprocess.run([str(binary), "--source", str(ROOT), "--destination", str(destination),
                        "--cacheDir", str(work / "cache"), "--noBuildLock"], check=True)
        files = {"knowledge/" + path.relative_to(destination).as_posix(): path.read_bytes()
                 for path in destination.rglob("*") if path.is_file()}

    articles = json.loads(files["knowledge/index.json"])
    by_slug = {}
    names = set()
    for article in articles:
        filename = article["file"]
        slug = Path(filename).stem
        labels = [article["title"], *article["aliases"]]
        if slug in by_slug or names.intersection(labels) or len(set(labels)) != len(labels):
            raise ValueError(f"Duplicate knowledge slug or term in {filename}")
        names.update(labels)
        by_slug[slug] = article
        article["lessons"] = []
        html = files["knowledge/" + filename].decode("utf-8").split("</article>", 1)[0]
        sections = re.findall(r"<h2 id=\"[^\"]*\">(.*?)</h2>(.*?)(?=<h2\b|\Z)", html, re.S)
        article["preview"] = []
        for heading, body in sections[:2]:
            body = re.sub(r'href="([^"]+)"', lambda m: f'href="{urljoin("knowledge/" + filename, m[1])}"', body)
            article["preview"].append({"heading": heading, "body": body.strip()})

    associations = json.loads((ROOT / "src/reader/lesson-topics.json").read_text(encoding="utf-8"))
    for lesson, slugs in associations.items():
        if lesson not in courses:
            raise ValueError(f"Unknown course {lesson}")
        for slug in slugs:
            if slug not in by_slug:
                raise ValueError(f"Unknown knowledge article {slug} in {lesson}")
            by_slug[slug]["lessons"].append(lesson)
    return files, "const knowledgeArticles = " + json.dumps(articles, ensure_ascii=False) + ";\n"
