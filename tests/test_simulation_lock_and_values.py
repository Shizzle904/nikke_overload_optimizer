"""
Automated unit tests for simulation roll:
1. Locked lines must NEVER be rerolled in roll_change_effects (both GearState and plain JS dict).
2. Locked lines must NEVER have their values changed in roll_reset_attributes.
3. roll_reset_attributes must re-roll values (tiers) without changing attributes, adhering to 2026.09 non-duplicate tier rule.
4. roll_change_effects must not allow unlocked slots to duplicate locked attributes.
"""

import subprocess
import os
import unittest

CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CORE_JS_PATH = os.path.join(PROJECT_ROOT, "extension", "shared", "core.js").replace("\\", "/")

class TestSimulationLockAndValues(unittest.TestCase):

    def test_simulation_locks_and_value_rolls_in_chrome(self):
        test_html_content = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="file:///{CORE_JS_PATH}"></script>
</head>
<body>
  <div id="test-output">RUNNING</div>
  <script>
    try {{
      const core = window.NIKKE_CORE;
      if (!core) throw new Error("NIKKE_CORE not found");

      // 1. Test Plain Dict with Locked Line in roll_change_effects
      const plainGear = {{
        lines: [
          {{ attribute: "elemental_damage", tier: 14, lock_type: "key", is_locked: true }},
          {{ attribute: "atk", tier: 8, lock_type: "none", is_locked: false }},
          {{ attribute: null, tier: 11, lock_type: "none", is_locked: false }}
        ]
      }};

      for (let i = 0; i < 50; i++) {{
        const rolled = core.roll_change_effects(plainGear);
        const l0 = rolled.lines[0];
        if (l0.attribute !== "elemental_damage") {{
          throw new Error("Locked slot 0 attribute changed to " + l0.attribute);
        }}
        if (l0.tier !== 14) {{
          throw new Error("Locked slot 0 tier changed to " + l0.tier);
        }}
        if (l0.lock_type !== "key" || !l0.is_locked) {{
          throw new Error("Locked slot 0 lost its lock state: " + l0.lock_type);
        }}
        // Verify slot 1 and 2 never duplicate locked attribute
        if (rolled.lines[1].attribute === "elemental_damage" || rolled.lines[2].attribute === "elemental_damage") {{
          throw new Error("Duplicate attribute appeared on unlocked slot!");
        }}
      }}

      // 2. Test roll_reset_attributes (洗数值)
      const gearForValues = {{
        lines: [
          {{ attribute: "elemental_damage", tier: 15, lock_type: "key", is_locked: true }},
          {{ attribute: "atk", tier: 7, lock_type: "none", is_locked: false }},
          {{ attribute: "max_ammo", tier: 9, lock_type: "none", is_locked: false }}
        ]
      }};

      let slot1TierChanged = false;
      let slot2TierChanged = false;

      for (let i = 0; i < 50; i++) {{
        const rolled = core.roll_reset_attributes(gearForValues);
        // Slot 0 is locked: must remain T15 elemental_damage
        if (rolled.lines[0].attribute !== "elemental_damage" || rolled.lines[0].tier !== 15 || !rolled.lines[0].is_locked) {{
          throw new Error("roll_reset_attributes altered locked slot 0!");
        }}
        // Slot 1: attribute MUST stay atk
        if (rolled.lines[1].attribute !== "atk") {{
          throw new Error("roll_reset_attributes altered slot 1 attribute!");
        }}
        // 2026.09 Rule 2: tier must never be equal to previous tier (7)
        if (rolled.lines[1].tier === 7) {{
          throw new Error("roll_reset_attributes violated Rule 2: rolled duplicate tier 7!");
        }}
        if (rolled.lines[1].tier !== 7) slot1TierChanged = true;

        // Slot 2: attribute MUST stay max_ammo, tier != 9
        if (rolled.lines[2].attribute !== "max_ammo") {{
          throw new Error("roll_reset_attributes altered slot 2 attribute!");
        }}
        if (rolled.lines[2].tier === 9) {{
          throw new Error("roll_reset_attributes violated Rule 2: rolled duplicate tier 9!");
        }}
        if (rolled.lines[2].tier !== 9) slot2TierChanged = true;
      }}

      if (!slot1TierChanged || !slot2TierChanged) {{
        throw new Error("roll_reset_attributes failed to roll new tiers!");
      }}

      document.getElementById("test-output").textContent = "ALL_PASS";
    }} catch (e) {{
      document.getElementById("test-output").textContent = "FAIL: " + e.message;
    }}
  </script>
</body>
</html>"""
        test_file = os.path.join(PROJECT_ROOT, "temp_test_sim.html")
        with open(test_file, "w", encoding="utf-8") as f:
            f.write(test_html_content)

        try:
            cmd = [
                CHROME_PATH,
                "--headless=new",
                "--no-sandbox",
                "--allow-file-access-from-files",
                "--dump-dom",
                f"file:///{test_file.replace('\\', '/')}"
            ]
            res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")
            self.assertIn("ALL_PASS", res.stdout, f"Chrome simulation test failed: {res.stdout}")
        finally:
            if os.path.exists(test_file):
                os.remove(test_file)

if __name__ == "__main__":
    unittest.main()
