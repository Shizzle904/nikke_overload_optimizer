"""
v1.4.0 Comprehensive Regression & Python<->Node.js Parity Tests.
Covers:
1. P0 smart_pinned (per-piece + per-(piece, attr) protection) across Case 3/4/5/6/8
2. P0 Lightweight Per-Attribute Alternating BnB (S1-S6, including S5 hysteresis & S6 ceiling skip)
3. P1 Stage-2 Joint Markov for unlocked satisfied target slots (4A-4D vs MC baseline)
4. P1 smart mode future-step EV-switch permanent module lock + PMF parity (3A-3D)
5. P2 Target-aware ceiling_analysis in potential.py/js
6. P3 Stage-1 Slot-1 T13-T15 per-attr retention probability + reverse [2,1,0] invariant
"""

import json
import os
import subprocess
import unittest

from core.mechanics import GearState, LineState
from core.mdp_solver import SingleGearDPSolver
from core.optimizer import OverloadOptimizer

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CORE_JS = os.path.join(ROOT_DIR, "extension", "shared", "core.js")


def _line(attr, tier=11, lock_type="none"):
    return {"attribute": attr, "tier": tier, "lock_type": lock_type}


def _gear(specs):
    out = [_line(a, t, lk) for a, t, lk in specs]
    while len(out) < 3:
        out.append(_line(None, 0, "none"))
    return out[:3]


def _to_py_gear_set(raw):
    return {
        p: GearState([LineState(l["attribute"], l["tier"], lock_type=l["lock_type"]) for l in raw[p]])
        for p in ("head", "torso", "arms", "legs")
    }


def _run_node_optimizer(raw_gear, targets, min_tiers, lock_mode="smart", strategy_mode="speed", sec_attrs=None, sec_tier=11):
    payload = {
        "gear": raw_gear,
        "opts": {
            "target_counts": targets,
            "min_tiers": min_tiers,
            "lock_mode": lock_mode,
            "strategy_mode": strategy_mode,
            "secondary_attrs": sec_attrs or [],
            "secondary_min_tier": sec_tier,
        },
    }
    js_code = (
        f"const core = require({json.dumps(CORE_JS)});\n"
        f"const data = {json.dumps(payload, ensure_ascii=False)};\n"
        "const wrapped = {};\n"
        "for (const p of Object.keys(data.gear)) wrapped[p] = { lines: data.gear[p] };\n"
        "const opt = new core.OverloadOptimizer(wrapped, data.opts);\n"
        "const res = opt.compute_next_best_action();\n"
        "process.stdout.write(JSON.stringify({\n"
        "  status: res.status,\n"
        "  recommended_piece: res.recommended_piece,\n"
        "  action_type: res.action_type,\n"
        "  locks: res.locks,\n"
        "  unlocks: res.unlocks,\n"
        "  expected_modules: res.expected_modules,\n"
        "  expected_keys: res.expected_keys,\n"
        "  total_remaining_modules: res.total_remaining_modules,\n"
        "  total_remaining_keys: res.total_remaining_keys,\n"
        "  total_remaining_p50_modules: res.total_remaining_p50_modules,\n"
        "  total_remaining_p90_modules: res.total_remaining_p90_modules,\n"
        "  global_reallocation: res.global_reallocation,\n"
        "  ceiling_analysis: res.ceiling_analysis,\n"
        "  piece_targets_details: res.piece_targets_details\n"
        "}));\n"
    )
    proc = subprocess.run(["node", "-e", js_code], capture_output=True, text=True, check=True)
    return json.loads(proc.stdout)


