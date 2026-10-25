"""
Build and Package Script for NIKKE Overload Gear Optimizer Chrome Extension (Manifest V3)
Generates dist/nikke_overload_optimizer_extension.zip and validates extension assets.
"""

import os
import sys
import json
import zipfile
import shutil

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXTENSION_DIR = os.path.join(PROJECT_ROOT, "extension")
DIST_DIR = os.path.join(PROJECT_ROOT, "dist")
OUTPUT_ZIP = os.path.join(DIST_DIR, "nikke_overload_optimizer_extension.zip")

REQUIRED_FILES = [
    "manifest.json",
    "background.js",
    "content.js",
    "sidepanel.html",
    "sidepanel.css",
    "sidepanel.js",
    os.path.join("shared", "core.js"),
    os.path.join("shared", "chroma.min.js"),
    os.path.join("icons", "icon16.png"),
    os.path.join("icons", "icon48.png"),
    os.path.join("icons", "icon128.png"),
]

def main():
    print("[1/4] Checking required extension assets in extension/...")
    missing = []
    for rel_path in REQUIRED_FILES:
        full_path = os.path.join(EXTENSION_DIR, rel_path)
        if not os.path.exists(full_path):
            missing.append(rel_path)

    if missing:
        print(f"[ERROR] Missing required files: {missing}", file=sys.stderr)
        sys.exit(1)
    print("  ✓ All required files exist.")

    print("[2/4] Validating manifest.json format & permissions...")
    manifest_path = os.path.join(EXTENSION_DIR, "manifest.json")
    with open(manifest_path, "r", encoding="utf-8") as f:
        try:
            manifest_data = json.load(f)
        except Exception as e:
            print(f"[ERROR] Invalid manifest.json JSON syntax: {e}", file=sys.stderr)
            sys.exit(1)

    assert manifest_data.get("manifest_version") == 3, "Manifest version must be 3"
    assert "sidePanel" in manifest_data.get("permissions", []), "sidePanel permission required"
    print(f"  ✓ Valid Manifest V3: {manifest_data.get('name')} v{manifest_data.get('version')}")

    print("[3/4] Preparing output directory...")
    os.makedirs(DIST_DIR, exist_ok=True)
    if os.path.exists(OUTPUT_ZIP):
        os.remove(OUTPUT_ZIP)

    print("[4/4] Packaging extension to dist/nikke_overload_optimizer_extension.zip...")
    total_files = 0
    with zipfile.ZipFile(OUTPUT_ZIP, "w", zipfile.ZIP_DEFLATED) as zf:
        for root, dirs, files in os.walk(EXTENSION_DIR):
            for file in files:
                abs_file = os.path.join(root, file)
                rel_file = os.path.relpath(abs_file, EXTENSION_DIR)
                zf.write(abs_file, rel_file)
                total_files += 1

    zip_size_kb = os.path.getsize(OUTPUT_ZIP) / 1024
    print(f"  ✓ Successfully packaged {total_files} files into:")
    print(f"    {OUTPUT_ZIP} ({zip_size_kb:.1f} KB)")
    print("\n[SUCCESS] Extension is ready for direct loading or distribution!")
    print(f"Developer Unpacked Folder: {EXTENSION_DIR}")
    print(f"Packaged Distribution Zip: {OUTPUT_ZIP}")

if __name__ == "__main__":
    main()
