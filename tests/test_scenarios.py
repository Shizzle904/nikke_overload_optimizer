"""
Comprehensive scenario and edge-case tests for NIKKE Overload Gear Optimizer.
"""

import unittest
from core.constants import ATTRIBUTE_NAMES_CN
from core.mechanics import GearState, LineState
from core.templates import get_template_by_id
from core.optimizer import OverloadOptimizer


class TestRealisticScenarios(unittest.TestCase):
    def test_scenario_reset_attributes_recommendation(self):
        """
        When a piece already has all target attributes (e.g. Elemental, ATK, Ammo),
        but some have low tiers, it should recommend 'reset_attributes' with locks on high tiers.
        """
        gear_set = {
            "head": GearState([
                LineState(attribute="elemental_damage", tier=14),  # T14 Blue, keep!
                LineState(attribute="atk", tier=12),               # T12 Blue, keep!
                LineState(attribute="max_ammo", tier=3)            # T3 White, needs upgrade!
            ]),
            "torso": GearState([LineState(attribute="max_ammo", tier=11)]),
            "arms": GearState([LineState(attribute="max_ammo", tier=11)]),
            "legs": GearState([LineState(attribute="max_ammo", tier=11)])
        }

        # Target: 1 Elemental (T11+), 1 ATK (T11+), 4 Ammo (T11+) so head cannot relocate ammo off
        optimizer = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 1, "atk": 1, "max_ammo": 4},
            min_tiers={"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            lock_mode="key"
        )

        res = optimizer.compute_next_best_action()
        self.assertEqual(res["status"], "ready")
        self.assertEqual(res["recommended_piece"], "head")
        self.assertEqual(res["action_type"], "reset_attributes")
        # Should lock slot 0 (T14) and slot 1 (T12)
        self.assertIn(0, res["locks"])
        self.assertIn(1, res["locks"])
        self.assertNotIn(2, res["locks"])  # Slot 2 is unlocked to re-roll tier
        self.assertIn("重新设置数值", res["action_name"])

    def test_key_mode_vs_module_mode(self):
        """Test cost differences between Key Lock mode and Module Lock mode."""
        gear_set = {
            "head": GearState([
                LineState(attribute="elemental_damage", tier=12),
                LineState(attribute="hit_rate", tier=5),
                LineState(attribute="def", tier=2)
            ]),
            "torso": GearState(),
            "arms": GearState(),
            "legs": GearState()
        }

        # Target: 4 Elemental, 4 ATK
        opt_key = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 4, "atk": 4},
            min_tiers={"elemental_damage": 11, "atk": 11},
            lock_mode="key"
        )
        res_key = opt_key.compute_next_best_action()

        opt_mod = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 4, "atk": 4},
            min_tiers={"elemental_damage": 11, "atk": 11},
            lock_mode="module"
        )
        res_mod = opt_mod.compute_next_best_action()

        # In key mode, key_cost_per_roll should be > 0 if lines are locked
        if len(res_key["locks"]) > 0:
            self.assertGreater(res_key["key_cost_per_roll"], 0)
            self.assertGreater(res_mod["perm_module_lock_cost"], 0)

    def test_target_template_integration(self):
        """Verify template combo initialization with optimizer."""
        tmpl = get_template_by_id("ele_atk_ammo")
        self.assertIn("elemental_damage", tmpl["targets"])
        self.assertIn("atk", tmpl["targets"])
        self.assertIn("max_ammo", tmpl["targets"])

        gear_set = {p: GearState() for p in ["head", "torso", "arms", "legs"]}
        optimizer = OverloadOptimizer(
            gear_set=gear_set,
            target_counts=tmpl["targets"],
            min_tiers={k: tmpl["min_tier"] for k in tmpl["targets"]},
            lock_mode="key"
        )
        res = optimizer.compute_next_best_action()
        self.assertEqual(res["status"], "ready")
        self.assertIn(res["recommended_piece"], ["head", "torso", "arms", "legs"])


    def test_substandard_lines_never_locked_to_fish_slot3(self):
        """
        User bug verification:
        When Torso has Slot 1: T6 ATK, Slot 2: T8 Elemental, and Slot 3: Empty,
        and other pieces (Head, Arms, Legs) are empty with target 4 Ele + 4 ATK + 2 Ammo (or 3 Ammo),
        the system MUST NOT recommend locking 1+2 on Torso to wash Slot 3!
        It should either recommend Reset Attributes on Torso or washing empty pieces with 0 locks.
        """
        gear_set = {
            "head": GearState(),
            "torso": GearState([
                LineState(attribute="atk", tier=6),
                LineState(attribute="elemental_damage", tier=8),
                LineState(None, 11)
            ]),
            "arms": GearState(),
            "legs": GearState()
        }

        # 1. Test with 4 Elemental + 4 ATK + 2 Ammo (standard for Sugar/Phantom/Bready)
        opt_standard = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            min_tiers={"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            lock_mode="key"
        )
        res_std = opt_standard.compute_next_best_action()
        # Must not be 2 locks on Torso!
        if res_std["recommended_piece"] == "torso":
            self.assertEqual(res_std["action_type"], "reset_attributes")
            self.assertNotEqual(res_std["locks"], [0, 1])
        else:
            self.assertEqual(len(res_std["locks"]), 0)  # Washing empty piece at 0 locks

        # 2. Test with 4 Elemental + 4 ATK + 3 Ammo (11 lines total)
        opt_ele_atk_ammo = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 4, "atk": 4, "max_ammo": 3},
            min_tiers={"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            lock_mode="key"
        )
        res_11 = opt_ele_atk_ammo.compute_next_best_action()
        if res_11["recommended_piece"] == "torso":
            self.assertNotEqual(res_11["locks"], [0, 1])
        else:
            self.assertEqual(len(res_11["locks"]), 0)

    def test_slot1_consensus_lock_rule(self):
        """
        Verify player consensus:
        Slot 1 has 100% presence rate. T1~T11 white text on Slot 1 must NEVER be locked.
        Only >= T12 (blue/black god tier) is eligible to be locked on Slot 1.
        """
        # Case A: Slot 1 has T11 Elemental Damage (White text), Slot 2/3 Empty
        gear_set_white = {
            "head": GearState([LineState("elemental_damage", 11), LineState(None, 11), LineState(None, 11)]),
            "torso": GearState(),
            "arms": GearState(),
            "legs": GearState()
        }
        opt_white = OverloadOptimizer(
            gear_set=gear_set_white,
            target_counts={"elemental_damage": 4, "atk": 4},
            min_tiers={"elemental_damage": 11, "atk": 11},
            strategy_mode="speed"
        )
        res_white = opt_white.compute_next_best_action()
        # Even if Head is chosen, Slot 0 (T11) must NOT be locked during change_effects
        if res_white["recommended_piece"] == "head" and res_white["action_type"] == "change_effects":
            self.assertNotIn(0, res_white["locks"])

        # Case B: Slot 1 has T13 Elemental Damage (Blue text)
        gear_set_blue = {
            "head": GearState([LineState("elemental_damage", 13), LineState(None, 11), LineState(None, 11)]),
            "torso": GearState([LineState("atk", 11), LineState(None, 11), LineState(None, 11)]),
            "arms": GearState([LineState("atk", 11), LineState(None, 11), LineState(None, 11)]),
            "legs": GearState([LineState("atk", 11), LineState(None, 11), LineState(None, 11)])
        }
        from core.mdp_solver import SingleGearDPSolver
        solver = SingleGearDPSolver({"elemental_damage": 11, "atk": 11}, lock_mode="key", strategy_mode="speed")
        plan_blue = solver.get_best_action_for_gear(gear_set_blue["head"])
        # For T13 on slot 1, locking IS permitted because it exceeds T12 threshold!
        self.assertIn(0, plan_blue["lock_indices"])

    def test_blablalink_crawler_and_import(self):
        """Test Blablalink URL parsing and character profile import."""
        from server.crawler import parse_blabla_url, import_blablalink_character

        url_520 = "https://www.blablalink.com/shiftyspad/nikke?uid=MjkwODAtMTAwMDAwMDAwMDAwMDAwMDAwMDA%3D&nikke=520"
        decoded_uid, nikke_id, _ = parse_blabla_url(url_520)
        self.assertEqual(decoded_uid, "29080-10000000000000000000")
        self.assertEqual(nikke_id, 520)

        # Import 520 (Bready)
        res_520 = import_blablalink_character(url_520)
        self.assertTrue(res_520["success"])
        self.assertTrue("布蕾" in res_520["character_name"] or "Bready" in res_520["character_name"])
        self.assertIn("head", res_520["gear_set"])
        self.assertIn("torso", res_520["gear_set"])

        # Import 580 (Phantom)
        url_580 = "https://www.blablalink.com/shiftyspad/nikke?uid=MjkwODAtMTAwMDAwMDAwMDAwMDAwMDAwMDA%3D&nikke=580"
        res_580 = import_blablalink_character(url_580)
        self.assertTrue(res_580["success"])
        self.assertTrue("潘托姆" in res_580["character_name"] or "Phantom" in res_580["character_name"] or "幻影" in res_580["character_name"])

        # Import 140 (Sugar)
        url_140 = "https://www.blablalink.com/shiftyspad/nikke?uid=MjkwODAtMTAwMDAwMDAwMDAwMDAwMDAwMDA%3D&nikke=140"
        res_140 = import_blablalink_character(url_140)
        self.assertTrue(res_140["success"])
        self.assertIn("舒格", res_140["character_name"])

        # Import 100 (Laplace) - Test character name scraping and gear populating
        url_100 = "https://www.blablalink.com/shiftyspad/nikke?uid=MjkwODAtMTAwMDAwMDAwMDAwMDAwMDAwMDA%3D&nikke=100"
        res_100 = import_blablalink_character(url_100)
        self.assertTrue(res_100["success"])
        self.assertIn("拉普拉斯", res_100["character_name"])
        self.assertIn("Laplace", res_100["character_name"])
        # Verify gear lines are properly populated (not empty None)
        head_line_0 = res_100["gear_set"]["head"]["lines"][0]
        self.assertIsNotNone(head_line_0["attribute"])
        self.assertGreater(head_line_0["value"], 0.0)

    def test_dual_strategy_modes_and_ceiling_analysis(self):
        """
        Test dual routes (Speed vs Ceiling) on user's Phantom (580) gear.
        In Speed mode: washes Torso 0 locks (1 module/roll) for fastest progress.
        In Ceiling mode: washes Legs to secure Elemental damage (优越 >> 攻击), avoiding low-ceiling slot 1 locks.
        """
        phantom_gear = {
            "head": GearState([LineState("elemental_damage", 11), LineState("atk", 11), LineState(None, 11)]),
            "torso": GearState([LineState("elemental_damage", 11), LineState(None, 11), LineState(None, 11)]),
            "arms": GearState([LineState("elemental_damage", 11), LineState("atk", 11), LineState(None, 11)]),
            "legs": GearState([LineState("atk", 11), LineState(None, 11), LineState(None, 11)])
        }

        # Standard Target: 4 Elemental + 4 ATK + 2 Ammo
        targets = {"elemental_damage": 4, "atk": 4, "max_ammo": 2}
        min_tiers = {"elemental_damage": 11, "atk": 11, "max_ammo": 11}

        # Route A: Speed
        opt_speed = OverloadOptimizer(
            gear_set=phantom_gear,
            target_counts=targets,
            min_tiers=min_tiers,
            strategy_mode="speed"
        )
        res_speed = opt_speed.compute_next_best_action()
        self.assertEqual(res_speed["strategy_mode"], "speed")
        self.assertEqual(res_speed["cost_per_roll"], 1)  # 0 locks (1 module/roll)
        self.assertEqual(res_speed["recommended_piece"], "torso")
        self.assertEqual(res_speed["locks"], [])

        # Route B: Ceiling
        opt_ceiling = OverloadOptimizer(
            gear_set=phantom_gear,
            target_counts=targets,
            min_tiers=min_tiers,
            strategy_mode="ceiling"
        )
        res_ceiling = opt_ceiling.compute_next_best_action()
        self.assertEqual(res_ceiling["strategy_mode"], "ceiling")
        # In ceiling mode, prioritizes elemental damage (priority 100) on Legs over washing torso with slot 1 inversion
        self.assertEqual(res_ceiling["recommended_piece"], "legs")
        self.assertEqual(res_ceiling["locks"], [])

        # Check ceiling analysis payload
        ca = res_ceiling["ceiling_analysis"]
        self.assertIn("total_score", ca)
        self.assertIn("pieces", ca)
        for p in ["head", "torso", "arms", "legs"]:
            self.assertIn(p, ca["pieces"])
            self.assertIn("ceiling_score", ca["pieces"][p])
            self.assertIn("grade", ca["pieces"][p])

    def test_two_stage_cost_breakdown(self):
        """
        Verify two-stage expectation calculation:
        Stage 1: Cost to wash and hit target attributes under current lock setup.
        Stage 2: Subsequent cost to reset values alone to reach target tiers.
        Formula: x + y = total expected cost.
        """
        phantom_gear = {
            "head": GearState([LineState("elemental_damage", 11), LineState("atk", 11), LineState(None, 11)]),
            "torso": GearState([LineState("elemental_damage", 11), LineState(None, 11), LineState(None, 11)]),
            "arms": GearState([LineState("elemental_damage", 11), LineState("atk", 11), LineState(None, 11)]),
            "legs": GearState([LineState("atk", 11), LineState(None, 11), LineState(None, 11)])
        }
        targets = {"elemental_damage": 4, "atk": 4, "max_ammo": 2}
        min_tiers = {"elemental_damage": 11, "atk": 11, "max_ammo": 11}

        opt = OverloadOptimizer(
            gear_set=phantom_gear,
            target_counts=targets,
            min_tiers=min_tiers,
            lock_mode="key",
            strategy_mode="speed"
        )
        res = opt.compute_next_best_action()

        self.assertIn("stage1_modules", res)
        self.assertIn("stage2_modules", res)
        self.assertIn("formula_modules", res)
        self.assertIn("formula_keys", res)

        # Mathematical consistency: x + y = total
        calc_total_mods = round(res["stage1_modules"] + res["stage2_modules"], 1)
        self.assertAlmostEqual(res["expected_modules"], calc_total_mods, places=1)
        self.assertEqual(res["expected_keys"], res["stage1_keys"] + res["stage2_keys"])

        # Check formula formatting
        expected_formula_mod = f"{res['stage1_modules']:.1f} + {res['stage2_modules']:.1f} = {res['expected_modules']:.1f}"
        self.assertEqual(res["formula_modules"], expected_formula_mod)

        # Check rationale contains the breakdown
        self.assertIn("花费拆解", res["rationale"])
        self.assertIn("洗词条阶段", res["rationale"])
        self.assertIn("单独洗数值阶段", res["rationale"])

    def test_laplace_non12_slot2_atk_preservation(self):
        """
        Verify that Laplace's Head (Slot 1 Ele T11 + Slot 2 ATK T11) is recognized as a
        finished 2-line graduated piece in non-12-line builds (10-line and 8-line),
        and that Slot 2 ATK is strictly preserved and never recommended to be washed with 0 locks.
        """
        laplace_gear = {
            "head": GearState([LineState("elemental_damage", 11), LineState("atk", 11), LineState(None, 11)]),
            "torso": GearState([LineState("atk", 11), LineState(None, 11), LineState(None, 11)]),
            "arms": GearState([LineState("elemental_damage", 11), LineState("max_ammo", 11), LineState(None, 11)]),
            "legs": GearState([LineState("elemental_damage", 11), LineState(None, 11), LineState(None, 11)])
        }

        # 1. Test 10 lines: 4 Ele + 4 ATK + 2 Ammo
        opt10 = OverloadOptimizer(
            gear_set=laplace_gear,
            target_counts={"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            min_tiers={"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            lock_mode="key",
            strategy_mode="speed"
        )
        res10 = opt10.compute_next_best_action()
        alloc10 = opt10.allocate_targets_to_pieces()

        # Head should be allocated ATK and Ele (capacity 2), already satisfied, 0 needed!
        self.assertIn("atk", alloc10["head"])
        self.assertIn("elemental_damage", alloc10["head"])
        self.assertEqual(res10["pieces_analysis"]["head"]["needed_gain"], 0)
        self.assertEqual(res10["pieces_analysis"]["head"]["plan"]["recommended_action"], "none")

        # 2. Test 8 lines: 4 Ele + 4 ATK
        opt8 = OverloadOptimizer(
            gear_set=laplace_gear,
            target_counts={"elemental_damage": 4, "atk": 4},
            min_tiers={"elemental_damage": 11, "atk": 11},
            lock_mode="key",
            strategy_mode="speed"
        )
        res8 = opt8.compute_next_best_action()
        alloc8 = opt8.allocate_targets_to_pieces()
        self.assertEqual(res8["pieces_analysis"]["head"]["needed_gain"], 0)
        self.assertEqual(res8["pieces_analysis"]["head"]["plan"]["recommended_action"], "none")

    def test_slot2_substandard_atk_locked(self):
        """
        Verify that a piece with Slot 1 Def, Slot 2 ATK T9 (white text below min_tier 11)
        locks Slot 2 ATK during change_effects instead of washing it away with 0 locks.
        Also verify mathematical accuracy of two-stage cost (x + y = z).
        """
        from core.mdp_solver import SingleGearDPSolver

        gear = GearState([
            LineState("def", 11),
            LineState("atk", 9),       # Substandard tier!
            LineState(None, 11)
        ])
        solver = SingleGearDPSolver({"atk": 11, "elemental_damage": 11}, lock_mode="key", strategy_mode="speed")
        plan = solver.get_best_action_for_gear(gear)

        self.assertEqual(plan["recommended_action"], "change_effects")
        self.assertEqual(plan["lock_indices"], [1])  # Slot 2 ATK MUST be locked!
        self.assertEqual(plan["cost_per_roll"], 2)   # 1 lock = 2 modules/roll

        # Stage 1: rolls to hit elemental_damage with 1 lock
        self.assertGreater(plan["stage1_modules"], 0)
        self.assertGreater(plan["stage1_keys"], 0)

        # Stage 2: reset rolls to upgrade ATK T9 and new elemental_damage to T11+
        self.assertGreater(plan["stage2_modules"], 0)
        self.assertGreater(plan["stage2_keys"], 0)

        # Mathematical precision
        expected_total_mods = round(plan["stage1_modules"] + plan["stage2_modules"], 1)
        self.assertAlmostEqual(plan["expected_modules"], expected_total_mods, places=1)
        self.assertEqual(plan["expected_keys"], plan["stage1_keys"] + plan["stage2_keys"])

    def test_all_attributes_present_enforces_reset_attributes(self):
        """
        When all target attributes are present on a piece (even if tiers are substandard),
        the solver MUST recommend 'reset_attributes' and NEVER 'change_effects'.
        """
        from core.mdp_solver import SingleGearDPSolver

        gear = GearState([
            LineState("elemental_damage", 11),
            LineState("atk", 9),  # T9 < 11
            LineState(None, 11)
        ])
        solver = SingleGearDPSolver({"elemental_damage": 11, "atk": 11}, lock_mode="key", strategy_mode="speed")
        plan = solver.get_best_action_for_gear(gear)

        self.assertEqual(plan["recommended_action"], "reset_attributes")
        self.assertEqual(plan["lock_indices"], [0])  # Locks slot 0 (T11 ok), slot 1 unlocked to reroll value
        self.assertEqual(plan["stage1_modules"], 0.0)
    def test_aggregate_tier_sum_graduation_and_weights(self):
        """
        Verify aggregate value criteria:
        1. Target 4 lines of Elemental Damage with T11 (23.56%) requires total sum >= 4 * 23.56% = 94.24%.
        2. Equipment set with sum >= 94.24% is judged graduated (is_all_satisfied = True).
        3. If sum < 94.24%, deficit is calculated accurately and optimizer directs rolls to close the gap.
        """
        # Case A: Sum >= 94.24% -> Graduated!
        graduated_gear = {
            "head": GearState([LineState("elemental_damage", 12)]),  # 24.96%
            "torso": GearState([LineState("elemental_damage", 11)]), # 23.56%
            "arms": GearState([LineState("elemental_damage", 11)]),  # 23.56%
            "legs": GearState([LineState("elemental_damage", 11)])   # 23.56%
        }
        # Total sum = 24.96 + 23.56*3 = 95.64% >= 94.24%
        opt_sat = OverloadOptimizer(
            gear_set=graduated_gear,
            target_counts={"elemental_damage": 4},
            min_tiers={"elemental_damage": 11}
        )
        res_sat = opt_sat.compute_next_best_action()
        stats_sat = res_sat["global_stats"]
        self.assertEqual(stats_sat["target_sums"]["elemental_damage"], 94.24)
        self.assertEqual(stats_sat["total_sums"]["elemental_damage"], 95.64)
        self.assertTrue(stats_sat["is_all_satisfied"])
        self.assertEqual(res_sat["status"], "completed")

        # Case B: 3 High rolls + 1 low roll reaching >= 94.24%
        high_rolls_gear = {
            "head": GearState([LineState("elemental_damage", 15)]),  # 29.24%
            "torso": GearState([LineState("elemental_damage", 15)]), # 29.24%
            "arms": GearState([LineState("elemental_damage", 15)]),  # 29.24%
            "legs": GearState([LineState("elemental_damage", 1)])    # 11.81%
        }
        # Total sum = 29.24*3 + 11.81 = 99.53% >= 94.24%
        opt_high = OverloadOptimizer(
            gear_set=high_rolls_gear,
            target_counts={"elemental_damage": 4},
            min_tiers={"elemental_damage": 11}
        )
        res_high = opt_high.compute_next_best_action()
        self.assertTrue(res_high["global_stats"]["is_all_satisfied"])
        self.assertEqual(res_high["status"], "completed")

        # Case C: 4 lines present but substandard tiers (4 * T8 = 4 * 19.35% = 77.40% < 94.24%)
        substandard_gear = {
            "head": GearState([LineState("elemental_damage", 8)]),
            "torso": GearState([LineState("elemental_damage", 8)]),
            "arms": GearState([LineState("elemental_damage", 8)]),
            "legs": GearState([LineState("elemental_damage", 8)])
        }
        opt_sub = OverloadOptimizer(
            gear_set=substandard_gear,
            target_counts={"elemental_damage": 4},
            min_tiers={"elemental_damage": 11}
        )
        res_sub = opt_sub.compute_next_best_action()
        stats_sub = res_sub["global_stats"]
        self.assertFalse(stats_sub["is_all_satisfied"])
        self.assertEqual(stats_sub["target_sums"]["elemental_damage"], 94.24)
        self.assertAlmostEqual(stats_sub["total_sums"]["elemental_damage"], 77.40, places=2)
        self.assertAlmostEqual(stats_sub["sum_deficits"]["elemental_damage"], 16.84, places=2)
        # Action should be reset_attributes because all 4 lines are already present!
        self.assertEqual(res_sub["action_type"], "reset_attributes")

    def test_cookie_json_normalization_and_laplace_mapping(self):
        """Test cookie JSON array normalization and Laplace mapping."""
        import json
        from server.crawler import normalize_cookies, get_nikke_name_code, import_blablalink_character

        # 1. Cookie JSON Array format from Cookie-Editor
        cookie_json = json.dumps([
            {"domain": ".blablalink.com", "name": "game_token", "value": "test_token_123"},
            {"domain": ".blablalink.com", "name": "game_openid", "value": "10000000000000000000"},
            {"domain": ".blablalink.com", "name": "game_gameid", "value": "29080"}
        ])
        cookie_str, cookie_dict = normalize_cookies(cookie_json)
        self.assertIn("game_token=test_token_123", cookie_str)
        self.assertIn("game_openid=10000000000000000000", cookie_str)
        self.assertEqual(cookie_dict["game_token"], "test_token_123")
        self.assertEqual(cookie_dict["game_openid"], "10000000000000000000")

        # 2. Raw header string with Cookie: prefix
        raw_cookie = "Cookie: game_token=abc456; game_openid=999888"
        s2, d2 = normalize_cookies(raw_cookie)
        self.assertEqual(d2["game_token"], "abc456")
        self.assertEqual(d2["game_openid"], "999888")

        # 3. Laplace name_code verification (100 -> 1010)
        code = get_nikke_name_code(100)
        self.assertEqual(code, 1010)

        # 4. Import Laplace URL without cookie returns valid baseline with Laplace name
        url_laplace = "https://www.blablalink.com/shiftyspad/nikke?uid=MjkwODAtMTAwMDAwMDAwMDAwMDAwMDAwMDA%3D&nikke=100"
        res_laplace = import_blablalink_character(url_laplace)
        self.assertTrue(res_laplace["success"])
        self.assertIn("拉普拉斯", res_laplace["character_name"])
        self.assertIn("Laplace", res_laplace["character_name"])
        self.assertIn("head", res_laplace["gear_set"])

    def test_three_ele_with_target_two_ele_protects_boots(self):
        """
        Verify user bug scenario:
        Character has 3 pieces with Elemental Damage totaling 60.86% (e.g. Head, Arms, Legs).
        User sets custom target to 2 Elemental Damage >= 47.12% (plus ATK/Ammo).
        Torso has 0 target lines (e.g. DEF).
        The optimizer MUST NOT recommend washing away Legs' slot 1 Elemental Damage with 0 locks!
        It MUST recommend washing Torso (blank piece) with 0 locks instead!
        """
        gear_set = {
            "head": GearState([LineState("elemental_damage", 11, 20.28), LineState("atk", 11, 11.81), LineState(None, 11)]),
            "torso": GearState([LineState("def", 11), LineState(None, 11), LineState(None, 11)]),
            "arms": GearState([LineState("elemental_damage", 11, 20.28), LineState("max_ammo", 11), LineState(None, 11)]),
            "legs": GearState([LineState("elemental_damage", 11, 20.30), LineState("crit_rate", 11), LineState(None, 11)])
        }

        # Target: 2 Elemental (47.12%), 4 ATK (47.24%), 2 Ammo (137.86%)
        opt = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 2, "atk": 4, "max_ammo": 2},
            min_tiers={"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            lock_mode="key",
            strategy_mode="speed"
        )
        res = opt.compute_next_best_action()

        # Must recommend Torso (blank piece), NOT Legs!
        self.assertEqual(res["recommended_piece"], "torso")
        self.assertEqual(res["action_type"], "change_effects")
        self.assertEqual(res["locks"], [])

        # Check allocations: Legs must retain elemental_damage
        alloc = opt.allocate_targets_to_pieces()
        self.assertIn("elemental_damage", alloc["legs"])
        self.assertIn("elemental_damage", alloc["head"])
        self.assertIn("elemental_damage", alloc["arms"])

        # Total elemental sum: 3 * 23.56% = 70.68% >= 47.12%
        self.assertTrue(res["global_stats"]["satisfied_by_sum"]["elemental_damage"])
        self.assertAlmostEqual(res["global_stats"]["total_sums"]["elemental_damage"], 70.68, places=2)

    def test_storage_manager_and_module_lock_permanence(self):
        """
        Verify Account storage management, JSON import conflict handling,
        and strict permanent module lock preservation under key lock mode.
        """
        import os
        import tempfile
        import json
        from server.storage import StorageManager, create_default_account

        with tempfile.TemporaryDirectory() as tmp_userdata:
            prev_env = os.environ.get("NIKKE_USERDATA_DIR")
            os.environ["NIKKE_USERDATA_DIR"] = tmp_userdata
            try:
                # Test Account creation & storage
                test_acc = create_default_account("acc_unit_test", "测试指挥官", "test_uid_123")
                saved_id = StorageManager.save_account(test_acc)
                self.assertEqual(saved_id, "acc_unit_test")

                loaded = StorageManager.load_account("acc_unit_test")
                self.assertIsNotNone(loaded)
                self.assertEqual(loaded["commander_name"], "测试指挥官")

                # Test Import Conflict Detection:
                # Re-importing same account with overwrite=False must report conflict!
                import_res = StorageManager.import_account_json(json.dumps(test_acc), overwrite=False)
                self.assertFalse(import_res["success"])
                self.assertTrue(import_res.get("conflict"))
                self.assertIn("覆盖现有数据", import_res["message"])

                # With overwrite=True, must succeed
                import_res_ow = StorageManager.import_account_json(json.dumps(test_acc), overwrite=True)
                self.assertTrue(import_res_ow["success"])

                # Test Module Lock Permanence:
                # In key mode, line with lock_type="module" must stay locked and never be unlocked
                gear_with_mod = {
                    "head": GearState([
                        LineState("atk", 11, lock_type="module"),
                        LineState("elemental_damage", 11, lock_type="none"),
                        LineState(None, 11, lock_type="none")
                    ]),
                    "torso": GearState([LineState("def", 11), LineState(None, 11), LineState(None, 11)]),
                    "arms": GearState([LineState(None, 11), LineState(None, 11), LineState(None, 11)]),
                    "legs": GearState([LineState(None, 11), LineState(None, 11), LineState(None, 11)])
                }
                opt = OverloadOptimizer(
                    gear_set=gear_with_mod,
                    target_counts={"atk": 4, "elemental_damage": 4},
                    min_tiers={"atk": 11, "elemental_damage": 11},
                    lock_mode="key",  # Key mode active!
                    strategy_mode="speed"
                )
                opt.compute_next_best_action()
                from core.mdp_solver import SingleGearDPSolver
                solver = SingleGearDPSolver({"atk": 11, "elemental_damage": 11, "max_ammo": 11}, lock_mode="key", strategy_mode="speed")
                head_action = solver.get_best_action_for_gear(gear_with_mod["head"])
                self.assertIn(0, head_action["lock_indices"])

                # Also check OverloadOptimizer recommendations
                opt_plan = opt.compute_next_best_action()
                # Even if opt_plan recommends washing another piece, any recommendation for head must preserve module lock
                self.assertNotIn(0, opt_plan.get("recommended_unlocks", []))

                # Clean up test account
                StorageManager.delete_account("acc_unit_test")
            finally:
                if prev_env is None:
                    os.environ.pop("NIKKE_USERDATA_DIR", None)
                else:
                    os.environ["NIKKE_USERDATA_DIR"] = prev_env