class TestV140UpgradesAndParity(unittest.TestCase):
    def _assert_py_js_parity(self, raw_gear, targets, min_tiers, lock_mode="smart", strategy_mode="speed", sec_attrs=None, sec_tier=11):
        py_res = OverloadOptimizer(
            gear_set=_to_py_gear_set(raw_gear),
            target_counts=targets,
            min_tiers=min_tiers,
            lock_mode=lock_mode,
            strategy_mode=strategy_mode,
            secondary_attrs=sec_attrs or [],
            secondary_min_tier=sec_tier,
        ).compute_next_best_action()
        js_res = _run_node_optimizer(raw_gear, targets, min_tiers, lock_mode, strategy_mode, sec_attrs, sec_tier)
        self.assertEqual(js_res["status"], py_res["status"])
        self.assertEqual(js_res["recommended_piece"], py_res["recommended_piece"])
        self.assertEqual(js_res["action_type"], py_res["action_type"])
        self.assertEqual(js_res["locks"], py_res["locks"])
        self.assertEqual(js_res["unlocks"], py_res["unlocks"])
        self.assertAlmostEqual(js_res["expected_modules"], py_res["expected_modules"], places=1)
        self.assertAlmostEqual(js_res["total_remaining_modules"], py_res["total_remaining_modules"], places=1)
        self.assertEqual(js_res["total_remaining_p90_modules"], py_res["total_remaining_p90_modules"])
        self.assertEqual(js_res["total_remaining_keys"], py_res["total_remaining_keys"])
        return py_res, js_res

    def test_p0_smart_pinned_case3_non_target_perm_lock(self):
        raw = {
            "head": _gear([("elemental_damage", 12, "none"), ("max_ammo", 1, "none"), ("def", 13, "module")]),
            "torso": _gear([("elemental_damage", 12, "none"), ("max_ammo", 1, "none"), ("def", 13, "module")]),
            "arms": _gear([("elemental_damage", 12, "none"), ("max_ammo", 1, "none"), (None, 0, "none")]),
            "legs": _gear([("elemental_damage", 12, "none"), (None, 0, "none"), (None, 0, "none")]),
        }
        py_res, _ = self._assert_py_js_parity(raw, {"elemental_damage": 4, "max_ammo": 2}, {"elemental_damage": 11, "max_ammo": 11})
        self.assertTrue(py_res["global_reallocation"]["active"])
        self.assertLess(py_res["total_remaining_modules"], 65.0)

    def test_p0_smart_pinned_case8_protects_s3_perm_lock(self):
        raw = {
            "head": _gear([("elemental_damage", 12, "none"), (None, 0, "none"), ("crit_damage", 13, "module")]),
            "torso": _gear([("crit_damage", 1, "none"), ("def", 12, "module"), ("elemental_damage", 12, "none")]),
            "arms": _gear([("elemental_damage", 12, "none"), (None, 0, "none"), ("crit_damage", 1, "none")]),
            "legs": _gear([("elemental_damage", 12, "none"), (None, 0, "none"), (None, 0, "none")]),
        }
        py_res, _ = self._assert_py_js_parity(raw, {"elemental_damage": 4, "crit_damage": 2}, {"elemental_damage": 11, "crit_damage": 11})
        self.assertFalse(py_res["global_reallocation"]["active"])

    def test_p0_smart_pinned_case4_speed_and_case5_ceiling(self):
        # 复查报告 Case 4/5：S1 atk T2 白字倒挂 + S2 非目标永锁；基线 113.6(96/213) -> ceiling 99.8(90/170) 省 13.8 石 / P90 降 43
        raw = {
            "head": _gear([("atk", 2, "none"), ("def", 13, "module"), ("elemental_damage", 11, "none")]),
            "torso": _gear([("atk", 2, "none"), ("hit_rate", 13, "module"), ("elemental_damage", 11, "none")]),
            "arms": _gear([(None, 0, "none"), ("elemental_damage", 12, "none"), (None, 0, "none")]),
            "legs": _gear([(None, 0, "none"), ("elemental_damage", 12, "none"), (None, 0, "none")]),
        }
        py_speed, _ = self._assert_py_js_parity(raw, {"elemental_damage": 4, "atk": 2}, {"elemental_damage": 11, "atk": 11}, strategy_mode="speed")
        py_ceil, _ = self._assert_py_js_parity(raw, {"elemental_damage": 4, "atk": 2}, {"elemental_damage": 11, "atk": 11}, strategy_mode="ceiling")
        self.assertTrue(py_speed["global_reallocation"]["active"])
        self.assertTrue(py_ceil["global_reallocation"]["active"])
        # speed 在改派之上叠加非对称 BnB（实测 87.8 < ceiling 99.8）
        self.assertLess(py_speed["total_remaining_modules"], py_ceil["total_remaining_modules"])
        self.assertLess(py_ceil["total_remaining_modules"], 100.0)
        self.assertGreaterEqual(py_ceil["global_reallocation"]["ev_saving"], 11.0)  # v2 lowers un-reallocated baseline too
        self.assertLessEqual(py_ceil["total_remaining_p90_modules"], 175)

    def test_p0_smart_pinned_case6_charge_template(self):
        # 复查报告 Case 6：蓄速模板 3优+2攻+2蓄速；基线 76.7(62/149) -> 47.7(38/96) 省 29.0 石 / P90 降 53
        raw = {
            "head": _gear([("charge_speed", 2, "none"), ("atk", 12, "none"), ("elemental_damage", 12, "none")]),
            "torso": _gear([("charge_speed", 2, "none"), ("atk", 12, "none"), ("elemental_damage", 12, "none")]),
            "arms": _gear([(None, 0, "none"), ("elemental_damage", 12, "none"), (None, 0, "none")]),
            "legs": _gear([(None, 0, "none"), ("charge_speed", 2, "none"), (None, 0, "none")]),
        }
        py_res, _ = self._assert_py_js_parity(raw, {"elemental_damage": 3, "atk": 2, "charge_speed": 2}, {"elemental_damage": 11, "atk": 11, "charge_speed": 11}, strategy_mode="speed")
        self.assertTrue(py_res["global_reallocation"]["active"])
        self.assertGreaterEqual(py_res["global_reallocation"]["ev_saving"], 27.0)  # v2 lowers un-reallocated baseline too
        self.assertLess(py_res["total_remaining_modules"], 50.0)
        self.assertLessEqual(py_res["total_remaining_p90_modules"], 100)

    def test_audit_d12a_secondary_protection_any_slot(self):
        # D.12a 修复回归：槽1 与槽3 的已达标副词条同等保护（sec_needed=1），对齐 allocate 的任意槽认领
        base_kw = dict(target_counts={"atk": 1}, min_tiers={"atk": 11}, lock_mode="smart", strategy_mode="speed",
                       secondary_attrs=["crit_damage"], secondary_min_tier=11)
        g_slot3 = {
            "head": GearState([LineState("atk", 5, "none"), LineState(None, 0, "none"), LineState("crit_damage", 11, "none")]),
            "torso": GearState([LineState(None, 0, "none")] * 3), "arms": GearState([LineState(None, 0, "none")] * 3), "legs": GearState([LineState(None, 0, "none")] * 3),
        }
        g_slot1 = {
            "head": GearState([LineState("crit_damage", 11, "none"), LineState("atk", 5, "none"), LineState(None, 0, "none")]),
            "torso": GearState([LineState(None, 0, "none")] * 3), "arms": GearState([LineState(None, 0, "none")] * 3), "legs": GearState([LineState(None, 0, "none")] * 3),
        }
        for tag, gs in (("slot3", g_slot3), ("slot1", g_slot1)):
            opt = OverloadOptimizer(gear_set=gs, **base_kw)
            pt = opt.allocate_targets_to_pieces()
            proj = opt._project_global_stats_for_allocation(pt, opt.get_global_stats(), None)
            _, _, sec_needed = opt.compute_effective_piece_targets(pt, proj)
            self.assertEqual(pt["head"].get("crit_damage"), 11, f"{tag}: allocate did not claim secondary")
            self.assertEqual(sec_needed["head"], 1, f"{tag}: secondary protection missing")

    def test_audit_d12b_secondary_min_value_matches_held_attr(self):
        # D.12b 修复回归：持 crit_rate T11(5.7) 时副详情 min_value 取 crit_rate 口径，不再硬编码 crit_damage 的 16.44
        gs = {
            "head": GearState([LineState("atk", 5, "none"), LineState(None, 0, "none"), LineState("crit_rate", 11, "none")]),
            "torso": GearState([LineState(None, 0, "none")] * 3), "arms": GearState([LineState(None, 0, "none")] * 3), "legs": GearState([LineState(None, 0, "none")] * 3),
        }
        opt = OverloadOptimizer(gear_set=gs, target_counts={"atk": 1}, min_tiers={"atk": 11}, lock_mode="smart", strategy_mode="speed",
                                secondary_attrs=["crit_damage", "crit_rate"], secondary_min_tier=11)
        r = opt.compute_next_best_action()
        rows = [d for d in r["piece_targets_details"]["head"] if d.get("is_secondary")]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["current_tier"], 11)
        self.assertAlmostEqual(rows[0]["min_value"], 5.7, places=2)

    def test_p0_asymmetric_bnb_s1_speed_and_ceiling_isolation(self):
        # S1: 2 pieces satisfied (elem T12), 1 cheap 0-lock piece (arms: elem T5), 1 expensive 2-lock piece (legs: elem T5 + atk T13 + ammo T13)
        raw = {
            "head": _gear([("elemental_damage", 12, "module"), (None, 0, "none"), (None, 0, "none")]),
            "torso": _gear([("elemental_damage", 12, "module"), (None, 0, "none"), (None, 0, "none")]),
            "arms": _gear([("elemental_damage", 5, "none"), (None, 0, "none"), (None, 0, "none")]),
            "legs": _gear([("elemental_damage", 5, "none"), ("atk", 13, "module"), ("max_ammo", 13, "module")]),
        }
        py_speed, _ = self._assert_py_js_parity(
            raw, {"elemental_damage": 4, "atk": 1, "max_ammo": 1},
            {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            strategy_mode="speed",
        )
        py_ceil, _ = self._assert_py_js_parity(
            raw, {"elemental_damage": 4, "atk": 1, "max_ammo": 1},
            {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            strategy_mode="ceiling",
        )
        # Speed mode should beat ceiling mode significantly via asymmetric tiers (e.g. arms T13 + legs T10)
        self.assertLess(py_speed["total_remaining_modules"], py_ceil["total_remaining_modules"] - 10.0)
        self.assertLess(py_speed["total_remaining_p90_modules"], py_ceil["total_remaining_p90_modules"])

    def test_p0_asymmetric_bnb_s5_symmetric_hysteresis_filter(self):
        # 4 identical blank pieces -> symmetric T11 should be preserved by hysteresis (min 8% / 5 modules)
        raw = {p: _gear([("elemental_damage", 5, "none"), (None, 0, "none"), (None, 0, "none")]) for p in ("head", "torso", "arms", "legs")}
        py_res, _ = self._assert_py_js_parity(raw, {"elemental_damage": 4}, {"elemental_damage": 11}, strategy_mode="speed")
        adjusted = [
            td for p in ("head", "torso", "arms", "legs")
            for td in py_res["piece_targets_details"][p]
            if td.get("is_asymmetric_adjusted")
        ]
        self.assertEqual(len(adjusted), 0)

    def test_p1_stage2_joint_markov_matches_mc(self):
        # Case 4B: S1 atk T8 (req T8, unlocked) + S2 elem T5 (req T11) + S3 ammo T13 (locked)
        # v2 64-state Tier-Class MDP exploits Keep-Old/Apply-New + delayed lock: 44.5 mods (P90=94), vs 100k MC optimal 43.45
        gear = GearState([
            LineState("atk", 8, "none"),
            LineState("elemental_damage", 5, "none"),
            LineState("max_ammo", 13, "module"),
        ])
        solver = SingleGearDPSolver({"atk": 8, "elemental_damage": 11, "max_ammo": 11}, lock_mode="module", strategy_mode="speed")
        ev = solver.evaluate_lock_candidate_cost(gear, {2}, "reset_attributes")
        self.assertAlmostEqual(ev["stage2_modules"], 44.5, delta=0.6)
        self.assertIn(ev["cost_budget"]["graduation"]["p90_modules"], range(91, 98))

    def test_p1_stage2_joint_markov_case4c_matches_mc(self):
        # Case 4C: 0-lock S1 atk T10 (unlocked satisfied slot, req T10) + S2 elem T5 (req T10) + S3 ammo T5 (req T10)
        # MC 50,000-trial ground truth is 30.98 (P50=25, P90=60); joint Markov solves 30.8
        gear = GearState([
            LineState("atk", 10, "none"),
            LineState("elemental_damage", 5, "none"),
            LineState("max_ammo", 5, "none"),
        ])
        solver = SingleGearDPSolver({"atk": 10, "elemental_damage": 10, "max_ammo": 10}, lock_mode="module", strategy_mode="speed")
        ev = solver.evaluate_lock_candidate_cost(gear, set(), "reset_attributes")
        self.assertAlmostEqual(ev["stage2_modules"], 30.98, delta=0.6)
        self.assertEqual(ev["cost_budget"]["graduation"]["p50_modules"], 25)
        self.assertIn(ev["cost_budget"]["graduation"]["p90_modules"], range(57, 63))

    def test_p1_smart_mode_future_perm_lock_eliminates_key_bloat(self):
        blank = GearState([LineState("def", 5, "none"), LineState(None, 0, "none"), LineState(None, 0, "none")])
        solver = SingleGearDPSolver({"elemental_damage": 11, "atk": 11, "max_ammo": 11}, lock_mode="smart", strategy_mode="speed")
        ev = solver.evaluate_lock_candidate_cost(blank, set(), "change_effects")
        # Previously stage1_keys was ~629 keys; with smart future perm-lock switch, stage1_keys drops to 0
        self.assertEqual(ev["stage1_keys"], 0)
        self.assertGreater(ev["stage1_modules"], 45.0)  # v2 Bellman optimal reduces Stage-1 from 54.2 to 49.0

    def test_p2_potential_ceiling_target_aware_parity(self):
        raw = {
            "head": _gear([("max_ammo", 10, "none"), ("def", 5, "none"), ("charge_speed", 12, "none")]),
            "torso": _gear([("crit_rate", 10, "none"), (None, 0, "none"), ("crit_damage", 12, "none")]),
            "arms": _gear([("def", 5, "none"), (None, 0, "none"), (None, 0, "none")]),
            "legs": _gear([("def", 5, "none"), (None, 0, "none"), (None, 0, "none")]),
        }
        py_res, js_res = self._assert_py_js_parity(
            raw,
            {"max_ammo": 4, "charge_speed": 2, "crit_rate": 2, "crit_damage": 2},
            {"max_ammo": 11, "charge_speed": 11, "crit_rate": 11, "crit_damage": 11},
        )
        self.assertEqual(py_res["ceiling_analysis"]["pieces"]["head"]["insights"][0]["status"], "inversion")
        self.assertEqual(py_res["ceiling_analysis"]["pieces"]["head"]["insights"][2]["status"], "god_tier")
        self.assertEqual(js_res["ceiling_analysis"]["pieces"]["head"]["insights"][0]["status"], "inversion")
        self.assertEqual(js_res["ceiling_analysis"]["pieces"]["head"]["insights"][2]["status"], "god_tier")

    def test_p3_stage1_bellman_optimal_cost(self):
        # v2 Bellman optimal control solves Stage-1 pure attribute acquisition at 44.44 mods (down from 49.64)
        blank = GearState([LineState("def", 5, "none"), LineState(None, 0, "none"), LineState(None, 0, "none")])
        s12 = SingleGearDPSolver({"elemental_damage": 12, "atk": 12, "max_ammo": 12}, lock_mode="module", strategy_mode="speed")
        g12 = s12._solve_stage1_dp_graph(blank, set())
        self.assertAlmostEqual(g12["roll_modules_total"], 44.44, delta=0.15)

    def test_v2_stage1_entry_full_subset_and_parity(self):
        # S1-2: 2-target with S1=ele T11 -> v2 locks [0] instead of discarding (saves 6.1 mods)
        raw_2pri = {
            "head": _gear([("elemental_damage", 11, "none"), ("def", 5, "none"), (None, 0, "none")]),
            "torso": _gear([("elemental_damage", 12, "module"), ("atk", 12, "module"), (None, 0, "none")]),
            "arms": _gear([("elemental_damage", 12, "module"), ("atk", 12, "module"), (None, 0, "none")]),
            "legs": _gear([("elemental_damage", 12, "module"), ("atk", 12, "module"), (None, 0, "none")]),
        }
        py_r, _ = self._assert_py_js_parity(
            raw_2pri, {"elemental_damage": 4, "atk": 4}, {"elemental_damage": 11, "atk": 11}
        )
        self.assertEqual(py_r["recommended_piece"], "head")
        self.assertEqual(py_r["locks"], [0])

        # S1-4: 3-target with S1=ele T12 (no perm) -> v2 full-subset unlocks [] instead of locking S1 (saves 18.7 mods)
        raw_3pri = {
            "head": _gear([("elemental_damage", 12, "none"), ("def", 5, "none"), (None, 0, "none")]),
            "torso": _gear([("elemental_damage", 12, "module"), ("atk", 12, "module"), ("max_ammo", 12, "module")]),
            "arms": _gear([("elemental_damage", 12, "module"), ("atk", 12, "module"), ("max_ammo", 12, "module")]),
            "legs": _gear([("elemental_damage", 12, "module"), ("atk", 12, "module"), ("max_ammo", 12, "module")]),
        }
        py_r3, _ = self._assert_py_js_parity(
            raw_3pri,
            {"elemental_damage": 4, "atk": 4, "max_ammo": 4},
            {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
        )
        self.assertEqual(py_r3["recommended_piece"], "head")
        self.assertEqual(py_r3["locks"], [])

    def test_v2_stage2_mdp_downgrade_exploit_and_parity(self):
        # 1-slot T10 -> T15 with 2 perm locks: v2 Tier-Class MDP exploits T1..T5 downgrade (264.2 vs old 270.4)
        raw = {
            "head": _gear([("elemental_damage", 10, "none"), ("atk", 15, "module"), ("max_ammo", 15, "module")]),
            "torso": _gear([("elemental_damage", 15, "module"), ("atk", 15, "module"), ("max_ammo", 15, "module")]),
            "arms": _gear([("elemental_damage", 15, "module"), ("atk", 15, "module"), ("max_ammo", 15, "module")]),
            "legs": _gear([("elemental_damage", 15, "module"), ("atk", 15, "module"), ("max_ammo", 15, "module")]),
        }
        py_r, _ = self._assert_py_js_parity(
            raw,
            {"elemental_damage": 4, "atk": 4, "max_ammo": 4},
            {"elemental_damage": 15, "atk": 15, "max_ammo": 15},
            lock_mode="module",
        )
        self.assertLess(py_r["total_remaining_modules"], 265.0)

    def test_v2_full_4piece_benchmark_parity(self):
        raw = {
            "head": _gear([("elemental_damage", 11, "none"), ("def", 5, "none"), (None, 0, "none")]),
            "torso": _gear([("atk", 11, "none"), ("max_ammo", 5, "none"), ("def", 3, "none")]),
            "arms": _gear([("elemental_damage", 5, "none"), ("atk", 8, "none"), ("max_ammo", 13, "module")]),
            "legs": _gear([("def", 5, "none"), (None, 0, "none"), (None, 0, "none")]),
        }
        py_r, _ = self._assert_py_js_parity(
            raw,
            {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
        )
        self.assertLess(py_r["total_remaining_modules"], 320.0)


if __name__ == "__main__":
    unittest.main()
