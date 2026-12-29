"""Puts a Popular Answer icon on your desktop (Windows, Mac or Linux).

Keep this file in the same folder as the game, then run it once.
It needs Python 3 and nothing else. The game itself does not need Python.
"""
import os
import plistlib
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
# The download calls the game "Popular Answer.html"; the source project calls it index.html.
GAME = next((p for p in (HERE / "Popular Answer.html", HERE / "index.html") if p.exists()), None)
ICONS = HERE / "icons"


def windows():
    script = (
        "$d=[Environment]::GetFolderPath('Desktop');"
        "$s=(New-Object -ComObject WScript.Shell).CreateShortcut("
        "(Join-Path $d 'Popular Answer.lnk'));"
        "$s.TargetPath=$env:PA_GAME;$s.IconLocation=$env:PA_ICON;$s.Save()"
    )
    env = dict(os.environ, PA_GAME=str(GAME), PA_ICON=str(ICONS / "popular-answer.ico"))
    subprocess.run(["powershell", "-NoProfile", "-Command", script], env=env, check=True)


def mac():
    app = Path.home() / "Desktop" / "Popular Answer.app" / "Contents"
    (app / "MacOS").mkdir(parents=True, exist_ok=True)
    (app / "Resources").mkdir(exist_ok=True)
    shutil.copy(ICONS / "popular-answer.icns", app / "Resources" / "icon.icns")
    shutil.copy(GAME, app / "Resources" / "game.html")
    launcher = app / "MacOS" / "popular-answer"
    launcher.write_text('#!/bin/sh\nopen "$(dirname "$0")/../Resources/game.html"\n')
    launcher.chmod(0o755)
    with open(app / "Info.plist", "wb") as f:
        plistlib.dump(
            {
                "CFBundleName": "Popular Answer",
                "CFBundleIdentifier": "local.popular-answer",
                "CFBundleExecutable": "popular-answer",
                "CFBundleIconFile": "icon",
                "CFBundlePackageType": "APPL",
                "CFBundleVersion": "1.0",
            },
            f,
        )


def linux():
    desktop = Path.home() / "Desktop"
    desktop.mkdir(exist_ok=True)
    path = str(GAME).replace("\\", "\\\\").replace('"', '\\"').replace("%", "%%")
    entry = desktop / "popular-answer.desktop"
    entry.write_text(
        "[Desktop Entry]\nType=Application\nName=Popular Answer\n"
        f'Exec=xdg-open "{path}"\nIcon={ICONS / "popular-answer-512.png"}\nCategories=Game;\n'
    )
    entry.chmod(0o755)


def main():
    if GAME is None:
        print('Could not find the game file. Unzip the whole folder first, then run this again.')
        return
    try:
        {"win32": windows, "darwin": mac}.get(sys.platform, linux)()
        print("Done. Look for Popular Answer on your desktop.")
        if sys.platform != "darwin":
            print("Keep this folder where it is, because the icon points to it.")
    except Exception as err:
        print("That didn't work:", err)
        print('You can still play by double-clicking', GAME.name)


if __name__ == "__main__":
    main()
    if sys.stdin and sys.stdin.isatty():
        input("Press Enter to close.")