class TestSecondaryAttributesAndTolerance(unittest.TestCase):
    """
    Test suite for secondary attribute weighting, error tolerance (<= 12 slots),
    and deadlock/infinite loop prevention.
    """

    def test_primary_target_tolerance_and_deadlock_prevention(self):
        """Verify that requesting > 12 primary targets is clamped and executes without deadlock."""
        gear_set = {p: GearState() for p in ["head", "torso", "arms", "legs"]}
        # Request 14 primary targets (4+4+4+2)
        opt = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 4, "atk": 4, "max_ammo": 4, "crit_damage": 2},
            min_tiers={"elemental_damage": 11, "atk": 11, "max_ammo": 11, "crit_damage": 11},
            lock_mode="key",
            strategy_mode="speed"
        )
        # Total targets clamped to <= 12
        self.assertLessEqual(sum(opt.target_counts.values()), 12)
        res = opt.compute_next_best_action()
        self.assertIn(res["status"], ["ready", "completed"])

    def test_secondary_attributes_filling_to_12(self):
        """Verify secondary attributes fill spare slots when primary targets < 12."""
        # 4 perfect gears satisfying 10 primary targets
        gear_set = {
            "head": GearState([LineState("elemental_damage", 12), LineState("atk", 12), LineState(None, 11)]),
            "torso": GearState([LineState("elemental_damage", 12), LineState("atk", 12), LineState(None, 11)]),
            "arms": GearState([LineState("elemental_damage", 12), LineState("atk", 12), LineState(None, 11)]),
            "legs": GearState([LineState("elemental_damage", 12), LineState("atk", 12), LineState("max_ammo", 12)])
        }
        # 4 Elemental + 4 ATK + 1 Ammo = 9 primary targets (3 open slots for secondary)
        opt = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 4, "atk": 4, "max_ammo": 1},
            min_tiers={"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            secondary_attrs=["crit_damage", "crit_rate"],
            secondary_min_tier=11,
            lock_mode="key",
            strategy_mode="speed"
        )
        stats = opt.get_global_stats()
        self.assertEqual(sum(opt.target_counts.values()), 9)
        self.assertTrue(stats["is_secondary_enabled"])
        self.assertEqual(stats["secondary_capacity"], 3)
        res = opt.compute_next_best_action()
        self.assertIn(res["status"], ["ready", "completed"])

    def test_secondary_slot3_preservation(self):
        """Verify high-tier secondary roll on rare Slot 3 is preserved and not washed away."""
        gear_set = {
            "head": GearState([
                LineState("elemental_damage", 12),
                LineState("atk", 12),
                LineState("crit_damage", 12)  # Rare Slot 3 secondary roll!
            ]),
            "torso": GearState([LineState("elemental_damage", 12), LineState(None, 11), LineState(None, 11)]),
            "arms": GearState([LineState("atk", 12), LineState(None, 11), LineState(None, 11)]),
            "legs": GearState([LineState(None, 11), LineState(None, 11), LineState(None, 11)])
        }
        opt = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            min_tiers={"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            secondary_attrs=["crit_damage", "crit_rate"],
            secondary_min_tier=11,
            lock_mode="key",
            strategy_mode="speed"
        )
        allocated = opt.allocate_targets_to_pieces()
        # Head has 2 primary targets (elemental + atk) + 1 preserved secondary (crit_damage)
        self.assertIn("crit_damage", allocated["head"])
        self.assertIn("elemental_damage", allocated["head"])
        self.assertIn("atk", allocated["head"])

    def test_anti_crowding_inversion_penalty(self):
        """
        Verify that optimizer does NOT lock Slot 2 secondary when piece still needs
        another primary stat and Slot 3 is empty (which would force primary into 30% Slot 3).
        """
        gear_set = {
            "head": GearState([
                LineState("elemental_damage", 12),  # Slot 1: Primary satisfied
                LineState("crit_damage", 12),       # Slot 2: Secondary roll
                LineState(None, 11)                 # Slot 3: Empty
            ]),
            "torso": GearState(),
            "arms": GearState(),
            "legs": GearState()
        }
        # Head needs 2 primary targets: elemental + atk
        opt = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            min_tiers={"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            secondary_attrs=["crit_damage", "crit_rate"],
            secondary_min_tier=11,
            lock_mode="key",
            strategy_mode="speed"
        )
        res = opt.compute_next_best_action()
        # Head must not be recommended with locks [0, 1] for washing effects!
        if res["recommended_piece"] == "head" and res["action_type"] == "change_effects":
            self.assertNotEqual(res["locks"], [0, 1])


if __name__ == "__main__":
    unittest.main()


