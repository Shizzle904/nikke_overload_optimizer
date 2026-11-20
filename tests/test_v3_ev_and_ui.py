"""
v3 Automated Test Suite:
1. Dynamic Aggregate-Sum Remaining % & Tier Calculation
2. EV Break-Even Smart Hybrid Lock + Potential Score Ranking
3. Zero Double-Charging on Existing Permanent Module Locks
4. Exact 2-Weight-Class Without-Replacement Probability vs Brute Force
5. Multi-Step Stage 1 DP, Sequential Stage 2 Markov Chain, Empty-Target Guard, Compact If-Then
6. Headless Chrome Parity + Expanded-vs-Collapsed CSS Visibility + Lock Decoupling UI Checks
"""

import itertools
import json
import os
import subprocess
import tempfile
import unittest

from core.constants import (
    ATTRIBUTE_WEIGHTS,
    SLOT_CHANCES,
    TIER_VALUES,
    compute_effective_exchange_rate,
    compute_erlang_cdf,
    compute_slot_potential_score,
    min_tier_for_value,
)
from core.mechanics import GearState, LineState, get_conditional_tier_probs
from core.mdp_solver import SingleGearDPSolver, compute_prob_hitting_any_target
from core.optimizer import OverloadOptimizer

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"


def _brute_force_hit_prob(needed_attrs, target_slots, excluded_attrs):
    """Exact ground-truth enumeration over all ordered without-replacement sequences."""
    avail = {a: w for a, w in ATTRIBUTE_WEIGHTS.items() if a not in excluded_attrs}
    attrs = list(avail.keys())
    num_slots = len(target_slots)

    def _draw_seq_miss(rem_draws, used_set, rem_w):
        if rem_draws == 0:
            return 1.0
        p = 0.0
        for a in attrs:
            if a in used_set or a in needed_attrs:
                continue
            w = avail[a]
            p += (w / rem_w) * _draw_seq_miss(rem_draws - 1, used_set | {a}, rem_w - w)
        return p

    total_w = sum(avail.values())
    total_hit = 0.0
    for mask in range(1, 1 << num_slots):
        active = [target_slots[i] for i in range(num_slots) if (mask & (1 << i))]
        cfg_p = 1.0
        for i in range(num_slots):
            ps = SLOT_CHANCES[target_slots[i]]
            cfg_p *= ps if (mask & (1 << i)) else (1.0 - ps)
        p_miss = _draw_seq_miss(len(active), set(), total_w)
        total_hit += cfg_p * (1.0 - p_miss)
    return total_hit


