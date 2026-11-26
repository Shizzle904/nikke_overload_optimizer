"""
Unit tests for core logic, 2026.09 new mechanics, and optimization algorithms.
"""

import unittest
from core.constants import (
    ATTRIBUTE_WEIGHTS,
    TIER_WEIGHTS,
    TIER_VALUES,
    get_tier_color_type,
    value_to_closest_tier
)
from core.mechanics import (
    GearState,
    LineState,
    draw_tier,
    roll_change_effects,
    roll_reset_attributes
)
from core.templates import TARGET_TEMPLATES, get_template_by_id
from core.mdp_solver import SingleGearDPSolver
from core.optimizer import OverloadOptimizer


class TestCoreConstants(unittest.TestCase):
    def test_weights_sum(self):
        self.assertEqual(sum(ATTRIBUTE_WEIGHTS.values()), 100)
        self.assertAlmostEqual(sum(TIER_WEIGHTS), 1.0, places=5)

    def test_tier_colors(self):
        # User requirement:
        # T1~T11: 白底黑字 (white_black)
        # T12~T14: 白底蓝字 (white_blue)
        # T15: 黑底蓝字 (black_blue)
        for t in range(1, 12):
            self.assertEqual(get_tier_color_type(t), "white_black")
        for t in range(12, 15):
            self.assertEqual(get_tier_color_type(t), "white_blue")
        self.assertEqual(get_tier_color_type(15), "black_blue")

    def test_tier_values_exact(self):
        for attr, values in TIER_VALUES.items():
            self.assertEqual(len(values), 15)
            # Ensure strictly increasing
            for i in range(14):
                self.assertLess(values[i], values[i + 1])


class TestMechanicsAndNewRules(unittest.TestCase):
    def test_new_mechanic_2_reset_attributes(self):
        """
        Rule 2: '重新设置字段效果的数值时，若获得与先前相同的数值，将会重新获得数值。'
        Ensures Reset Attributes NEVER rolls the exact same tier as before for any active line.
        """
        gear = GearState([
            LineState(attribute="elemental_damage", tier=11),
            LineState(attribute="atk", tier=5),
            LineState(attribute="max_ammo", tier=8)
        ])

        # Test over 200 rolls to ensure zero occurrences of same tier
        for _ in range(200):
            res = roll_reset_attributes(gear)
            self.assertNotEqual(res.lines[0].tier, 11)
            self.assertNotEqual(res.lines[1].tier, 5)
            self.assertNotEqual(res.lines[2].tier, 8)
            # Attributes must stay unchanged
            self.assertEqual(res.lines[0].attribute, "elemental_damage")
            self.assertEqual(res.lines[1].attribute, "atk")
            self.assertEqual(res.lines[2].attribute, "max_ammo")

    def test_new_mechanic_1_change_effects_duplicate_protection(self):
        """
        Rule 1: '产生重复效果时：字段获得效果时，若在同一个字段获得与先前相同的效果及数值，
        效果将会维持并重新获得数值。未被赋予效果的字段不包含在内。'
        """
        # Test draw_tier with exclusion
        for old_tier in range(1, 16):
            for _ in range(50):
                drawn = draw_tier(exclude_tier=old_tier)
                self.assertNotEqual(drawn, old_tier)

    def test_no_duplicate_attributes_on_same_piece(self):
        """Each piece can never hold the same attribute twice."""
        empty_gear = GearState()
        for _ in range(100):
            res = roll_change_effects(empty_gear)
            present_attrs = [l.attribute for l in res.lines if l.attribute]
            self.assertEqual(len(present_attrs), len(set(present_attrs)))

    def test_slot_probabilities(self):
        """Line 1 is always present (100%)."""
        empty_gear = GearState()
        for _ in range(50):
            res = roll_change_effects(empty_gear)
            self.assertIsNotNone(res.lines[0].attribute)


class TestOptimizationEngine(unittest.TestCase):
    def test_single_gear_dp(self):
        # Empty gear wanting elemental_damage
        gear = GearState()
        solver = SingleGearDPSolver({"elemental_damage": 11}, lock_mode="key")
        self.assertFalse(solver.is_target_satisfied(gear))
        plan = solver.get_best_action_for_gear(gear)
        self.assertEqual(plan["recommended_action"], "change_effects")
        self.assertEqual(plan["lock_indices"], [])

        # Gear already has elemental_damage T12 on slot 2 (rare line 3)
        gear_with_ele = GearState([
            LineState(attribute="def", tier=1),
            LineState(attribute="hit_rate", tier=2),
            LineState(attribute="elemental_damage", tier=12)
        ])
        solver2 = SingleGearDPSolver({"elemental_damage": 11, "atk": 11}, lock_mode="key")
        plan2 = solver2.get_best_action_for_gear(gear_with_ele)
        # Should recommend locking slot 2 (line 3 with ele T12)
        self.assertIn(2, plan2["lock_indices"])

    def test_global_optimizer_all_satisfied(self):
        # Test when all 4 pieces already have the target
        gear_set = {
            "head": GearState([LineState(attribute="elemental_damage", tier=11)]),
            "torso": GearState([LineState(attribute="elemental_damage", tier=12)]),
            "arms": GearState([LineState(attribute="elemental_damage", tier=11)]),
            "legs": GearState([LineState(attribute="elemental_damage", tier=15)])
        }
        optimizer = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 4},
            min_tiers={"elemental_damage": 11},
            lock_mode="key"
        )
        action = optimizer.compute_next_best_action()
        self.assertEqual(action["status"], "completed")

    def test_global_optimizer_recommendation(self):
        # Head is empty, Torso has ele, Arms has ele, Legs has ele
        # Target: 4 elemental
        gear_set = {
            "head": GearState([LineState(attribute="def", tier=3)]),
            "torso": GearState([LineState(attribute="elemental_damage", tier=12)]),
            "arms": GearState([LineState(attribute="elemental_damage", tier=11)]),
            "legs": GearState([LineState(attribute="elemental_damage", tier=15)])
        }
        optimizer = OverloadOptimizer(
            gear_set=gear_set,
            target_counts={"elemental_damage": 4},
            min_tiers={"elemental_damage": 11},
            lock_mode="key"
        )
        action = optimizer.compute_next_best_action()
        self.assertEqual(action["status"], "ready")
        # Should recommend rolling head
        self.assertEqual(action["recommended_piece"], "head")
        self.assertEqual(action["action_type"], "change_effects")
        self.assertIn("头部", action["rationale"])

    def test_templates_load(self):
        self.assertGreater(len(TARGET_TEMPLATES), 5)
        ele_atk_ammo = get_template_by_id("ele_atk_ammo")
        self.assertEqual(ele_atk_ammo["name"], "优越 + 攻击 + 装弹")
        self.assertEqual(ele_atk_ammo["targets"]["elemental_damage"], 4)
        self.assertEqual(ele_atk_ammo["targets"]["atk"], 4)
        self.assertEqual(ele_atk_ammo["targets"]["max_ammo"], 3)


if __name__ == "__main__":
    unittest.main()
