"""Builds Popular Answer into one offline HTML file. Needs Python 3.9+ and nothing else.

    python build.py           rebuild index.html from src/
    python build.py --check   check the questions and that index.html is up to date
    python build.py --zip     also make dist/Popular-Answer.zip to share with players
"""
import base64
import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
OUT = ROOT / "index.html"


def b64(path):
    return base64.b64encode(path.read_bytes()).decode()


def read(path):
    return path.read_text(encoding="utf-8")


def check_questions(text):
    """Returns a list of problems in questions.txt."""
    problems, seen = [], set()
    for n, line in enumerate(text.strip().splitlines(), 1):
        question, *parts = line.split("|")
        where = f"questions.txt line {n} ({question[:40]})"
        if question in seen:
            problems.append(f"{where}: the question is there twice")
        seen.add(question)
        points = []
        for part in parts:
            if part.startswith("~"):
                continue
            answer, _, value = part.rpartition("=")
            if not answer.split("/")[0].strip() or not value.isdigit():
                problems.append(f"{where}: can't read the answer '{part}'")
                continue
            points.append(int(value))
        if not 3 <= len(points) <= 8:
            problems.append(f"{where}: needs 3 to 8 answers, has {len(points)}")
        if points != sorted(points, reverse=True):
            problems.append(f"{where}: put answers in order from most to fewest points")
        if sum(points) > 100:
            problems.append(f"{where}: points add up to {sum(points)}, over 100")
        if points and points[-1] < 1:
            problems.append(f"{where}: every answer needs at least 1 point")
    return problems


def build():
    fonts = "".join(
        f"@font-face{{font-family:Overpass;font-weight:{w};src:url(data:font/woff2;base64,"
        f"{b64(ROOT / 'fonts' / f'overpass-latin-{w}-normal.woff2')}) format(\"woff2\")}}"
        for w in (600, 800, 900)
    )
    page = read(SRC / "index.html")
    for key, value in {
        "ICON": "data:image/png;base64," + b64(ROOT / "icons" / "popular-answer-256.png"),
        "FONT": fonts,
        "CSS": read(SRC / "style.css"),
        # "<" is escaped so no question can close the script tag
        "BANK": json.dumps(read(SRC / "questions.txt")).replace("<", "\\u003c"),
        "JS": read(SRC / "game.js"),
    }.items():
        page = page.replace(f"%%{key}%%", value)
    return page


def make_zip(page):
    path = ROOT / "dist" / "Popular-Answer.zip"
    path.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("Popular Answer/Popular Answer.html", page)
        z.write(ROOT / "make_desktop_icon.py", "Popular Answer/Make Desktop Icon.py")
        z.write(ROOT / "docs" / "PLAYERS.txt", "Popular Answer/README.txt")
        z.write(ROOT / "LICENSE", "Popular Answer/LICENSE.txt")
        z.write(ROOT / "fonts" / "OFL.txt", "Popular Answer/Overpass-LICENSE.txt")
        for icon in sorted((ROOT / "icons").iterdir()):
            z.write(icon, f"Popular Answer/icons/{icon.name}")
    return path


def main():
    text = read(SRC / "questions.txt")
    problems = check_questions(text)
    page = build()
    if "--check" in sys.argv and (not OUT.exists() or read(OUT) != page):
        problems.append("index.html is out of date. Run: python build.py")
    if problems:
        sys.exit("\n".join(problems))
    print(f"{len(text.strip().splitlines())} questions OK")
    if "--check" in sys.argv:
        return
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(page)
    print("Built", OUT.name)
    if "--zip" in sys.argv:
        print("Built", make_zip(page).relative_to(ROOT))


if __name__ == "__main__":
    main()