class TestV3Algorithms(unittest.TestCase):

    def test_exact_without_replacement_probability_vs_brute_force(self):
        for target_set in [{"elemental_damage"}, {"elemental_damage", "atk"}, {"max_ammo", "charge_speed", "def"}]:
            for slots in [[0, 1, 2], [0, 1], [1, 2], [2]]:
                for excl in [set(), {"crit_rate"}, {"atk", "max_ammo"}]:
                    got = compute_prob_hitting_any_target(target_set, slots, excl)
                    expected = _brute_force_hit_prob(target_set, slots, excl)
                    self.assertAlmostEqual(got, expected, places=9)

    def test_dynamic_aggregate_sum_remaining_deficit(self):
        # Target 4 * ele @ T11 = 94.24%
        # head T15 (29.16%) + torso T15 (29.16%) + arms T13 (26.36%) = 84.68%
        # legs currently has ele T1 (9.54%) => total 94.22%, remaining deficit 0.02% -> legs needs >=9.56% (T2+)!
        gear_set = {
            "head": GearState([LineState("elemental_damage", 15)]),
            "torso": GearState([LineState("elemental_damage", 15)]),
            "arms": GearState([LineState("elemental_damage", 13)]),
            "legs": GearState([LineState("elemental_damage", 1)]),
        }
        opt = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 4},
            min_tiers={"elemental_damage": 11},
            lock_mode="smart",
        )
        res = opt.compute_next_best_action()
        self.assertEqual(res["status"], "ready")
        self.assertEqual(res["recommended_piece"], "legs")
        self.assertEqual(res["action_type"], "reset_attributes")
        rec_t = res["recommended_targets"][0]
        self.assertEqual(rec_t["attr"], "elemental_damage")
        self.assertEqual(rec_t["min_tier"], 2)
        self.assertAlmostEqual(rec_t["min_value"], 9.56, places=2)
        self.assertTrue(rec_t["is_reduced_by_sum"])

        # Once legs reaches T2 (10.94%), global sum = 95.62% >= 94.24% => completed (no reset_attributes)
        gear_set["legs"] = GearState([LineState("elemental_damage", 2)])
        opt_done = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 4},
            min_tiers={"elemental_damage": 11},
            lock_mode="smart",
        )
        res_done = opt_done.compute_next_best_action()
        self.assertEqual(res_done["status"], "completed")

    def test_ev_hybrid_lock_and_potential_ranking(self):
        # 1. Rare Slot 3 ele T12 needing atk -> long Stage1+Stage2 hold (> 3 rolls) => smart uses 'module'
        solver = SingleGearDPSolver({"elemental_damage": 11, "atk": 11}, lock_mode="smart")
        gear_s3 = GearState([
            LineState("def", 2),
            LineState("hit_rate", 3),
            LineState("elemental_damage", 12),
        ])
        plan_s3 = solver.get_best_action_for_gear(gear_s3)
        self.assertEqual(plan_s3["recommended_action"], "change_effects")
        self.assertEqual(plan_s3["lock_indices"], [2])
        self.assertEqual(plan_s3["lock_types"][2], "module")

        # 2. reset_attributes with satisfied T13 ele + unmet T5 atk (slow T11 chase ~18 rolls) => 'module' on T13
        #    while unmet slot forced through resolve_slot_lock_types ALWAYS receives 'key'
        gear_r = GearState([
            LineState("elemental_damage", 13),
            LineState("atk", 5),
            LineState(None, 11),
        ])
        plan_r = solver.get_best_action_for_gear(gear_r)
        self.assertEqual(plan_r["recommended_action"], "reset_attributes")
        self.assertEqual(plan_r["lock_types"][0], "module")

        forced = solver.resolve_slot_lock_types(gear_r, [0, 1], "reset_attributes", stage1_rolls=0.0, stage2_rolls=10.0)
        self.assertEqual(forced[1]["lock_type"], "key")

        # 3. Short hold in reset_attributes (e.g. only T2 needed => ~1.1 rolls <= 3.0) => 'key' saves stones!
        solver_easy = SingleGearDPSolver({"elemental_damage": 11, "atk": 2}, lock_mode="smart")
        gear_easy = GearState([
            LineState("elemental_damage", 12),
            LineState("atk", 1),
            LineState(None, 11),
        ])
        plan_easy = solver_easy.get_best_action_for_gear(gear_easy)
        self.assertEqual(plan_easy["recommended_action"], "reset_attributes")
        self.assertEqual(plan_easy["lock_types"][0], "key")

        # 4. Inventory scarcity shifts exchange rate properly
        rate_key_scarce = compute_effective_exchange_rate(inventory_modules=80, inventory_keys=0, expected_rolls=5)
        rate_mod_scarce = compute_effective_exchange_rate(inventory_modules=2, inventory_keys=500, expected_rolls=5)
        self.assertLess(rate_key_scarce, 30.0)
        self.assertGreater(rate_mod_scarce, 30.0)

        # 5. Highest potential slot gets lock pos 1 (20 keys / 2 mods vs 30 keys / 3 mods)
        gear_two_locks = GearState([
            LineState(None, 11),
            LineState("atk", 11),
            LineState("elemental_damage", 12),
        ])
        solver_k = SingleGearDPSolver({"elemental_damage": 11, "atk": 11, "max_ammo": 11}, lock_mode="smart")
        resolved_2 = solver_k.resolve_slot_lock_types(gear_two_locks, [1, 2], "change_effects", stage1_rolls=8.0, stage2_rolls=4.0)
        self.assertEqual(resolved_2[2]["lock_pos"], 1)
        self.assertEqual(resolved_2[1]["lock_pos"], 2)

    def test_existing_module_lock_zero_double_charge(self):
        solver = SingleGearDPSolver({"elemental_damage": 11, "atk": 11}, lock_mode="key")
        gear_unlocked_perm = GearState([LineState(None, 11), LineState(None, 11), LineState("elemental_damage", 12, "none")])
        gear_already_perm = GearState([LineState(None, 11), LineState(None, 11), LineState("elemental_damage", 12, "module")])

        c_none = solver.evaluate_lock_candidate_cost(gear_unlocked_perm, {2}, "change_effects")
        c_perm = solver.evaluate_lock_candidate_cost(gear_already_perm, {2}, "change_effects")
        self.assertEqual(c_perm["perm_module_lock_cost"], 0)
        self.assertEqual(c_perm["key_cost_per_roll"], 0)
        self.assertEqual(c_none["key_cost_per_roll"], 20)
        self.assertEqual(c_perm["lock_details"][2]["existing_perm"], True)

    def test_stage1_dp_stage2_markov_and_empty_targets(self):
        # Stage 1 DP: needing 2 attrs strictly costs more than needing 1 attr
        s2 = SingleGearDPSolver({"elemental_damage": 11, "atk": 11}, lock_mode="smart")
        s1 = SingleGearDPSolver({"elemental_damage": 11}, lock_mode="smart")
        c2 = s2.get_best_action_for_gear(GearState())["stage1_modules"]
        c1 = s1.get_best_action_for_gear(GearState())["stage1_modules"]
        self.assertGreater(c2, c1)

        # Stage 2 Markov: 1 unmet target line on 1-target piece with 0 fixed locks costs 1 mod/roll
        g_1target = GearState([LineState("elemental_damage", 5), LineState(None, 11), LineState(None, 11)])
        m2 = s1._compute_stage2_markov(g_1target, set())
        self.assertAlmostEqual(m2["expected_modules_rolls"], m2["expected_rolls"] * 1.0, places=4)

        # Erlang CDF monotonicity
        p_low = compute_erlang_cdf(10, 40, 2)
        p_mid = compute_erlang_cdf(40, 40, 2)
        p_high = compute_erlang_cdf(120, 40, 2)
        self.assertLess(p_low, p_mid)
        self.assertLess(p_mid, p_high)

        # Empty targets -> no_targets status cleanly
        opt_empty = OverloadOptimizer({p: GearState() for p in ["head", "torso", "arms", "legs"]}, {})
        res_empty = opt_empty.compute_next_best_action()
        self.assertEqual(res_empty["status"], "no_targets")

        # Decision tree strictly <= 3 compact rows
        opt_std = OverloadOptimizer(
            {p: GearState() for p in ["head", "torso", "arms", "legs"]},
            {"elemental_damage": 4, "atk": 4},
        )
        res_std = opt_std.compute_next_best_action()
        self.assertLessEqual(len(res_std["decision_tree"]), 3)
        self.assertGreaterEqual(len(res_std["decision_tree"]), 1)
        self.assertIn("tag", res_std["decision_tree"][0])
        self.assertNotIn("承载目标", res_std["rationale"])

    def test_headless_chrome_v3_ui_and_js_parity(self):
        if not os.path.exists(CHROME_PATH):
            self.skipTest("Chrome executable not found")

        html_path = os.path.join(PROJECT_ROOT, "extension", "sidepanel.html")
        url = "file:///" + html_path.replace("\\", "/")

        with tempfile.TemporaryDirectory() as tmpdir:
            runner = os.path.join(tmpdir, "verify_v3.html")
            # Build an iframe-free harness importing core.js & sidepanel assertions directly on sidepanel.html
            # Better yet: write a wrapper HTML or inject via sidepanel hash? No — Chrome --dump-dom on file:/// URLs
            # runs sidepanel.js directly! Wait: let's inject a small test probe via a temp HTML copy next to extension/ or query inside?
            # Actually loading a temp probe inside extension/_tmp_probe_v3.html ensures relative script paths resolve cleanly, and we delete it right after!
            pass

        probe_path = os.path.join(PROJECT_ROOT, "extension", "_tmp_v3_test_harness.html")
        try:
            with open(html_path, "r", encoding="utf-8") as f:
                src_html = f.read()

            probe_script = """
            <script>
              window.addEventListener('load', () => {
                setTimeout(() => {
                  const out = {};
                  try {
                    out.exportsOk = Boolean(
                      window.NIKKE_CORE &&
                      Array.isArray(window.NIKKE_CORE.SECONDARY_CANDIDATE_ATTRIBUTES) &&
                      Array.isArray(window.NIKKE_CORE.DEFAULT_SECONDARY_ATTRIBUTES) &&
                      typeof window.NIKKE_CORE.compute_slot_potential_score === 'function' &&
                      typeof window.NIKKE_CORE.compute_erlang_cdf === 'function'
                    );

                    // Parity check: 4x ele target, 3 pieces = 84.68%, legs = T1 (9.54%) => T2 (9.56%)
                    const gSet = {
                      head: { lines: [{ attribute: 'elemental_damage', tier: 15, lock_type: 'none' }, { attribute: null, tier: 11, lock_type: 'none' }, { attribute: null, tier: 11, lock_type: 'none' }] },
                      torso: { lines: [{ attribute: 'elemental_damage', tier: 15, lock_type: 'none' }, { attribute: null, tier: 11, lock_type: 'none' }, { attribute: null, tier: 11, lock_type: 'none' }] },
                      arms: { lines: [{ attribute: 'elemental_damage', tier: 13, lock_type: 'none' }, { attribute: null, tier: 11, lock_type: 'none' }, { attribute: null, tier: 11, lock_type: 'none' }] },
                      legs: { lines: [{ attribute: 'elemental_damage', tier: 1, lock_type: 'none' }, { attribute: null, tier: 11, lock_type: 'none' }, { attribute: null, tier: 11, lock_type: 'none' }] }
                    };
                    const optJs = new window.NIKKE_CORE.OverloadOptimizer(gSet, {
                      target_counts: { elemental_damage: 4 },
                      min_tiers: { elemental_damage: 11 },
                      lock_mode: 'smart'
                    });
                    const resJs = optJs.compute_next_best_action();
                    out.jsRecPiece = resJs.recommended_piece;
                    out.jsActionType = resJs.action_type;
                    out.jsMinTier = resJs.recommended_targets[0].min_tier;
                    out.jsMinValue = resJs.recommended_targets[0].min_value;
                    out.jsTreeLen = resJs.decision_tree.length;

                    // Overflow check
                    out.scrollWidth = document.documentElement.scrollWidth;
                    out.innerWidth = window.innerWidth;

                    // Expanded UI check
                    const potEl = document.querySelector('.piece-potential-badge');
                    const chanceEl = document.querySelector('.slot-chance-tag');
                    const tabDot = document.querySelector('#gear-tabs .tab-rec-dot');
                    const targetsBar = document.querySelector('.decision-targets-bar');
                    out.expandedPotDisplay = potEl ? getComputedStyle(potEl).display : 'missing';
                    out.expandedChanceDisplay = chanceEl ? getComputedStyle(chanceEl).display : 'missing';
                    out.hasTabDot = Boolean(tabDot);
                    out.hasDecisionTargetsBar = Boolean(targetsBar);

                    // Toggle collapsed states and check CSS enforcement (Q3 strict boundary)
                    const gearSec = document.querySelector('.gear-section');
                    const decSec = document.querySelector('.decision-section');
                    gearSec.classList.add('collapsed');
                    decSec.classList.add('collapsed');
                    out.collapsedPotDisplay = potEl ? getComputedStyle(potEl).display : 'missing';
                    out.collapsedChanceDisplay = chanceEl ? getComputedStyle(chanceEl).display : 'missing';
                    out.collapsedDecisionTargetsDisplay = targetsBar ? getComputedStyle(targetsBar).display : 'missing';
                  } catch (e) {
                    out.error = String(e);
                  }
                  const el = document.createElement('div');
                  el.id = 'v3-probe-json';
                  el.textContent = JSON.stringify(out);
                  document.body.appendChild(el);
                }, 250);
              });
            </script>
            """
            injected = src_html.replace("</body>", probe_script + "\n</body>")
            with open(probe_path, "w", encoding="utf-8") as f:
                f.write(injected)

            file_url = "file:///" + probe_path.replace("\\", "/")
            res = subprocess.run(
                [CHROME_PATH, "--headless=new", "--disable-gpu", "--window-size=430,900", "--virtual-time-budget=2000", "--dump-dom", file_url],
                capture_output=True,
                text=True,
                encoding="utf-8",
                timeout=20,
            )
            self.assertEqual(res.returncode, 0)
            import re
            m = re.search(r'<div id="v3-probe-json">(.*?)</div>', res.stdout)
            self.assertIsNotNone(m, "v3 probe output not found in DOM")
            payload = json.loads(m.group(1))
            self.assertNotIn("error", payload)
            self.assertTrue(payload["exportsOk"])
            self.assertLessEqual(payload["scrollWidth"], payload["innerWidth"])
            self.assertEqual(payload["jsRecPiece"], "legs")
            self.assertEqual(payload["jsActionType"], "reset_attributes")
            self.assertEqual(payload["jsMinTier"], 2)
            self.assertAlmostEqual(payload["jsMinValue"], 9.56, places=2)
            self.assertLessEqual(payload["jsTreeLen"], 3)
            self.assertTrue(payload["hasTabDot"])
            self.assertTrue(payload["hasDecisionTargetsBar"])
            self.assertNotEqual(payload["expandedPotDisplay"], "none")
            self.assertNotEqual(payload["expandedChanceDisplay"], "none")
            self.assertEqual(payload["collapsedPotDisplay"], "none")
            self.assertEqual(payload["collapsedChanceDisplay"], "none")
            self.assertNotEqual(payload["collapsedDecisionTargetsDisplay"], "none")
        finally:
            if os.path.exists(probe_path):
                os.remove(probe_path)

    def test_neon_secondary_slot_present_below_tier_status(self):
        """
        Regression test for user-reported Neon screenshot bug:
        11 primary targets (1 secondary slot capacity), Arms Slot 2 has crit_rate T6 while secondary
        pool is [crit_damage, crit_rate] @ T8+. Must report present_secondary_count=1, slots_remaining=0,
        upgrade_needed=1, and UI must show '已有 1/1 槽 (待升至 T8+)' instead of '剩余 1 槽空间待补足'.
        """
        neon_gear = {
            "head": GearState([LineState("charge_speed", 9), LineState("atk", 9), LineState("elemental_damage", 10)]),
            "torso": GearState([LineState("charge_speed", 14), LineState("elemental_damage", 9), LineState("max_ammo", 10)]),
            "arms": GearState([LineState("charge_speed", 15), LineState("crit_rate", 6), LineState("elemental_damage", 10)]),
            "legs": GearState([LineState("charge_speed", 11), LineState("elemental_damage", 11), LineState("atk", 1)]),
        }
        opt = OverloadOptimizer(
            gear_set=neon_gear,
            target_counts={"elemental_damage": 4, "atk": 2, "charge_speed": 4, "max_ammo": 1},
            min_tiers={"elemental_damage": 11, "atk": 11, "charge_speed": 12, "max_ammo": 11},
            secondary_attrs=["crit_damage", "crit_rate"],
            secondary_min_tier=8,
            lock_mode="smart",
        )
        g = opt.get_global_stats()
        self.assertEqual(g["secondary_capacity"], 1)
        self.assertEqual(g["present_secondary_count"], 1)
        self.assertEqual(g["total_secondary_count"], 0)
        self.assertEqual(g["secondary_slots_remaining"], 0)
        self.assertEqual(g["secondary_upgrade_needed"], 1)
        self.assertFalse(g["secondary_satisfied"])

        if not os.path.exists(CHROME_PATH):
            self.skipTest("Chrome executable not found")

        html_path = os.path.join(PROJECT_ROOT, "extension", "sidepanel.html")
        probe_path = os.path.join(PROJECT_ROOT, "extension", "_tmp_neon_sec_test.html")
        try:
            with open(html_path, "r", encoding="utf-8") as f:
                src_html = f.read()

            probe_js = """
            <script>
              window.addEventListener('load', () => {
                setTimeout(() => {
                  const s = window.sidepanelState;
                  s.gearSet = {
                    head: { lines: [{ attribute: 'charge_speed', tier: 9, value: 4.33, lock_type: 'none' }, { attribute: 'atk', tier: 9, value: 10.4, lock_type: 'none' }, { attribute: 'elemental_damage', tier: 10, value: 22.15, lock_type: 'none' }] },
                    torso: { lines: [{ attribute: 'charge_speed', tier: 14, value: 5.8, lock_type: 'none' }, { attribute: 'elemental_damage', tier: 9, value: 20.75, lock_type: 'none' }, { attribute: 'max_ammo', tier: 10, value: 64.82, lock_type: 'none' }] },
                    arms: { lines: [{ attribute: 'charge_speed', tier: 15, value: 6.09, lock_type: 'none' }, { attribute: 'crit_rate', tier: 6, value: 4.0, lock_type: 'none' }, { attribute: 'elemental_damage', tier: 10, value: 22.15, lock_type: 'none' }] },
                    legs: { lines: [{ attribute: 'charge_speed', tier: 11, value: 4.92, lock_type: 'none' }, { attribute: 'elemental_damage', tier: 11, value: 23.56, lock_type: 'none' }, { attribute: 'atk', tier: 1, value: 4.77, lock_type: 'none' }] }
                  };
                  s.targetCounts = { elemental_damage: 4, atk: 2, charge_speed: 4, max_ammo: 1 };
                  s.minTiers = { elemental_damage: 11, atk: 11, charge_speed: 12, max_ammo: 11 };
                  s.secondaryAttrs = ['crit_damage', 'crit_rate'];
                  const sel = document.getElementById('secondary-min-tier-select');
                  sel.value = '8';
                  sel.dispatchEvent(new Event('change', { bubbles: true }));

                  const out = {};
                  out.t8Quota = document.getElementById('secondary-quota-badge').innerText;
                  out.t8Badges = document.getElementById('target-badges-container').innerText;
                  out.t8Present = s.optimizationResult.global_stats.present_secondary_count;
                  out.t8Rem = s.optimizationResult.global_stats.secondary_slots_remaining;

                  sel.value = '6';
                  sel.dispatchEvent(new Event('change', { bubbles: true }));
                  out.t6Quota = document.getElementById('secondary-quota-badge').innerText;
                  out.t6Sat = s.optimizationResult.global_stats.secondary_satisfied;

                  const d = document.createElement('div');
                  d.id = 'neon-probe-json';
                  d.textContent = JSON.stringify(out);
                  document.body.appendChild(d);
                }, 200);
              });
            </script>
            """
            with open(probe_path, "w", encoding="utf-8") as f:
                f.write(src_html.replace("</body>", probe_js + "\n</body>"))

            file_url = "file:///" + probe_path.replace("\\", "/")
            res = subprocess.run(
                [CHROME_PATH, "--headless=new", "--disable-gpu", "--window-size=600,900", "--virtual-time-budget=2000", "--dump-dom", file_url],
                capture_output=True,
                text=True,
                encoding="utf-8",
                timeout=20,
            )
            self.assertEqual(res.returncode, 0)
            import re
            m = re.search(r'<div id="neon-probe-json">(.*?)</div>', res.stdout)
            self.assertIsNotNone(m, "neon probe output missing")
            p = json.loads(m.group(1))
            self.assertEqual(p["t8Present"], 1)
            self.assertEqual(p["t8Rem"], 0)
            self.assertIn("已有 1/1 槽", p["t8Quota"])
            self.assertIn("T8+", p["t8Quota"])
            self.assertNotIn("剩余 1 槽空间待补足", p["t8Quota"])
            self.assertIn("已有1条", p["t8Badges"])
            self.assertIn("已补满 1/1 槽", p["t6Quota"])
            self.assertTrue(p["t6Sat"])
        finally:
            if os.path.exists(probe_path):
                os.remove(probe_path)


if __name__ == "__main__":
    unittest.main()
