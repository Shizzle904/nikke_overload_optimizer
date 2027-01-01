"""
Build, Sync, and Package Script for NIKKE Overload Gear Optimizer Chrome Extension (MV3).
1. Syncs SSoT config/game_rules.json -> extension/shared/core/config.js and auto-generated blocks.
2. Assembles modular CSS/JS source modules into compact runtime entrypoints
   (sidepanel.css, shared/core.js, ui/bundle.js) so MV3 & test harnesses load cleanly in <= 4 HTTP requests.
3. Validates Manifest V3 & packages dist/nikke_overload_optimizer_extension.zip.
"""

import argparse
import json
import os
import re
import sys
import zipfile

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG_PATH = os.path.join(PROJECT_ROOT, "config", "game_rules.json")
EXTENSION_DIR = os.path.join(PROJECT_ROOT, "extension")
DIST_DIR = os.path.join(PROJECT_ROOT, "dist")
OUTPUT_ZIP = os.path.join(DIST_DIR, "nikke_overload_optimizer_extension.zip")
JS_CONFIG_PATH = os.path.join(EXTENSION_DIR, "shared", "core", "config.js")

STYLE_MODULES = [
    os.path.join("styles", "tokens.css"),
    os.path.join("styles", "layout.css"),
    os.path.join("styles", "header_profile.css"),
    os.path.join("styles", "gear_cards.css"),
    os.path.join("styles", "charts.css"),
    os.path.join("styles", "targets.css"),
    os.path.join("styles", "decision_modals.css"),
    os.path.join("styles", "guidance.css"),
]

CORE_MODULES = [
    os.path.join("shared", "core", "config.js"),
    os.path.join("shared", "core", "constants.js"),
    os.path.join("shared", "core", "pmf_math.js"),
    os.path.join("shared", "core", "mechanics.js"),
    os.path.join("shared", "core", "stage1_dag.js"),
    os.path.join("shared", "core", "stage2_markov.js"),
    os.path.join("shared", "core", "s2_policy.js"),
    os.path.join("shared", "core", "ev_locks.js"),
    os.path.join("shared", "core", "potential.js"),
    os.path.join("shared", "core", "allocator.js"),
    os.path.join("shared", "core", "optimizer.js"),
    os.path.join("shared", "core", "blabla_parser.js"),
    os.path.join("shared", "core", "export.js"),
]

UI_MODULES = [
    os.path.join("persistence", "profile_store.js"),
    os.path.join("adapters", "blabla_sync.js"),
    os.path.join("ui", "icons.js"),
    os.path.join("ui", "chart_svg.js"),
    os.path.join("ui", "modals.js"),
    os.path.join("ui", "layout_shell.js"),
    os.path.join("ui", "targets_panel.js"),
    os.path.join("ui", "gear_cards.js"),
    os.path.join("ui", "guidance.js"),
    os.path.join("ui", "decision_panel.js"),
    os.path.join("ui", "simulator.js"),
]

REQUIRED_FILES = [
    "manifest.json",
    "background.js",
    "content.js",
    os.path.join("content", "overlay_drawer.js"),
    "sidepanel.html",
    "sidepanel.css",
    "sidepanel.js",
    os.path.join("shared", "core.js"),
    os.path.join("ui", "bundle.js"),
    os.path.join("icons", "icon16.png"),
    os.path.join("icons", "icon48.png"),
    os.path.join("icons", "icon128.png"),
] + STYLE_MODULES + CORE_MODULES + UI_MODULES

EXCLUDED_DIR_NAMES = {"__pycache__", ".git"}
EXCLUDED_FILE_PREFIXES = ("_tmp_",)
EXCLUDED_FILE_NAMES = {"mock_page.html", ".DS_Store", "Thumbs.db"}


