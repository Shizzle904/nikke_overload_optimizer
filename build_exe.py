"""
Automated PyInstaller Build Script for NIKKE 词条优化辅助.
Generates a standalone single-file executable (dist/NIKKE词条优化辅助.exe).
"""

import os
import sys
import shutil
import subprocess

PROJECT_ROOT = os.path.dirname(os.path.abspath(__file__))
GUI_DIR = os.path.join(PROJECT_ROOT, "gui")
DIST_DIR = os.path.join(PROJECT_ROOT, "dist")
BUILD_DIR = os.path.join(PROJECT_ROOT, "build")

EXE_NAME = "NIKKE词条优化辅助"


def build_standalone_exe():
    print(f"[*] Starting PyInstaller build for {EXE_NAME}...")

    # PyInstaller arguments
    cmd = [
        sys.executable,
        "-m", "PyInstaller",
        "--clean",
        "--noconfirm",
        "--onefile",
        "--windowed",
        "--name", EXE_NAME,
        "--add-data", f"{GUI_DIR};gui",
        "--add-data", f"{os.path.join(PROJECT_ROOT, 'server')};server",
        "--hidden-import", "webview",
        "--hidden-import", "webview.platforms.winforms",
        "--hidden-import", "webview.platforms.edgechromium",
        "--hidden-import", "clr",
        "--hidden-import", "tkinter",
        "--hidden-import", "tkinter.filedialog",
        os.path.join(PROJECT_ROOT, "desktop.py")
    ]

    print("[*] Running command:")
    print(" ".join(cmd))

    res = subprocess.run(cmd, cwd=PROJECT_ROOT)
    if res.returncode == 0:
        exe_path = os.path.join(DIST_DIR, f"{EXE_NAME}.exe")
        if os.path.exists(exe_path):
            size_mb = os.path.getsize(exe_path) / (1024 * 1024)
            print(f"[+] Build successful! Standalone executable created at:")
            print(f"    {exe_path} ({size_mb:.2f} MB)")
            return True
        else:
            print("[!] Build finished but output exe was not found.")
            return False
    else:
        print(f"[!] PyInstaller build failed with exit code {res.returncode}")
        return False


if __name__ == "__main__":
    success = build_standalone_exe()
    sys.exit(0 if success else 1)
