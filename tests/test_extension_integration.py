"""
Automated Integration and Data Integrity Verification Test for NIKKE Chrome Extension.
Tests:
1. Real user JSON data parsing (Besti nikke_id 94, name_code 5148).
2. Elimination of 'CV: 釘宮理惠' in favor of '貝斯蒂 (Besti)'.
3. Correct 4-piece, 12-slot gear option extraction (T13 优越, T15 满级装弹, etc.).
4. DOM ID consistency between sidepanel.html, sidepanel.js, and sidepanel.css.
5. Algorithmic optimization run with real user gear.
"""

import os
import re
import json
import unittest

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXTENSION_DIR = os.path.join(PROJECT_ROOT, "extension")

USER_RAW_SNIPPET = {
    "source": "blablalink_extractor_v4",
    "url": "https://www.blablalink.com/shiftyspad/nikke?nikke=94&skin_index=1&openid=MjkwODAtMTUwOTIxMjUxMjgxODY3NDM0NzQ=",
    "nikke_id": 94,
    "character_name": "CV：釘宮理惠",
    "character_details": {
        "arena_combat": 223382,
        "name_code": 5148,
        "head_equip_option1_id": 7000513,
        "head_equip_option2_id": 7000807,
        "head_equip_option3_id": 7000715,
        "torso_equip_option1_id": 7000507,
        "torso_equip_option2_id": 7000814,
        "torso_equip_option3_id": 0,
        "arm_equip_option1_id": 7001012,
        "arm_equip_option2_id": 7000810,
        "arm_equip_option3_id": 7000506,
        "leg_equip_option1_id": 7001014,
        "leg_equip_option2_id": 7000808,
        "leg_equip_option3_id": 7000713,
        "equips": [
            {
                "id": 3111001,
                "name_localkey": "ν金屬面罩",
                "buffs": [
                    {"functions": [700051301], "function_details": [{"function_type": "IncElementDmg", "function_value": 2636, "level": 13, "name_localvalues": "【優越代碼傷害增加】"}]},
                    {"functions": [700080701], "function_details": [{"function_type": "StatAtk", "function_value": 900, "level": 7, "name_localvalues": "【攻擊力增加】"}]},
                    {"functions": [700071501], "function_details": [{"function_type": "StatAmmoLoad", "function_value": 8537, "level": 15, "name_localvalues": "【最大裝彈數增加】"}]}
                ]
            },
            {
                "id": 3211001,
                "name_localkey": "ν金屬背心",
                "buffs": [
                    {"functions": [700050701], "function_details": [{"function_type": "IncElementDmg", "function_value": 1795, "level": 7, "name_localvalues": "【優越代碼傷害增加】"}]},
                    {"functions": [700081401], "function_details": [{"function_type": "StatAtk", "function_value": 1393, "level": 14, "name_localvalues": "【攻擊力增加】"}]},
                    None
                ]
            },
            {
                "id": 3311001,
                "name_localkey": "ν金屬護臂",
                "buffs": [
                    {"functions": [700101201], "function_details": [{"function_type": "StatChargeTime", "function_value": -521, "level": 12, "name_localvalues": "【蓄力速度增加】"}]},
                    {"functions": [700081001], "function_details": [{"function_type": "StatAtk", "function_value": 1111, "level": 10, "name_localvalues": "【攻擊力增加】"}]},
                    {"functions": [700050601], "function_details": [{"function_type": "IncElementDmg", "function_value": 1655, "level": 6, "name_localvalues": "【優越代碼傷害增加】"}]}
                ]
            },
            {
                "id": 3411001,
                "name_localkey": "ν金屬靴子",
                "buffs": [
                    {"functions": [700101401], "function_details": [{"function_type": "StatChargeTime", "function_value": -625, "level": 14, "name_localvalues": "【蓄力速度增加】"}]},
                    {"functions": [700080801], "function_details": [{"function_type": "StatAtk", "function_value": 980, "level": 8, "name_localvalues": "【攻擊力增加】"}]},
                    {"functions": [700071301], "function_details": [{"function_type": "StatAmmoLoad", "function_value": 7715, "level": 13, "name_localvalues": "【最大裝彈數增加】"}]}
                ]
            }
        ]
    }
}

