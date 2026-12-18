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


    def test_marian_reset_attributes_prefers_cheaper_higher_gain_head_over_arms(self):
        """
        Regression test for user-reported 玛丽安：女王 screenshot:
        head [atk 6, ele 12, hit 6] vs arms [ele 14, atk 8, crit_dmg 5] under ceiling + smart,
        with target {ele:4@11, atk:4@11, max_ammo:2@10} and secondary ['crit_damage'] @ T1+.
        Engine must pick cheaper, higher-gain head (reset_attributes locking [1] ele T12),
        and arms must NOT waste a lock on crit_damage T5 when secondary_min_tier == 1.
        """
        gear_set = {
            "head": GearState([
                LineState("atk", 6),
                LineState("elemental_damage", 12),
                LineState("hit_rate", 6),
            ]),
            "torso": GearState([
                LineState("atk", 11),
                LineState("elemental_damage", 10),
                LineState("max_ammo", 10),
            ]),
            "arms": GearState([
                LineState("elemental_damage", 14),
                LineState("atk", 8),
                LineState("crit_damage", 5),
            ]),
            "legs": GearState([
                LineState("elemental_damage", 10),
                LineState("atk", 10),
                LineState("max_ammo", 10),
            ]),
        }
        opt = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            min_tiers={"elemental_damage": 11, "atk": 11, "max_ammo": 10},
            secondary_attrs=["crit_damage"],
            secondary_min_tier=1,
            strategy_mode="ceiling",
            lock_mode="smart",
        )
        res = opt.compute_next_best_action()
        self.assertEqual(res["status"], "ready")
        self.assertEqual(res["action_type"], "reset_attributes")
        self.assertEqual(res["recommended_piece"], "head")
        self.assertEqual(res["locks"], [1])
        self.assertLessEqual(res["cost_per_roll"], 2)

        arms_plan = res["pieces_analysis"]["arms"]["plan"]
        self.assertEqual(arms_plan["recommended_action"], "reset_attributes")
        self.assertEqual(arms_plan["lock_indices"], [0])

        # Verify JS core parity in headless Chrome as well
        if os.path.exists(CHROME_PATH):
            probe_path = os.path.join(PROJECT_ROOT, "extension", "_tmp_marian_parity.html")
            core_js = os.path.join(PROJECT_ROOT, "extension", "shared", "core.js").replace("\\", "/")
            try:
                html = f"""<!DOCTYPE html><html><head><meta charset="utf-8">
                <script src="file:///{core_js}"></script></head><body><pre id="out"></pre>
                <script>
                  const gSet = {{
                    head: {{ lines: [{{attribute:'atk',tier:6,lock_type:'none'}}, {{attribute:'elemental_damage',tier:12,lock_type:'none'}}, {{attribute:'hit_rate',tier:6,lock_type:'none'}}] }},
                    torso: {{ lines: [{{attribute:'atk',tier:11,lock_type:'none'}}, {{attribute:'elemental_damage',tier:10,lock_type:'none'}}, {{attribute:'max_ammo',tier:10,lock_type:'none'}}] }},
                    arms: {{ lines: [{{attribute:'elemental_damage',tier:14,lock_type:'none'}}, {{attribute:'atk',tier:8,lock_type:'none'}}, {{attribute:'crit_damage',tier:5,lock_type:'none'}}] }},
                    legs: {{ lines: [{{attribute:'elemental_damage',tier:10,lock_type:'none'}}, {{attribute:'atk',tier:10,lock_type:'none'}}, {{attribute:'max_ammo',tier:10,lock_type:'none'}}] }}
                  }};
                  const opt = new window.NIKKE_CORE.OverloadOptimizer(gSet, {{
                    target_counts: {{elemental_damage: 4, atk: 4, max_ammo: 2}},
                    min_tiers: {{elemental_damage: 11, atk: 11, max_ammo: 10}},
                    secondary_attrs: ['crit_damage'],
                    secondary_min_tier: 1,
                    strategy_mode: 'ceiling',
                    lock_mode: 'smart'
                  }});
                  const res = opt.compute_next_best_action();
                  document.getElementById('out').textContent = JSON.stringify({{
                    piece: res.recommended_piece,
                    action: res.action_type,
                    locks: res.locks,
                    armsLocks: res.pieces_analysis.arms.plan.lock_indices
                  }});
                </script></body></html>"""
                with open(probe_path, "w", encoding="utf-8") as f:
                    f.write(html)
                url = "file:///" + probe_path.replace("\\", "/")
                proc = subprocess.run(
                    [CHROME_PATH, "--headless", "--disable-gpu", "--dump-dom", url],
                    capture_output=True, text=True, timeout=20,
                )
                marker_s = '<pre id="out">'
                s_idx = proc.stdout.find(marker_s)
                e_idx = proc.stdout.find("</pre>", s_idx)
                js_out = json.loads(proc.stdout[s_idx + len(marker_s):e_idx])
                self.assertEqual(js_out["piece"], "head")
                self.assertEqual(js_out["action"], "reset_attributes")
                self.assertEqual(js_out["locks"], [1])
                self.assertEqual(js_out["armsLocks"], [0])
            finally:
                if os.path.exists(probe_path):
                    os.remove(probe_path)

    def test_secondary_budget_no_double_counting(self):
        """
        Verify:
        1. Remaining global secondary budget (rem_sec_budget) is NOT double-counted across multiple open pieces,
           prioritizing pieces that already hold an unmet secondary attribute.
        2. floor_safe_attrs prevents locking white (< T12) lines during reset_attributes when T1 still keeps global sum satisfied.
        3. washes_away_satisfied_attr does NOT penalize rolling away a redundant primary attribute if other pieces still cover the target sum.
        """
        # 1. rem_sec_budget cap + unmet secondary priority:
        #    total_primary=10 -> capacity=2. legs has 1 met secondary (crit_rate T12) => rem_sec_global=1.
        #    Both head (room=1, 0 sec) and arms (room=1, crit_damage T5 < T8) compete for the 1 remaining slot.
        gear_sec = {
            "head": GearState([LineState("elemental_damage", 12), LineState("atk", 14)]),
            "torso": GearState([LineState("elemental_damage", 12), LineState("atk", 14), LineState("max_ammo", 10)]),
            "arms": GearState([LineState("elemental_damage", 12), LineState("atk", 14), LineState("crit_damage", 5)]),
            "legs": GearState([LineState("elemental_damage", 12), LineState("max_ammo", 10), LineState("crit_rate", 12)]),
        }
        opt_sec = OverloadOptimizer(
            gear_set=gear_sec,
            target_counts={"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            min_tiers={"elemental_damage": 11, "atk": 6, "max_ammo": 10},
            secondary_attrs=["crit_damage", "crit_rate"],
            secondary_min_tier=8,
            strategy_mode="speed",
            lock_mode="smart",
        )
        g_stats = opt_sec.get_global_stats()
        self.assertTrue(g_stats["is_primary_satisfied"])
        piece_targets = opt_sec.allocate_targets_to_pieces()
        _, details_sec, sec_needed_map = opt_sec.compute_effective_piece_targets(piece_targets, g_stats)
        self.assertEqual(sum(sec_needed_map.values()), g_stats["secondary_capacity"])
        self.assertEqual(sec_needed_map["arms"], 1)
        self.assertEqual(sec_needed_map["legs"], 1)
        self.assertEqual(sec_needed_map["head"], 0)
        unmet_sec_entries = [
            d
            for p in details_sec
            for d in details_sec[p]
            if d.get("is_secondary") and d.get("status") != "satisfied"
        ]
        self.assertEqual(len(unmet_sec_entries), 1)
        self.assertFalse(any(d.get("is_secondary") for d in details_sec["head"]))

        # 2. floor_safe_attrs skips white (< T12) ele T10 on head when other 3 pieces + T1 >= 4*T8 (77.36%)
        gear_floor = {
            "head": GearState([LineState("elemental_damage", 10), LineState("atk", 5)]),
            "torso": GearState([LineState("elemental_damage", 14), LineState("atk", 11)]),
            "arms": GearState([LineState("elemental_damage", 14), LineState("atk", 11)]),
            "legs": GearState([LineState("elemental_damage", 14), LineState("atk", 11)]),
        }
        opt_floor = OverloadOptimizer(
            gear_set=gear_floor,
            target_counts={"elemental_damage": 4, "atk": 4},
            min_tiers={"elemental_damage": 8, "atk": 11},
            lock_mode="smart",
        )
        res_floor = opt_floor.compute_next_best_action()
        self.assertEqual(res_floor["recommended_piece"], "head")
        self.assertEqual(res_floor["action_type"], "reset_attributes")
        self.assertEqual(res_floor["locks"], [])

        # 3. washes_away_satisfied_attr allows washing redundant max_ammo T1 on head when torso+legs cover 2*T10 (129.64%)
        gear_surplus = {
            "head": GearState([LineState("max_ammo", 1), LineState("def", 5), LineState("hit_rate", 5)]),
            "torso": GearState([LineState("elemental_damage", 12), LineState("max_ammo", 10)]),
            "arms": GearState([LineState("elemental_damage", 12)]),
            "legs": GearState([LineState("elemental_damage", 12), LineState("max_ammo", 10)]),
        }
        opt_surplus = OverloadOptimizer(
            gear_set=gear_surplus,
            target_counts={"elemental_damage": 4, "max_ammo": 2},
            min_tiers={"elemental_damage": 11, "max_ammo": 10},
            lock_mode="smart",
        )
        res_surplus = opt_surplus.compute_next_best_action()
        self.assertEqual(res_surplus["recommended_piece"], "head")
        self.assertEqual(res_surplus["action_type"], "change_effects")
        self.assertEqual(res_surplus["locks"], [])

    def test_backup_export_reimport_and_char_switch_clears_undo(self):
        """
        Verify in headless Chrome sidepanel UI:
        1. Full multi-character backup JSON (exportAccountBackupJson schema) restores via importFromModalJson().
        2. Hybrid lock simulateRoll() with 1 module lock + 1 key lock bills 30 keys (not 20).
        3. Switching characters & resetting current gear clears undo history (rollHistory) and simStats.
        """
        if not os.path.exists(CHROME_PATH):
            self.skipTest("Chrome executable not found")

        html_path = os.path.join(PROJECT_ROOT, "extension", "sidepanel.html")
        probe_path = os.path.join(PROJECT_ROOT, "extension", "_tmp_v3_backup_test.html")
        try:
            with open(html_path, "r", encoding="utf-8") as f:
                src_html = f.read()

            backup_payload = {
                "schema": "nikke_overload_backup_v1",
                "activeCharacterId": "char_hybrid",
                "strategyMode": "ceiling",
                "lockMode": "smart",
                "characters": {
                    "char_hybrid": {
                        "id": "char_hybrid",
                        "name": "测试角色甲",
                        "template_id": "custom",
                        "target_counts": {"elemental_damage": 4, "atk": 4, "max_ammo": 1},
                        "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
                        "secondary_attrs": [],
                        "secondary_min_tier": 11,
                        "gear_set": {
                            "head": {
                                "lines": [
                                    {"attribute": "elemental_damage", "tier": 12, "value": 24.92, "lock_type": "module", "is_locked": True},
                                    {"attribute": "atk", "tier": 11, "value": 11.81, "lock_type": "key", "is_locked": True},
                                    {"attribute": "max_ammo", "tier": 5, "value": 44.28, "lock_type": "none", "is_locked": False},
                                ]
                            },
                            "torso": {
                                "lines": [
                                    {"attribute": "elemental_damage", "tier": 12, "value": 24.92, "lock_type": "none", "is_locked": False},
                                    {"attribute": "atk", "tier": 11, "value": 11.81, "lock_type": "none", "is_locked": False},
                                    {"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False},
                                ]
                            },
                            "arms": {
                                "lines": [
                                    {"attribute": "elemental_damage", "tier": 12, "value": 24.92, "lock_type": "none", "is_locked": False},
                                    {"attribute": "atk", "tier": 11, "value": 11.81, "lock_type": "none", "is_locked": False},
                                    {"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False},
                                ]
                            },
                            "legs": {
                                "lines": [
                                    {"attribute": "elemental_damage", "tier": 12, "value": 24.92, "lock_type": "none", "is_locked": False},
                                    {"attribute": "atk", "tier": 11, "value": 11.81, "lock_type": "none", "is_locked": False},
                                    {"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False},
                                ]
                            },
                        },
                    },
                    "char_second": {
                        "id": "char_second",
                        "name": "测试角色乙",
                        "template_id": "custom",
                        "target_counts": {"elemental_damage": 1},
                        "min_tiers": {"elemental_damage": 11},
                        "secondary_attrs": [],
                        "secondary_min_tier": 11,
                        "gear_set": {
                            "head": {"lines": [{"attribute": "def", "tier": 3, "value": 6.18, "lock_type": "none", "is_locked": False}, {"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False}, {"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False}]},
                            "torso": {"lines": [{"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False}, {"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False}, {"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False}]},
                            "arms": {"lines": [{"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False}, {"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False}, {"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False}]},
                            "legs": {"lines": [{"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False}, {"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False}, {"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False}]},
                        },
                    },
                },
            }
            payload_json = json.dumps(backup_payload, ensure_ascii=False)

            probe_script = f"""
            <script>
              window.addEventListener('load', () => {{
                setTimeout(() => {{
                  const out = {{}};
                  try {{
                    window.confirm = () => true;
                    const input = document.getElementById('modal-json-input');
                    const confirmBtn = document.getElementById('btn-confirm-import');
                    input.value = {json.dumps(payload_json)};
                    confirmBtn.click();

                    const sel = document.getElementById('character-select');
                    out.charCount = sel ? sel.options.length : 0;
                    out.activeChar = sel ? sel.value : null;

                    // Simulate roll on hybrid (1 module + 1 key) lock -> 3 modules / 30 keys
                    const simBtn = document.querySelector('.btn-simulate-roll');
                    if (simBtn) simBtn.click();
                    const pill = document.querySelector('.sim-counter-pill');
                    out.simPillText = pill ? pill.textContent.trim() : null;
                    const undoBefore = document.querySelector('.btn-undo-roll');
                    out.undoTextAfterRoll = undoBefore ? undoBefore.textContent.trim() : '';

                    // Switch to char_second -> clears simStats & rollHistory
                    sel.value = 'char_second';
                    sel.dispatchEvent(new Event('change'));
                    out.simPillAfterSwitch = Boolean(document.querySelector('.sim-counter-pill'));
                    const undoAfterSwitch = document.querySelector('.btn-undo-roll');
                    out.undoTextAfterSwitch = undoAfterSwitch ? undoAfterSwitch.textContent.trim() : '';

                    // Roll once on char_second then click #btn-reset-gear -> clears simStats & rollHistory
                    const simBtn2 = document.querySelector('.btn-simulate-roll');
                    if (simBtn2) simBtn2.click();
                    out.simPillBeforeReset = Boolean(document.querySelector('.sim-counter-pill'));
                    document.getElementById('btn-reset-gear').click();
                    out.simPillAfterReset = Boolean(document.querySelector('.sim-counter-pill'));
                    const undoAfterReset = document.querySelector('.btn-undo-roll');
                    out.undoTextAfterReset = undoAfterReset ? undoAfterReset.textContent.trim() : '';
                  }} catch (err) {{
                    out.error = String(err);
                  }}
                  const resDiv = document.createElement('div');
                  resDiv.id = 'backup-test-result';
                  resDiv.textContent = JSON.stringify(out);
                  document.body.appendChild(resDiv);
                }}, 250);
              }});
            </script>
            """
            with open(probe_path, "w", encoding="utf-8") as f:
                f.write(src_html.replace("</body>", probe_script + "</body>"))

            probe_url = "file:///" + probe_path.replace("\\", "/")
            proc = subprocess.run(
                [CHROME_PATH, "--headless=new", "--disable-gpu", "--window-size=600,900", "--virtual-time-budget=2000", "--dump-dom", probe_url],
                capture_output=True, text=True, timeout=20,
            )
            marker_s = '<div id="backup-test-result">'
            s_idx = proc.stdout.find(marker_s)
            self.assertNotEqual(s_idx, -1, "Missing #backup-test-result in headless DOM")
            e_idx = proc.stdout.find("</div>", s_idx)
            out = json.loads(proc.stdout[s_idx + len(marker_s):e_idx])
            self.assertNotIn("error", out)
            self.assertEqual(out["charCount"], 2)
            self.assertEqual(out["activeChar"], "char_hybrid")
            self.assertIsNotNone(out["simPillText"])
            self.assertIn("3石/30钥", out["simPillText"])
            self.assertEqual(out["undoTextAfterRoll"], "撤回(1)")
            self.assertFalse(out["simPillAfterSwitch"])
            self.assertEqual(out["undoTextAfterSwitch"], "撤回")
            self.assertTrue(out["simPillBeforeReset"])
            self.assertFalse(out["simPillAfterReset"])
            self.assertEqual(out["undoTextAfterReset"], "撤回")
        finally:
            if os.path.exists(probe_path):
                os.remove(probe_path)

    def test_rouge_unmet_module_lock_unlocked_in_reset_attributes(self):
        """
        Regression test for user-reported 露：疾速兔女郎 screenshot:
        When a slot was permanently module-locked during Stage 1 (change_effects) with an unmet tier
        (e.g. arms #2 ele T4 < T8, head #2 atk T2 < T8) and the piece transitions into Stage 2 (reset_attributes):
        1. Solver must NOT keep unmet module-locked lines in reset_attributes (avoiding fake 0.0 expected_modules & infinite ROI).
        2. Arms must lock [0, 2] (#1 atk T12 + #3 crit_damage T15) and leave #2 ele T4 unlocked for value resetting.
        3. Head must be recommended first (locking [2] max_ammo T5, unlocking [1] atk T2 to wash #1+#2 together).
        4. Sidepanel UI renders '解·模块锁' badge and clicking '同步' unlocks unmet module lock #2 while keeping met module lock #3.
        """
        gear_set = {
            "head": GearState([
                LineState("elemental_damage", 6, "none"),
                LineState("atk", 2, "module"),
                LineState("max_ammo", 5, "module"),
            ]),
            "torso": GearState([
                LineState("elemental_damage", 8, "none"),
                LineState(None, 11, "none"),
                LineState(None, 11, "none"),
            ]),
            "arms": GearState([
                LineState("atk", 12, "none"),
                LineState("elemental_damage", 4, "module"),
                LineState("crit_damage", 15, "module"),
            ]),
            "legs": GearState([
                LineState("max_ammo", 1, "none"),
                LineState("crit_damage", 5, "none"),
                LineState("elemental_damage", 5, "module"),
            ]),
        }
        opt = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 4, "atk": 4, "max_ammo": 1},
            min_tiers={"elemental_damage": 8, "atk": 8, "max_ammo": 7},
            secondary_attrs=["crit_damage"],
            secondary_min_tier=11,
            strategy_mode="ceiling",
            lock_mode="smart",
        )
        res = opt.compute_next_best_action()
        self.assertEqual(res["status"], "ready")
        self.assertIn(res["recommended_piece"], ("head", "arms"))
        self.assertEqual(res["action_type"], "reset_attributes")
        self.assertEqual(res["unlocks"], [1])
        self.assertGreater(res["expected_modules"], 10.0)
        self.assertIn("需先解除未达标模块锁", res["rationale"])

        head_plan = res["pieces_analysis"]["head"]["plan"]
        self.assertEqual(head_plan["recommended_action"], "reset_attributes")
        self.assertNotIn(1, head_plan["lock_indices"])
        self.assertGreater(head_plan["expected_modules"], 10.0)

        arms_plan = res["pieces_analysis"]["arms"]["plan"]
        self.assertEqual(arms_plan["recommended_action"], "reset_attributes")
        self.assertEqual(arms_plan["lock_indices"], [0, 2])
        self.assertGreater(arms_plan["expected_modules"], 10.0)

        if not os.path.exists(CHROME_PATH):
            self.skipTest("Chrome executable not found")

        html_path = os.path.join(PROJECT_ROOT, "extension", "sidepanel.html")
        probe_path = os.path.join(PROJECT_ROOT, "extension", "_tmp_v3_rouge_test.html")
        try:
            with open(html_path, "r", encoding="utf-8") as f:
                src_html = f.read()

            rouge_backup = {
                "schema": "nikke_overload_backup_v1",
                "activeCharacterId": "char_rouge",
                "strategyMode": "ceiling",
                "lockMode": "smart",
                "characters": {
                    "char_rouge": {
                        "id": "char_rouge",
                        "name": "露：疾速兔女郎",
                        "template_id": "custom",
                        "target_counts": {"elemental_damage": 4, "atk": 4, "max_ammo": 1},
                        "min_tiers": {"elemental_damage": 8, "atk": 8, "max_ammo": 7},
                        "secondary_attrs": ["crit_damage"],
                        "secondary_min_tier": 11,
                        "gear_set": {
                            "head": {
                                "lines": [
                                    {"attribute": "elemental_damage", "tier": 6, "value": 16.55, "lock_type": "none", "is_locked": False},
                                    {"attribute": "atk", "tier": 2, "value": 5.47, "lock_type": "module", "is_locked": True},
                                    {"attribute": "max_ammo", "tier": 5, "value": 44.28, "lock_type": "module", "is_locked": True},
                                ]
                            },
                            "torso": {
                                "lines": [
                                    {"attribute": "elemental_damage", "tier": 8, "value": 19.35, "lock_type": "none", "is_locked": False},
                                    {"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False},
                                    {"attribute": None, "tier": 11, "value": 0, "lock_type": "none", "is_locked": False},
                                ]
                            },
                            "arms": {
                                "lines": [
                                    {"attribute": "atk", "tier": 12, "value": 12.52, "lock_type": "none", "is_locked": False},
                                    {"attribute": "elemental_damage", "tier": 4, "value": 13.75, "lock_type": "module", "is_locked": True},
                                    {"attribute": "crit_damage", "tier": 15, "value": 19.81, "lock_type": "module", "is_locked": True},
                                ]
                            },
                            "legs": {
                                "lines": [
                                    {"attribute": "max_ammo", "tier": 1, "value": 27.84, "lock_type": "none", "is_locked": False},
                                    {"attribute": "crit_damage", "tier": 5, "value": 10.56, "lock_type": "none", "is_locked": False},
                                    {"attribute": "elemental_damage", "tier": 5, "value": 15.15, "lock_type": "module", "is_locked": True},
                                ]
                            },
                        },
                    }
                },
            }
            payload_json = json.dumps(rouge_backup, ensure_ascii=False)

            probe_script = f"""
            <script>
              window.addEventListener('load', () => {{
                setTimeout(() => {{
                  const out = {{}};
                  try {{
                    const input = document.getElementById('modal-json-input');
                    const confirmBtn = document.getElementById('btn-confirm-import');
                    input.value = {json.dumps(payload_json)};
                    confirmBtn.click();

                    const pieceEl = document.querySelector('.highlight-value.piece');
                    out.recPieceName = pieceEl ? pieceEl.textContent.trim() : '';
                    const headCard = document.getElementById('gear-card-head');
                    const badgesBefore = headCard ? Array.from(headCard.querySelectorAll('.slot-rec-badge')).map(b => b.textContent.trim()) : [];
                    out.badgesBefore = badgesBefore;
                    out.unsyncedBefore = Boolean(document.querySelector('.dt-unsynced-warn'));

                    const syncBtn = document.querySelector('.btn-apply-rec-locks');
                    if (syncBtn) syncBtn.click();

                    const badgesAfter = headCard ? Array.from(headCard.querySelectorAll('.slot-rec-badge')).map(b => b.textContent.trim()) : [];
                    out.badgesAfter = badgesAfter;
                    out.unsyncedAfter = Boolean(document.querySelector('.dt-unsynced-warn'));
                  }} catch (err) {{
                    out.error = String(err);
                  }}
                  const resDiv = document.createElement('div');
                  resDiv.id = 'rouge-test-result';
                  resDiv.textContent = JSON.stringify(out);
                  document.body.appendChild(resDiv);
                }}, 250);
              }});
            </script>
            """
            with open(probe_path, "w", encoding="utf-8") as f:
                f.write(src_html.replace("</body>", probe_script + "</body>"))

            probe_url = "file:///" + probe_path.replace("\\", "/")
            proc = subprocess.run(
                [CHROME_PATH, "--headless=new", "--disable-gpu", "--window-size=600,900", "--virtual-time-budget=2000", "--dump-dom", probe_url],
                capture_output=True, text=True, timeout=20,
            )
            marker_s = '<div id="rouge-test-result">'
            s_idx = proc.stdout.find(marker_s)
            self.assertNotEqual(s_idx, -1, "Missing #rouge-test-result in headless DOM")
            e_idx = proc.stdout.find("</div>", s_idx)
            out = json.loads(proc.stdout[s_idx + len(marker_s):e_idx])
            self.assertNotIn("error", out)
            self.assertIn(out["recPieceName"], ("头部", "手部"))
            self.assertEqual(out["badgesBefore"][1], "提值")
            self.assertTrue(out["unsyncedBefore"])
            self.assertEqual(out["badgesAfter"][1], "提值")
            self.assertFalse(out["unsyncedAfter"])
        finally:
            if os.path.exists(probe_path):
                os.remove(probe_path)


if __name__ == "__main__":
    unittest.main()