def load_game_rules() -> dict:
    with open(CONFIG_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def format_int_key_map(mapping: dict, indent: int = 4) -> str:
    pad = " " * indent
    inner_pad = " " * (indent + 2)
    lines = ["{"]
    items = list(mapping.items())
    for idx, (k, v) in enumerate(items):
        comma = "," if idx < len(items) - 1 else ""
        key_expr = str(int(k)) if str(k).isdigit() else json.dumps(k, ensure_ascii=False)
        lines.append(f"{inner_pad}{key_expr}: {json.dumps(v, ensure_ascii=False)}{comma}")
    lines.append(f"{pad}}}")
    return "\n".join(lines)


def render_config_js(rules: dict) -> str:
    ui_templates = [
        {
            "id": t["id"],
            "name": t["name"],
            "desc": t["desc"],
            "targets": t["targets"],
            "min_tiers": t["min_tiers"],
        }
        for t in rules["templates"]
        if t.get("ui_visible", True)
    ]
    payload = {
        "schema_version": rules["schema_version"],
        "pieces": rules["pieces"],
        "piece_names_cn": rules["piece_names_cn"],
        "slot_chances": rules["slot_chances"],
        "attribute_weights": rules["attribute_weights"],
        "attribute_names_cn": rules["attribute_names_cn"],
        "attribute_short_cn": rules["attribute_short_cn"],
        "attribute_priorities": rules["attribute_priorities"],
        "slot_position_values": rules["slot_position_values"],
        "secondary_candidate_attributes": rules["secondary_candidate_attributes"],
        "default_secondary_attributes": rules["default_secondary_attributes"],
        "tier_weights": rules["tier_weights"],
        "tier_values": rules["tier_values"],
        "costs": rules["costs"],
        "v3_strategy": rules["v3_strategy"],
        "templates": ui_templates,
        "blablalink": rules["blablalink"],
    }
    json_blob = json.dumps(payload, ensure_ascii=False, indent=2)
    return (
        "/**\n"
        " * AUTO-GENERATED from config/game_rules.json by scripts/build_extension.py\n"
        " * Do NOT edit manually — update config/game_rules.json and run build_extension.py.\n"
        " */\n"
        "(function (global) {\n"
        "  'use strict';\n"
        f"  const GAME_CONFIG = {json_blob};\n"
        "  global.NIKKE_CONFIG = GAME_CONFIG;\n"
        "  if (typeof module !== 'undefined' && module.exports) {\n"
        "    module.exports = GAME_CONFIG;\n"
        "  }\n"
        "})(typeof window !== 'undefined' ? window : globalThis);\n"
    )


def render_content_rules_block(rules: dict) -> str:
    bl = rules["blablalink"]
    return "\n".join([
        "  // BEGIN AUTO-GENERATED BLABLA_RULES",
        f"  const OFFICIAL_TIER_VALUES = {json.dumps(rules['tier_values'], ensure_ascii=False)};",
        f"  const ATTR_DEFINITIONS = {json.dumps(bl['attr_definitions'], ensure_ascii=False)};",
        f"  const CHAR_NAME_MAP = {format_int_key_map(bl['base_nikke_names'], indent=2)};",
        f"  const BLABLA_API_URL = {json.dumps(bl['api_url'], ensure_ascii=False)};",
        f"  const BLABLA_PROBE_AREAS = {json.dumps(bl['probe_areas'])};",
        f"  const INVALID_NAME_EXACT_LIST = {json.dumps(bl['invalid_character_names_exact'], ensure_ascii=False)};",
        f"  const INVALID_NAME_SUBS = {json.dumps(bl['invalid_character_name_substrings'], ensure_ascii=False)};",
        f"  const BLABLA_TIMING = {json.dumps(bl['timing'])};",
        "  // END AUTO-GENERATED BLABLA_RULES",
    ])


def render_base_names_block(rules: dict) -> str:
    bl = rules["blablalink"]
    return "\n".join([
        "  // BEGIN AUTO-GENERATED BASE_NAMES",
        f"  const BASE_NIKKE_NAMES = {format_int_key_map(bl['base_nikke_names'], indent=2)};",
        f"  const INVALID_CHARACTER_NAMES_EXACT = new Set({json.dumps(bl['invalid_character_names_exact'], ensure_ascii=False)});",
        f"  const INVALID_CHARACTER_NAME_SUBSTRINGS = {json.dumps(bl['invalid_character_name_substrings'], ensure_ascii=False)};",
        "  // END AUTO-GENERATED BASE_NAMES",
    ])


def render_inpage_rules_block(rules: dict) -> str:
    bl = rules["blablalink"]
    return "\n".join([
        "    // BEGIN AUTO-GENERATED INPAGE_RULES",
        f"    const BASE_NAMES = {format_int_key_map(bl['base_nikke_names'], indent=4)};",
        f"    const INVALID_EXACT = new Set({json.dumps(bl['invalid_character_names_exact'], ensure_ascii=False)});",
        f"    const INVALID_SUBS = {json.dumps(bl['invalid_character_name_substrings'], ensure_ascii=False)};",
        f"    const BLABLA_API_URL = {json.dumps(bl['api_url'], ensure_ascii=False)};",
        f"    const BLABLA_PROBE_AREAS = {json.dumps(bl['probe_areas'])};",
        f"    const OFFICIAL_TIER_VALUES = {json.dumps(rules['tier_values'], ensure_ascii=False)};",
        f"    const ATTR_DEFINITIONS = {json.dumps(bl['attr_definitions'], ensure_ascii=False)};",
        f"    const BLABLA_TIMING = {json.dumps(bl['timing'])};",
        "    // END AUTO-GENERATED INPAGE_RULES",
    ])


def _replace_marker_block(text: str, begin_marker: str, end_marker: str, replacement: str) -> str:
    pattern = re.compile(
        rf"^[ \t]*{re.escape(begin_marker)}.*?^[ \t]*{re.escape(end_marker)}",
        re.MULTILINE | re.DOTALL,
    )
    if not pattern.search(text):
        return text
    return pattern.sub(lambda _m: replacement, text, count=1)


def _assemble_text_bundle(rel_paths: list, banner: str, is_css: bool = False) -> str:
    parts = [banner]
    for rel in rel_paths:
        full_path = os.path.join(EXTENSION_DIR, rel)
        with open(full_path, "r", encoding="utf-8") as f:
            body = f.read().rstrip()
        norm_rel = rel.replace("\\", "/")
        if is_css:
            parts.append(f"/* === Module: {norm_rel} === */\n{body}\n")
        else:
            parts.append(f"// === Module: {norm_rel} ===\n{body};\n")
    return "\n".join(parts)


def sync_file(path: str, new_content: str, check_only: bool, drifted: list) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    old_content = None
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            old_content = f.read()
    if old_content != new_content:
        if check_only:
            drifted.append(os.path.relpath(path, PROJECT_ROOT))
        else:
            with open(path, "w", encoding="utf-8", newline="\n") as f:
                f.write(new_content)


def sync_game_rules(check_only: bool = False) -> list:
    rules = load_game_rules()
    drifted = []

    config_js_text = render_config_js(rules)
    sync_file(JS_CONFIG_PATH, config_js_text, check_only, drifted)

    content_js = os.path.join(EXTENSION_DIR, "content.js")
    if os.path.exists(content_js):
        with open(content_js, "r", encoding="utf-8") as f:
            src = f.read()
        updated = _replace_marker_block(
            src,
            "// BEGIN AUTO-GENERATED BLABLA_RULES",
            "// END AUTO-GENERATED BLABLA_RULES",
            render_content_rules_block(rules),
        )
        sync_file(content_js, updated, check_only, drifted)

    sidepanel_js = os.path.join(EXTENSION_DIR, "sidepanel.js")
    if os.path.exists(sidepanel_js):
        with open(sidepanel_js, "r", encoding="utf-8") as f:
            src = f.read()
        updated = _replace_marker_block(
            src,
            "// BEGIN AUTO-GENERATED BASE_NAMES",
            "// END AUTO-GENERATED BASE_NAMES",
            render_base_names_block(rules),
        )
        updated = _replace_marker_block(
            updated,
            "// BEGIN AUTO-GENERATED INPAGE_RULES",
            "// END AUTO-GENERATED INPAGE_RULES",
            render_inpage_rules_block(rules),
        )
        sync_file(sidepanel_js, updated, check_only, drifted)

    # Assemble runtime bundles from modular source files
    css_bundle = _assemble_text_bundle(
        STYLE_MODULES,
        "/* AUTO-GENERATED BUNDLE from extension/styles/*.css by scripts/build_extension.py */\n",
        is_css=True,
    )
    sync_file(os.path.join(EXTENSION_DIR, "sidepanel.css"), css_bundle, check_only, drifted)

    core_bundle = _assemble_text_bundle(
        CORE_MODULES,
        "/* AUTO-GENERATED BUNDLE from extension/shared/core/*.js by scripts/build_extension.py */\n",
        is_css=False,
    )
    sync_file(os.path.join(EXTENSION_DIR, "shared", "core.js"), core_bundle, check_only, drifted)

    ui_bundle = _assemble_text_bundle(
        UI_MODULES,
        "/* AUTO-GENERATED BUNDLE from extension/{persistence,adapters,ui}/*.js by scripts/build_extension.py */\n",
        is_css=False,
    )
    sync_file(os.path.join(EXTENSION_DIR, "ui", "bundle.js"), ui_bundle, check_only, drifted)

    return drifted


def main():
    parser = argparse.ArgumentParser(description="Sync SSoT config, assemble bundles, and build extension zip.")
    parser.add_argument("--check", action="store_true", help="Verify generated extension configs/bundles are up to date.")
    args = parser.parse_args()

    print("[0/4] Syncing config/game_rules.json and assembling modular bundles...")
    drifted = sync_game_rules(check_only=args.check)
    if args.check:
        if drifted:
            print(f"[ERROR] Out-of-sync generated files: {drifted}", file=sys.stderr)
            sys.exit(1)
        print("  ✓ All generated config and bundle files are synchronized.")
        return
    print("  ✓ Synced config.js, rule blocks, sidepanel.css, shared/core.js, and ui/bundle.js.")

    print("[1/4] Checking required extension assets in extension/...")
    missing = [rel for rel in REQUIRED_FILES if not os.path.exists(os.path.join(EXTENSION_DIR, rel))]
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
            dirs[:] = [d for d in sorted(dirs) if d not in EXCLUDED_DIR_NAMES]
            for file in sorted(files):
                if file in EXCLUDED_FILE_NAMES or file.startswith(EXCLUDED_FILE_PREFIXES) or file.endswith(".pyc"):
                    continue
                abs_file = os.path.join(root, file)
                rel_file = os.path.relpath(abs_file, EXTENSION_DIR)
                zf.write(abs_file, rel_file)
                total_files += 1

    zip_size_kb = os.path.getsize(OUTPUT_ZIP) / 1024
    print(f"  ✓ Successfully packaged {total_files} files into:")
    print(f"    {OUTPUT_ZIP} ({zip_size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