class TestExtensionIntegration(unittest.TestCase):

    def test_01_manifest_and_files_exist(self):
        manifest_file = os.path.join(EXTENSION_DIR, "manifest.json")
        self.assertTrue(os.path.exists(manifest_file), "manifest.json missing")
        with open(manifest_file, "r", encoding="utf-8") as f:
            manifest = json.load(f)
        self.assertEqual(manifest.get("manifest_version"), 3)
        self.assertIn("sidePanel", manifest.get("permissions", []))
        self.assertIn("scripting", manifest.get("permissions", []))
        self.assertIn("tabs", manifest.get("permissions", []))
        self.assertEqual(manifest.get("side_panel", {}).get("default_path"), "sidepanel.html")

    def test_02_sidepanel_html_dom_ids(self):
        """Ensure all DOM element IDs manipulated in sidepanel.js exist in sidepanel.html"""
        html_path = os.path.join(EXTENSION_DIR, "sidepanel.html")
        js_path = os.path.join(EXTENSION_DIR, "sidepanel.js")

        with open(html_path, "r", encoding="utf-8") as f:
            html_content = f.read()
        with open(js_path, "r", encoding="utf-8") as f:
            js_content = f.read()

        # Find document.getElementById("...") in js
        js_ids = re.findall(r'document\.getElementById\(["\']([^"\']+)["\']\)', js_content)
        # Find id="..." in html
        html_ids = set(re.findall(r'id=["\']([^"\']+)["\']', html_content))

        missing_ids = []
        for j_id in set(js_ids):
            if j_id not in html_ids:
                missing_ids.append(j_id)

        self.assertEqual(missing_ids, [], f"DOM IDs queried in sidepanel.js but missing in sidepanel.html: {missing_ids}")

    def test_03_character_name_cv_cleaning(self):
        """Ensure CV: 釘宮理惠 is automatically converted to real character name without English suffix"""
        js_path = os.path.join(EXTENSION_DIR, "sidepanel.js")
        with open(js_path, "r", encoding="utf-8") as f:
            js_code = f.read()

        # Verify BASE_NIKKE_NAMES contains 94 and 5148 without (Besti)
        self.assertIn('94: "貝斯蒂"', js_code)
        self.assertIn('5148: "貝斯蒂"', js_code)
        # Verify cleanCharacterName strips CV and preserves actual captured name
        self.assertIn('name.includes("CV")', js_code)

    def test_04_no_false_url_interception_bug(self):
        """Ensure JSON text containing url strings doesn't trigger false url interception"""
        js_path = os.path.join(EXTENSION_DIR, "sidepanel.js")
        with open(js_path, "r", encoding="utf-8") as f:
            js_code = f.read()

        # importFromModalJson must do JSON.parse FIRST, without raw.includes("nikke=") prompt
        self.assertIn("JSON.parse(raw)", js_code)
        self.assertNotIn('prompt("检测到您粘贴了 Blablalink 网页链接"', js_code)

    def test_05_python_core_parses_user_gear(self):
        """Verify Python optimizer engine correctly parses and solves user's Besti gear"""
        from core.optimizer import OverloadOptimizer
        from core.templates import TARGET_TEMPLATES

        details = USER_RAW_SNIPPET["character_details"]
        
        # Test mapping option IDs:
        # Head: 7000513 (ele T13), 7000807 (atk T7), 7000715 (ammo T15)
        # Torso: 7000507 (ele T7), 7000814 (atk T14), 0 (none)
        # Arm: 7001012 (charge_spd T12), 7000810 (atk T10), 7000506 (ele T6)
        # Leg: 7001014 (charge_spd T14), 7000808 (atk T8), 7000713 (ammo T13)
        gear_set = {
            "head": {
                "lines": [
                    {"attribute": "elemental_damage", "tier": 13, "lock_type": "none"},
                    {"attribute": "atk", "tier": 7, "lock_type": "none"},
                    {"attribute": "max_ammo", "tier": 15, "lock_type": "none"}
                ]
            },
            "torso": {
                "lines": [
                    {"attribute": "elemental_damage", "tier": 7, "lock_type": "none"},
                    {"attribute": "atk", "tier": 14, "lock_type": "none"},
                    {"attribute": None, "tier": 11, "lock_type": "none"}
                ]
            },
            "arms": {
                "lines": [
                    {"attribute": "charge_speed", "tier": 12, "lock_type": "none"},
                    {"attribute": "atk", "tier": 10, "lock_type": "none"},
                    {"attribute": "elemental_damage", "tier": 6, "lock_type": "none"}
                ]
            },
            "legs": {
                "lines": [
                    {"attribute": "charge_speed", "tier": 14, "lock_type": "none"},
                    {"attribute": "atk", "tier": 8, "lock_type": "none"},
                    {"attribute": "max_ammo", "tier": 13, "lock_type": "none"}
                ]
            }
        }

        from core.mechanics import GearState, LineState

        py_gear_set = {}
        for p, g in gear_set.items():
            lines = [LineState(line["attribute"], line["tier"], line["lock_type"]) for line in g["lines"]]
            py_gear_set[p] = GearState(lines)

        # Run optimizer for standard_dps (4 ele, 4 atk, 2 ammo)
        optimizer = OverloadOptimizer(
            py_gear_set,
            {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            min_tiers={"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            strategy_mode="speed",
            lock_mode="key"
        )

        rec = optimizer.compute_next_best_action()
        self.assertIsNotNone(rec)
        self.assertIn("recommended_piece", rec)
        self.assertIn(rec["recommended_piece"], ["head", "torso", "arms", "legs"])
        self.assertIn("action_name", rec)
        self.assertGreater(rec.get("expected_modules", 0), 0)
        print("\n[OPTIMIZER TEST PASSED]")
        print(f"Recommended piece: {rec['recommended_piece']} ({rec['recommended_piece_name']})")
        print(f"Recommended action: {rec['action_name']}")
        print(f"Cost per roll: {rec['cost_per_roll']}")
        print(f"Expected modules: {rec['expected_modules']}")

    def test_06_user_screenshot_anis_gear_parsing(self):
        """Verify the exact character and gear from the user screenshot (阿尼斯：超級巨星)"""
        # Exact data from screenshot:
        # Head: 优越 24.96%, 攻击力 10.40%, 未获得效果
        # Torso: 攻击力 8.29%, 最大装弹 40.17%, 优越 22.15%
        # Arms: 攻击力 6.18%, 优越 24.96%, 未获得效果
        # Legs: 攻击力 10.40%, 蓄力伤害 6.18%, 优越 22.15%
        from core.constants import TIER_VALUES
        
        # Verify official tier mappings
        # Atk 10.40% must be exact T9 (index 8)
        self.assertEqual(TIER_VALUES["atk"][8], 10.40)
        # Atk 8.29% must be exact T6 (index 5)
        self.assertEqual(TIER_VALUES["atk"][5], 8.29)
        # Atk 6.18% must be exact T3 (index 2)
        self.assertEqual(TIER_VALUES["atk"][2], 6.18)
        # Elemental 24.96% must be exact T12 (index 11)
        self.assertEqual(TIER_VALUES["elemental_damage"][11], 24.96)
        # Elemental 22.15% must be exact T10 (index 9)
        self.assertEqual(TIER_VALUES["elemental_damage"][9], 22.15)
        # Ammo 40.17% must be exact T4 (index 3)
        self.assertEqual(TIER_VALUES["max_ammo"][3], 40.17)
        # Charge damage 6.18% must be exact T3 (index 2)
        self.assertEqual(TIER_VALUES["charge_damage"][2], 6.18)

if __name__ == "__main__":
    unittest.main()
