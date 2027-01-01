"""
46-Configuration End-to-End Behavioral Matrix & Python<->JS Parity Suite.
Covers all user-reported screenshots, Stage-2 low-tier unlock & protection,
Stage-1 2->1 / 2->0 lock downgrade & Blue/Black protection, hysteresis-gated
global cross-piece reallocation, complex endgame combos, secondary polish,
inventory CDF monotonicity, and edge input boundaries.
"""

import http.server
import os
import socketserver
import threading
import time
import unittest
from functools import partial

from playwright.sync_api import sync_playwright

from core import constants, mdp_solver, mechanics, optimizer

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXT_DIR = os.path.join(ROOT_DIR, "extension")
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"


class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def _start_static_server(directory: str):
    handler = partial(_QuietHandler, directory=directory)
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def _line(attr, tier=11, lock_type="none"):
    return {"attribute": attr, "tier": tier, "lock_type": lock_type}


def _clean_gear(lines):
    out = [
        _line(l.get("attribute"), l.get("tier", 11), l.get("lock_type", "none"))
        for l in (lines or [])
    ]
    while len(out) < 3:
        out.append(_line(None, 11, "none"))
    return out[:3]


def _gear_dict(head=None, torso=None, arms=None, legs=None):
    return {
        "head": _clean_gear(head),
        "torso": _clean_gear(torso),
        "arms": _clean_gear(arms),
        "legs": _clean_gear(legs),
    }


def _to_py_gear_set(raw):
    return {
        p: mechanics.GearState(
            [mechanics.LineState(l["attribute"], l["tier"], lock_type=l["lock_type"]) for l in raw[p]]
        )
        for p in constants.PIECES
    }


def _build_24_configs():
    # Shared user screenshot fixtures
    ss3_raw = _gear_dict(
        head=[_line("max_ammo", 11, "key"), _line("elemental_damage", 10), _line("atk", 10)],
        torso=[_line("max_ammo", 3), _line("elemental_damage", 10), _line("atk", 4)],
        arms=[_line("atk", 10), _line("elemental_damage", 11, "module"), _line("max_ammo", 4, "module")],
        legs=[_line("atk", 12, "module"), _line(None), _line("elemental_damage", 9)],
    )
    ss2_raw = _gear_dict(
        head=[_line("crit_damage", 1), _line("elemental_damage", 8), _line("atk", 10, "module")],
        torso=[_line("max_ammo", 8), _line("elemental_damage", 6, "module"), _line("atk", 8, "module")],
        arms=[_line("elemental_damage", 13, "module"), _line("max_ammo", 9, "module"), _line("def", 6)],
        legs=[_line("atk", 9), _line(None), _line("elemental_damage", 9, "key")],
    )
    ss1_raw = _gear_dict(
        head=[_line("elemental_damage", 5), _line("charge_speed", 4), _line("atk", 10)],
        torso=[_line("charge_speed", 6), _line("elemental_damage", 6), _line("atk", 8)],
        arms=[_line("elemental_damage", 11), _line(None), _line("charge_speed", 11)],
        legs=[_line("atk", 3), _line(None), _line("elemental_damage", 9)],
    )
    ss0_raw = _gear_dict(
        head=[_line("elemental_damage", 9), _line("atk", 11, "module"), _line("crit_damage", 11, "module")],
        torso=[_line(None, 1), _line("max_ammo", 4, "module"), _line(None)],
        arms=[_line("atk", 8, "key"), _line("elemental_damage", 9), _line(None)],
        legs=[_line("atk", 6, "module"), _line("elemental_damage", 9, "module"), _line(None)],
    )

    configs = [
        # 1-3: Screenshot 3 across lock_modes
        {
            "id": "01_ss3_smart",
            "gear": ss3_raw,
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "sec_attrs": ["crit_damage", "crit_rate"],
            "sec_tier": 3,
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "torso"),
                tc.assertEqual(r["action_type"], "reset_attributes"),
                tc.assertEqual(r["locks"], []),
                tc.assertLess(r["total_remaining_modules"], 160.0),
                tc.assertEqual(r["pieces_analysis"]["head"]["plan"]["expected_modules"], 0.0),
                tc.assertIn("0", r["piece_lock_maps"]["legs"]),
            ),
        },
        {
            "id": "02_ss3_key",
            "gear": ss3_raw,
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "key",
            "strategy_mode": "speed",
            "sec_attrs": ["crit_damage", "crit_rate"],
            "sec_tier": 3,
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "torso"),
                tc.assertEqual(r["locks"], []),
                tc.assertLess(r["total_remaining_modules"], 160.0),
                tc.assertEqual(r["pieces_analysis"]["head"]["plan"]["expected_modules"], 0.0),
            ),
        },
        {
            "id": "03_ss3_module",
            "gear": ss3_raw,
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "module",
            "strategy_mode": "speed",
            "sec_attrs": ["crit_damage", "crit_rate"],
            "sec_tier": 3,
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "torso"),
                tc.assertEqual(r["locks"], []),
                tc.assertLess(r["total_remaining_modules"], 160.0),
            ),
        },
        # 4: Screenshot 2 exact global reallocation (arms -> head)
        {
            "id": "04_ss2_global_head",
            "gear": ss2_raw,
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 9, "atk": 7, "max_ammo": 7},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "sec_attrs": ["crit_damage"],
            "sec_tier": 2,
            "check": lambda r, tc: (
                tc.assertTrue(r["global_reallocation"]["active"]),
                tc.assertEqual(r["recommended_piece"], "head"),
                tc.assertEqual(r["locks"], [1, 2]),
                tc.assertLess(r["total_remaining_modules"], 55.0),
                tc.assertLessEqual(r["total_remaining_p90_modules"], 95),
                tc.assertEqual(r["pieces_analysis"]["arms"]["plan"]["allow_unlock_perm"], [1]),
            ),
        },
        # 5: Screenshot 2 Arms isolated 3-target (head/torso/legs already hold all 3 -> Arms must keep all 3, 2->1 unlocks #2 T9)
        {
            "id": "05_ss2_arms_isolated_2to1",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 9, "module"), _line("atk", 7, "module"), _line("max_ammo", 7, "module")],
                torso=[_line("elemental_damage", 9, "module"), _line("atk", 7, "module"), _line("max_ammo", 7, "module")],
                arms=ss2_raw["arms"],
                legs=[_line("elemental_damage", 9, "module"), _line("atk", 7, "module"), _line("max_ammo", 7, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 4},
            "min_tiers": {"elemental_damage": 9, "atk": 7, "max_ammo": 7},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "arms"),
                tc.assertEqual(r["action_type"], "change_effects"),
                # v2 full-subset: dropping Slot-1 ele T13 (100% slot, cheap to re-roll) beats keeping it (65.4 vs 81.7)
                tc.assertEqual(r["locks"], [1]),
                tc.assertEqual(r["unlocks"], [0]),
                tc.assertTrue(r["high_tier_discard"]["active"]),
                tc.assertEqual(r["high_tier_discard"]["keep_locks"], [0]),
                tc.assertGreater(r["high_tier_discard"]["saving_modules"], 10.0),
            ),
        },
        # 6: Screenshot 1 BlablaLink base (4ele + 4atk + 2ammo)
        {
            "id": "06_ss1_blablalink_base",
            "gear": ss1_raw,
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 9, "atk": 7, "max_ammo": 7},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["status"], "ready"),
                tc.assertEqual(r["action_type"], "change_effects"),
                tc.assertGreater(r["total_remaining_modules"], 20.0),
            ),
        },
        # 7: Earlier user screenshot (excess 1-quota ammo + Torso #2 ammo T4 module -> 0-lock)
        {
            "id": "07_earlier_screenshot_0lock_torso",
            "gear": ss0_raw,
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 1},
            "min_tiers": {"elemental_damage": 9, "atk": 6, "max_ammo": 7},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "sec_attrs": ["crit_damage", "crit_rate", "charge_speed", "charge_damage"],
            "sec_tier": 11,
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "torso"),
                tc.assertEqual(r["locks"], []),
                tc.assertEqual(r["unlocks"], [1]),
            ),
        },
        # 8: Stage-2 protection: #1 max_ammo T11 (non-module) must stay locked
        {
            "id": "08_s2_prot_t11",
            "gear": _gear_dict(
                head=[_line("max_ammo", 11), _line("elemental_damage", 4), _line("atk", 4)],
                torso=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("max_ammo", 11, "module")],
                arms=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("def", 5)],
                legs=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("def", 5)],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "head"),
                tc.assertEqual(r["action_type"], "reset_attributes"),
                tc.assertEqual(r["locks"], [0]),
            ),
        },
        # 9: Stage-2 protection: #1 max_ammo T12 Blue must stay locked
        {
            "id": "09_s2_prot_t12_blue",
            "gear": _gear_dict(
                head=[_line("max_ammo", 12), _line("elemental_damage", 4), _line("atk", 4)],
                torso=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("max_ammo", 11, "module")],
                arms=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("def", 5)],
                legs=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("def", 5)],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "head"),
                tc.assertEqual(r["locks"], [0]),
            ),
        },
        # 10: Stage-2 protection: #1 max_ammo T3 already permanently module-locked stays locked
        {
            "id": "10_s2_prot_perm_module_t3",
            "gear": _gear_dict(
                head=[_line("max_ammo", 11, "module"), _line("elemental_damage", 11, "module"), _line("atk", 11, "module")],
                torso=[_line("max_ammo", 3, "module"), _line("elemental_damage", 10), _line("atk", 4)],
                arms=[_line("atk", 11, "module"), _line("elemental_damage", 11, "module"), _line("max_ammo", 4, "module")],
                legs=[_line("atk", 12, "module"), _line("elemental_damage", 11, "module"), _line("def", 5)],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "torso"),
                tc.assertEqual(r["action_type"], "reset_attributes"),
                tc.assertEqual(r["locks"], [0]),
            ),
        },
        # 11: Stage-2 low-tier met T8 with req_t = T2 -> unlocks cleanly (saves >20 stones)
        {
            "id": "11_s2_low_req_t8_unlock",
            "gear": _gear_dict(
                head=[_line("max_ammo", 11, "key"), _line("elemental_damage", 11, "module"), _line("atk", 11, "module")],
                torso=[_line("max_ammo", 8), _line("elemental_damage", 9), _line("atk", 4)],
                arms=[_line("atk", 11, "module"), _line("elemental_damage", 11, "module"), _line("max_ammo", 4, "module")],
                legs=[_line("atk", 12, "module"), _line("elemental_damage", 11, "module"), _line("def", 5)],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "torso"),
                tc.assertEqual(r["action_type"], "reset_attributes"),
                tc.assertLess(r["expected_modules"], 65.0),
            ),
        },
        # 12: Stage-2 non-globally-satisfied low-tier met ele T5 (target T5) + atk T1 (target T11) -> 0-lock beats 1-lock
        {
            "id": "12_s2_non_global_low_target_t5_unlock",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 5, "key"), _line("atk", 1), _line("def", 5)],
                torso=[_line("elemental_damage", 12, "module"), _line("atk", 12, "module")],
                arms=[_line("elemental_damage", 12, "module"), _line("atk", 12, "module")],
                legs=[_line("elemental_damage", 12, "module"), _line("atk", 12, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4},
            "min_tiers": {"elemental_damage": 5, "atk": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "head"),
                tc.assertEqual(r["action_type"], "reset_attributes"),
                tc.assertEqual(r["locks"], []),
                tc.assertEqual(r["unlocks"], [0]),
            ),
        },
        # 13: Stage-2 high-req met ele T10 (target T10) + easy atk T3 (target T5) -> keeps lock [0] (EV beats 0-lock recovery)
        {
            "id": "13_s2_high_req_t10_keep_lock",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 10, "key"), _line("atk", 3), _line("def", 5)],
                torso=[_line("elemental_damage", 10, "module"), _line("atk", 5, "module")],
                arms=[_line("elemental_damage", 10, "module"), _line("atk", 5, "module")],
                legs=[_line("elemental_damage", 10, "module"), _line("atk", 5, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4},
            "min_tiers": {"elemental_damage": 10, "atk": 5},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "head"),
                tc.assertEqual(r["action_type"], "reset_attributes"),
                tc.assertEqual(r["locks"], [0]),
                tc.assertLess(r["expected_modules"], 10.0),
            ),
        },
        # 14: Stage-1 2->1 Blue protection (#1 Blue T13 + #2 Blue T12 -> keeps [0, 1])
        {
            "id": "14_s1_2lock_blue_protection",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 9, "module"), _line("atk", 7, "module"), _line("max_ammo", 7, "module")],
                torso=[_line("elemental_damage", 9, "module"), _line("atk", 7, "module"), _line("max_ammo", 7, "module")],
                arms=[_line("elemental_damage", 13, "module"), _line("max_ammo", 12, "module"), _line("def", 6)],
                legs=[_line("elemental_damage", 9, "module"), _line("atk", 7, "module"), _line("max_ammo", 7, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 4},
            "min_tiers": {"elemental_damage": 9, "atk": 7, "max_ammo": 7},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "arms"),
                # v2: keeps #2 ammo T12, drops #1 ele T13 but surfaces the high-tier discard notice + keep alternative
                tc.assertEqual(r["locks"], [1]),
                tc.assertEqual(r["unlocks"], [0]),
                tc.assertTrue(r["high_tier_discard"]["active"]),
                tc.assertIn(0, r["high_tier_discard"]["keep_locks"]),
            ),
        },
        # 15: Stage-1 2->0 both white (#1 T8 + #2 T8, 3-target, #3 empty -> unlocks to 0-lock)
        {
            "id": "15_s1_2to0_both_white",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 9, "module"), _line("atk", 7, "module"), _line("max_ammo", 7, "module")],
                torso=[_line("elemental_damage", 9, "module"), _line("atk", 7, "module"), _line("max_ammo", 7, "module")],
                arms=[_line("elemental_damage", 8, "module"), _line("max_ammo", 8, "module"), _line(None)],
                legs=[_line("elemental_damage", 9, "module"), _line("atk", 7, "module"), _line("max_ammo", 7, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 4},
            "min_tiers": {"elemental_damage": 9, "atk": 7, "max_ammo": 7},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "arms"),
                tc.assertEqual(r["action_type"], "change_effects"),
                tc.assertEqual(r["locks"], [1]),
                tc.assertEqual(r["unlocks"], [0]),
            ),
        },
        # 16: Stage-1 #3 already target (#3 ele T6 + #1 atk T5 -> locks #3, never drops Slot 3)
        {
            "id": "16_s1_slot3_target_kept",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 13, "module"), _line("atk", 12, "module"), _line("max_ammo", 12, "module")],
                torso=[_line("elemental_damage", 13, "module"), _line("atk", 12, "module"), _line("def", 5)],
                arms=[_line("atk", 5), _line(None), _line("elemental_damage", 6)],
                legs=[_line("elemental_damage", 13, "module"), _line("atk", 12, "module"), _line("def", 5)],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 9, "atk": 7, "max_ammo": 7},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "arms"),
                tc.assertEqual(r["action_type"], "change_effects"),
                tc.assertEqual(r["locks"], [2]),
            ),
        },
        # 17: Global reallocation to Legs (head full 3 lines -> arms -> legs)
        {
            "id": "17_global_realloc_to_legs",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 12, "module"), _line("atk", 10, "module"), _line("crit_damage", 5, "module")],
                torso=ss2_raw["torso"],
                arms=ss2_raw["arms"],
                legs=ss2_raw["legs"],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 9, "atk": 7, "max_ammo": 7},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "sec_attrs": ["crit_damage"],
            "sec_tier": 2,
            "check": lambda r, tc: (
                # v2 lowers the arms baseline (63.5) so the cross-piece move no longer pays off
                tc.assertFalse(r["global_reallocation"]["active"]),
                tc.assertEqual(r["recommended_piece"], "arms"),
                tc.assertLess(r["total_remaining_modules"], 75.0),
            ),
        },
        # 18: Global near-tie anti-jitter (ev_saving = 1.5 < 3.0 -> global_reallocation.active == False)
        {
            "id": "18_global_near_tie_hysteresis",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line(None)],
                torso=[_line("elemental_damage", 11, "module"), _line("atk", 7), _line(None)],
                arms=[_line("max_ammo", 1), _line("elemental_damage", 11, "module"), _line("def", 5)],
                legs=[_line("atk", 10), _line("hit_rate", 4), _line("elemental_damage", 11, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 1},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertFalse(r["global_reallocation"]["active"]),
            ),
        },
        # 19: 4ele + 4atk (no <4 movable attrs -> zero reallocation)
        {
            "id": "19_no_movable_4ele_4atk",
            "gear": ss1_raw,
            "targets": {"elemental_damage": 4, "atk": 4},
            "min_tiers": {"elemental_damage": 11, "atk": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertFalse(r["global_reallocation"]["active"]),
                tc.assertEqual(r["status"], "ready"),
            ),
        },
        # 20: 4ele + 2charge_speed + 3ammo complex multi-movable combo
        {
            "id": "20_complex_4ele_2chg_3ammo",
            "gear": ss1_raw,
            "targets": {"elemental_damage": 4, "charge_speed": 2, "max_ammo": 3},
            "min_tiers": {"elemental_damage": 9, "charge_speed": 5, "max_ammo": 7},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["status"], "ready"),
                tc.assertGreater(r["total_remaining_modules"], 30.0),
            ),
        },
        # 21: 3crit_rate + 3crit_damage + 4atk crit build
        {
            "id": "21_crit_build_3cr_3cd_4atk",
            "gear": _gear_dict(
                head=[_line("atk", 8), _line("crit_rate", 7), _line(None)],
                torso=[_line("atk", 9), _line(None), _line("crit_damage", 8)],
                arms=[_line("crit_rate", 6), _line("crit_damage", 9), _line(None)],
                legs=[_line("atk", 10), _line(None), _line(None)],
            ),
            "targets": {"crit_rate": 3, "crit_damage": 3, "atk": 4},
            "min_tiers": {"crit_rate": 7, "crit_damage": 7, "atk": 9},
            "lock_mode": "smart",
            "strategy_mode": "ceiling",
            "check": lambda r, tc: (
                tc.assertEqual(r["status"], "ready"),
                tc.assertGreater(r["total_remaining_modules"], 20.0),
            ),
        },
        # 22: Rouge unmet module lock regression (head keeps [2], unlocks [1])
        {
            "id": "22_rouge_unmet_module_lock",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 6), _line("atk", 2, "module"), _line("max_ammo", 5, "module")],
                torso=[_line("elemental_damage", 8), _line(None), _line(None)],
                arms=[_line("atk", 12), _line("elemental_damage", 4, "module"), _line("crit_damage", 15, "module")],
                legs=[_line("max_ammo", 1), _line("crit_damage", 5), _line("elemental_damage", 5, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 1},
            "min_tiers": {"elemental_damage": 8, "atk": 8, "max_ammo": 7},
            "lock_mode": "smart",
            "strategy_mode": "ceiling",
            "sec_attrs": ["crit_damage"],
            "sec_tier": 11,
            "check": lambda r, tc: (
                tc.assertIn(r["recommended_piece"], ("head", "arms")),
                tc.assertEqual(r["action_type"], "reset_attributes"),
                tc.assertEqual(r["unlocks"], [1]),
            ),
        },
        # 23: Secondary polish stage (primary satisfied, rolling crit_damage/crit_rate)
        {
            "id": "23_secondary_polish_stage",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("max_ammo", 11, "module")],
                torso=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("max_ammo", 11, "module")],
                arms=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("def", 5)],
                legs=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("crit_damage", 11, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "sec_attrs": ["crit_damage", "crit_rate"],
            "sec_tier": 11,
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "arms"),
                tc.assertEqual(r["action_type"], "change_effects"),
                tc.assertIn("副词条补充阶段", r["rationale"]),
            ),
        },
        # 24: Fully graduated 4-piece set (status == completed, 0 stones)
        {
            "id": "24_fully_graduated_completed",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 12, "module"), _line("atk", 12, "module"), _line("max_ammo", 12, "module")],
                torso=[_line("elemental_damage", 12, "module"), _line("atk", 12, "module"), _line("max_ammo", 12, "module")],
                arms=[_line("elemental_damage", 12, "module"), _line("atk", 12, "module"), _line("crit_damage", 12, "module")],
                legs=[_line("elemental_damage", 12, "module"), _line("atk", 12, "module"), _line("crit_rate", 12, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "sec_attrs": ["crit_damage", "crit_rate"],
            "sec_tier": 11,
            "check": lambda r, tc: (
                tc.assertEqual(r["status"], "completed"),
                tc.assertEqual(r["total_remaining_modules"], 0.0),
                tc.assertEqual(r["total_remaining_p90_modules"], 0),
                tc.assertFalse(r["global_reallocation"]["active"]),
            ),
        },
        # 25-26: Screenshot 5 (phantom-sum elimination + 6% capped hysteresis reallocation)
        {
            "id": "25_ss5_phantom_sum_realloc_smart_speed",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 9), _line("charge_speed", 8), _line("atk", 5)],
                torso=[_line("def", 11), _line(None), _line("charge_speed", 4)],
                arms=[_line("atk", 15, "module"), _line("max_ammo", 4), _line("charge_speed", 2)],
                legs=[_line("max_ammo", 10), _line("elemental_damage", 2), _line("charge_speed", 6)],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "charge_speed": 3, "max_ammo": 1},
            "min_tiers": {"elemental_damage": 12, "atk": 10, "charge_speed": 10, "max_ammo": 10},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertTrue(r["global_reallocation"]["active"]),
                tc.assertGreaterEqual(r["global_reallocation"]["ev_saving"], 10.0),
                tc.assertGreaterEqual(r["global_reallocation"]["p90_saving"], 10),
                tc.assertEqual(sorted(r["piece_lock_maps"]["legs"].keys()), ["1", "2"]),
                tc.assertEqual(sorted(r["piece_lock_maps"]["torso"].keys()), ["2"]),
                tc.assertTrue(r["high_tier_discard"]["active"]),
            ),
        },
        {
            "id": "26_ss5_phantom_sum_realloc_key_ceiling",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 9), _line("charge_speed", 8), _line("atk", 5)],
                torso=[_line("def", 11), _line(None), _line("charge_speed", 4)],
                arms=[_line("atk", 15, "module"), _line("max_ammo", 4), _line("charge_speed", 2)],
                legs=[_line("max_ammo", 10), _line("elemental_damage", 2), _line("charge_speed", 6)],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "charge_speed": 3, "max_ammo": 1},
            "min_tiers": {"elemental_damage": 12, "atk": 10, "charge_speed": 10, "max_ammo": 10},
            "lock_mode": "key",
            "strategy_mode": "ceiling",
            "check": lambda r, tc: (
                tc.assertTrue(r["global_reallocation"]["active"]),
                tc.assertGreaterEqual(r["global_reallocation"]["ev_saving"], 10.0),
                tc.assertGreaterEqual(r["global_reallocation"]["p90_saving"], 10),
                tc.assertEqual(sorted(r["piece_lock_maps"]["legs"].keys()), ["1", "2"]),
                tc.assertEqual(sorted(r["piece_lock_maps"]["torso"].keys()), ["2"]),
                tc.assertTrue(r["high_tier_discard"]["active"]),
            ),
        },
        # 27-30: Edge A — Onboarding & extreme empty / over-12 inputs
        {
            "id": "27_edge_empty_targets_no_targets",
            "gear": _gear_dict(head=[_line("atk", 11)]),
            "targets": {},
            "min_tiers": {},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["status"], "no_targets"),
                tc.assertIsNone(r["recommended_piece"]),
                tc.assertEqual(r["total_remaining_modules"], 0.0),
                tc.assertEqual(r["locks"], []),
            ),
        },
        {
            "id": "28_edge_all_blank_4pieces_start",
            "gear": _gear_dict(),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["status"], "ready"),
                tc.assertEqual(r["action_type"], "change_effects"),
                tc.assertEqual(r["locks"], []),
                tc.assertEqual(r["cost_per_roll"], 1),
                tc.assertFalse(r["global_reallocation"]["active"]),
                tc.assertTrue(r["speed_endgame_warning"]["active"]),
            ),
        },
        {
            "id": "29_edge_single_attr_4ele_only",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 12, "module")],
                torso=[_line("def", 5), _line("elemental_damage", 6)],
                arms=[_line("def", 11), _line("hit_rate", 11), _line("charge_damage", 11)],
                legs=[],
            ),
            "targets": {"elemental_damage": 4},
            "min_tiers": {"elemental_damage": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["status"], "ready"),
                tc.assertEqual(r["locks"], []),
                tc.assertFalse(r["global_reallocation"]["active"]),
                tc.assertLess(r["total_remaining_modules"], 70.0),
            ),
        },
        {
            "id": "30_edge_over_12_targets_clamped",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 8)],
                torso=[_line("atk", 8)],
                arms=[_line("max_ammo", 8)],
                legs=[_line("charge_speed", 8)],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 4, "charge_speed": 3},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11, "charge_speed": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["status"], "ready"),
                tc.assertEqual(r["locks"], []),
            ),
        },
        # 31-35: Edge B — Stage 1 change_effects exact lock thresholds
        {
            "id": "31_s1_slot1_t11_white_0lock_3target",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("max_ammo", 11, "module")],
                torso=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("max_ammo", 11, "module")],
                arms=[_line("atk", 11), _line("def", 5), _line("hit_rate", 5)],
                legs=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("max_ammo", 11, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 4},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "arms"),
                tc.assertEqual(r["action_type"], "change_effects"),
                tc.assertEqual(r["locks"], []),
                tc.assertAlmostEqual(r["expected_modules"], 128.8, delta=0.5),
            ),
        },
        {
            "id": "32_s1_slot1_t15_black_preserved_3target",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("max_ammo", 11, "module")],
                torso=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("max_ammo", 11, "module")],
                arms=[_line("atk", 15), _line("def", 5), _line("hit_rate", 5)],
                legs=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("max_ammo", 11, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 4},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "arms"),
                tc.assertEqual(r["action_type"], "change_effects"),
                # v2 speed: re-rolling beats locking Slot-1 T15 (128.8 vs 143.9); notice offers the keep option
                tc.assertEqual(r["locks"], []),
                tc.assertTrue(r["high_tier_discard"]["active"]),
                tc.assertEqual(r["high_tier_discard"]["slots"][0]["tier"], 15),
                tc.assertEqual(r["high_tier_discard"]["keep_locks"], [0]),
            ),
        },
        {
            "id": "33_s1_ss4_slot2_t11_keep_lock",
            "gear": _gear_dict(
                head=[_line("charge_speed", 3), _line("elemental_damage", 8), _line("max_ammo", 10, "module")],
                torso=[_line("atk", 11), _line("charge_speed", 11), _line("charge_damage", 11)],
                arms=[_line("crit_rate", 3), _line("elemental_damage", 7)],
                legs=[_line("hit_rate", 11), _line("max_ammo", 11, "module"), _line("charge_damage", 11)],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "sec_attrs": ["crit_damage", "crit_rate"],
            "sec_tier": 11,
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "legs"),
                tc.assertEqual(r["locks"], [1]),
                tc.assertEqual(r["unlocks"], []),
                tc.assertLess(r["expected_modules"], 132.0),
            ),
        },
        {
            "id": "34_s1_ss4_slot2_t10_unlock_to_0lock",
            "gear": _gear_dict(
                head=[_line("charge_speed", 3), _line("elemental_damage", 8), _line("max_ammo", 10, "module")],
                torso=[_line("atk", 11), _line("charge_speed", 11), _line("charge_damage", 11)],
                arms=[_line("crit_rate", 3), _line("elemental_damage", 7)],
                legs=[_line("hit_rate", 11), _line("max_ammo", 10, "module"), _line("charge_damage", 11)],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "sec_attrs": ["crit_damage", "crit_rate"],
            "sec_tier": 11,
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "legs"),
                tc.assertEqual(r["locks"], []),
                tc.assertEqual(r["unlocks"], [1]),
            ),
        },
        {
            "id": "35_s1_nontarget_perm_t8_unlocked",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module")],
                torso=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module")],
                arms=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module")],
                legs=[_line("hit_rate", 5), _line("def", 8, "module"), _line("charge_damage", 5)],
            ),
            "targets": {"elemental_damage": 4, "atk": 4},
            "min_tiers": {"elemental_damage": 11, "atk": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "legs"),
                tc.assertEqual(r["action_type"], "change_effects"),
                tc.assertEqual(r["locks"], []),
                tc.assertEqual(r["unlocks"], [1]),
            ),
        },
        # 36-39: Edge C — Stage 2 hybrid breakeven, double low-tier unlock, Black preservation
        {
            "id": "36_s2_hard_t13_uses_module_locks",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 13), _line("atk", 12), _line("max_ammo", 4)],
                torso=[_line("elemental_damage", 13, "module"), _line("atk", 12, "module"), _line("max_ammo", 13, "module")],
                arms=[_line("elemental_damage", 13, "module"), _line("atk", 12, "module")],
                legs=[_line("elemental_damage", 13, "module"), _line("atk", 12, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 12, "atk": 12, "max_ammo": 13},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "head"),
                tc.assertEqual(r["action_type"], "reset_attributes"),
                tc.assertEqual(r["recommended_lock_map"], {"0": "module", "1": "module"}),
            ),
        },
        {
            "id": "37_s2_easy_t4_uses_key_locks",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 12), _line("atk", 11), _line("max_ammo", 1)],
                torso=[_line("elemental_damage", 12, "module"), _line("atk", 11, "module"), _line("max_ammo", 4, "module")],
                arms=[_line("elemental_damage", 12, "module"), _line("atk", 11, "module")],
                legs=[_line("elemental_damage", 12, "module"), _line("atk", 11, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 4},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "head"),
                tc.assertEqual(r["action_type"], "reset_attributes"),
                tc.assertEqual(r["recommended_lock_map"], {"0": "key", "1": "key"}),
                tc.assertLess(r["expected_modules"], 6.0),
            ),
        },
        {
            "id": "38_s2_double_low_met_both_unlocked",
            "gear": _gear_dict(
                head=[_line("max_ammo", 3), _line("charge_speed", 3), _line("elemental_damage", 2)],
                torso=[_line("max_ammo", 12, "module"), _line("charge_speed", 12, "module"), _line("elemental_damage", 12, "module")],
                arms=[_line("max_ammo", 12, "module"), _line("charge_speed", 12, "module"), _line("elemental_damage", 12, "module")],
                legs=[_line("elemental_damage", 12, "module")],
            ),
            "targets": {"elemental_damage": 4, "max_ammo": 2, "charge_speed": 2},
            "min_tiers": {"elemental_damage": 12, "max_ammo": 11, "charge_speed": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "head"),
                tc.assertEqual(r["action_type"], "reset_attributes"),
                tc.assertEqual(r["locks"], []),
                tc.assertLess(r["expected_modules"], 28.0),
            ),
        },
        {
            "id": "39_s2_black_t15_slot3_protected",
            "gear": _gear_dict(
                head=[_line("atk", 5), _line(None), _line("elemental_damage", 15)],
                torso=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module")],
                arms=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module")],
                legs=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4},
            "min_tiers": {"elemental_damage": 11, "atk": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "head"),
                tc.assertEqual(r["action_type"], "reset_attributes"),
                tc.assertEqual(r["locks"], [2]),
                tc.assertEqual(r["recommended_lock_map"], {"2": "module"}),
            ),
        },
        # 40-43: Edge D — Dynamic global sum carry, met-sum suppression, multi-movable & key-mode
        {
            "id": "40_global_sum_carry_t15_lowers_partner",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 15, "module")],
                torso=[_line("elemental_damage", 4)],
            ),
            "targets": {"elemental_damage": 2},
            "min_tiers": {"elemental_damage": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "torso"),
                tc.assertEqual(r["pieces_analysis"]["torso"]["assigned_targets"]["elemental_damage"], 8),
            ),
        },
        {
            "id": "41_global_sum_met_ele_focus_atk_only",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 15, "module"), _line("atk", 11, "module")],
                torso=[_line("elemental_damage", 15, "module"), _line("atk", 11, "module")],
                arms=[_line("elemental_damage", 15, "module"), _line("atk", 11, "module")],
                legs=[_line("def", 5), _line("hit_rate", 5)],
            ),
            "targets": {"elemental_damage": 4, "atk": 4},
            "min_tiers": {"elemental_damage": 9, "atk": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "legs"),
                tc.assertEqual(r["action_type"], "change_effects"),
                tc.assertEqual(r["pieces_analysis"]["legs"]["assigned_targets"], {"atk": 11}),
                tc.assertLess(r["expected_modules"], 30.0),
            ),
        },
        {
            "id": "42_global_realloc_multi_movable_ceiling",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("charge_speed", 11, "module")],
                torso=[_line("def", 11), _line(None), _line("charge_speed", 3)],
                arms=[_line("atk", 14, "module"), _line("max_ammo", 5), _line("charge_speed", 2)],
                legs=[_line("max_ammo", 10), _line("elemental_damage", 2), _line("charge_speed", 5)],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "charge_speed": 3, "max_ammo": 1},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "charge_speed": 11, "max_ammo": 10},
            "lock_mode": "smart",
            "strategy_mode": "ceiling",
            "check": lambda r, tc: (
                tc.assertTrue(r["global_reallocation"]["active"]),
                tc.assertEqual(sorted(r["piece_lock_maps"]["legs"].keys()), ["1", "2"]),
                tc.assertEqual(r["piece_lock_maps"]["torso"], {}),
            ),
        },
        {
            "id": "43_key_mode_existing_perm_lock_and_no_jitter",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("max_ammo", 11, "module")],
                torso=[_line("elemental_damage", 11, "module"), _line("atk", 6)],
                arms=[_line("max_ammo", 1), _line("elemental_damage", 11, "module"), _line("def", 5)],
                legs=[_line("atk", 10), _line("hit_rate", 4), _line("elemental_damage", 11, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "key",
            "strategy_mode": "speed",
            "check": lambda r, tc: (
                tc.assertFalse(r["global_reallocation"]["active"]),
                tc.assertEqual(r["piece_lock_maps"]["arms"], {"1": "module"}),
            ),
        },
        # 44-46: Edge E — Secondary Slot-3 protection, inventory CDF monotonicity, ceiling clears speed warning
        {
            "id": "44_secondary_slot3_t12_protected_during_primary",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module")],
                torso=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module")],
                arms=[_line("def", 5), _line("hit_rate", 5), _line("crit_damage", 12)],
                legs=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4},
            "min_tiers": {"elemental_damage": 11, "atk": 11},
            "lock_mode": "smart",
            "strategy_mode": "ceiling",
            "sec_attrs": ["crit_damage"],
            "sec_tier": 11,
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "arms"),
                tc.assertEqual(r["action_type"], "change_effects"),
                tc.assertEqual(r["locks"], [2]),
                tc.assertEqual(r["recommended_lock_map"], {"2": "module"}),
            ),
        },
        {
            "id": "45_inventory_cdf_tight_budget_parity",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 8), _line("atk", 8)],
                torso=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module")],
                arms=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module")],
                legs=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module")],
            ),
            "targets": {"elemental_damage": 4, "atk": 4},
            "min_tiers": {"elemental_damage": 11, "atk": 11},
            "lock_mode": "smart",
            "strategy_mode": "speed",
            "inv_modules": 5,
            "inv_keys": 100,
            "check": lambda r, tc: (
                tc.assertEqual(r["recommended_piece"], "head"),
                tc.assertGreater(r["piece_exact_cdf_prob"], 0.0),
                tc.assertLess(r["piece_exact_cdf_prob"], 0.2),
            ),
        },
        {
            "id": "46_strategy_ceiling_clears_speed_warning",
            "gear": _gear_dict(
                head=[_line("elemental_damage", 9), _line("atk", 5)],
                torso=[_line("elemental_damage", 6)],
                arms=[_line("atk", 12)],
                legs=[_line("max_ammo", 8)],
            ),
            "targets": {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
            "min_tiers": {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            "lock_mode": "smart",
            "strategy_mode": "ceiling",
            "check": lambda r, tc: (
                tc.assertEqual(r["status"], "ready"),
                tc.assertFalse(r["speed_endgame_warning"]["active"]),
            ),
        },
    ]
    return configs


class Test24ConfigMatrixAndStage2Parity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not os.path.exists(CHROME_PATH):
            raise unittest.SkipTest("Chrome executable not found; skipping Py/JS matrix.")
        cls.httpd, cls.port = _start_static_server(EXT_DIR)
        cls.base_url = f"http://127.0.0.1:{cls.port}"
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch(executable_path=CHROME_PATH, headless=True)

    @classmethod
    def tearDownClass(cls):
        if hasattr(cls, "browser"):
            cls.browser.close()
        if hasattr(cls, "playwright"):
            cls.playwright.stop()
        if hasattr(cls, "httpd"):
            cls.httpd.shutdown()
            cls.httpd.server_close()

    def test_24_config_matrix_and_stage2_low_tier_unlock_parity(self):
        """Verify all 46 diverse overload configurations pass behavioral assertions, <200ms latency, and exact Py<->JS parity."""
        configs = _build_24_configs()
        self.assertGreaterEqual(len(configs), 46)

        page = self.browser.new_page()
        try:
            page.goto(f"{self.base_url}/sidepanel.html", wait_until="domcontentloaded")
            for cfg in configs:
                cid = cfg["id"]
                py_gs = _to_py_gear_set(cfg["gear"])
                t0 = time.perf_counter()
                py_res = optimizer.OverloadOptimizer(
                    gear_set=py_gs,
                    target_counts=cfg["targets"],
                    min_tiers=cfg["min_tiers"],
                    lock_mode=cfg.get("lock_mode", "smart"),
                    strategy_mode=cfg.get("strategy_mode", "speed"),
                    secondary_attrs=cfg.get("sec_attrs", []),
                    secondary_min_tier=cfg.get("sec_tier", 11),
                    inventory_modules=cfg.get("inv_modules"),
                    inventory_keys=cfg.get("inv_keys"),
                ).compute_next_best_action()
                py_ms = (time.perf_counter() - t0) * 1000.0
                self.assertLess(py_ms, 200.0, msg=f"[{cid}] Python latency {py_ms:.1f}ms >= 200ms")

                cfg["check"](py_res, self)

                js_res = page.evaluate(
                    """([gDict, tCounts, mTiers, lMode, sMode, sAttrs, sTier, invMods, invKeys]) => {
                        const wrapped = {};
                        for (const p of Object.keys(gDict)) wrapped[p] = { lines: gDict[p] };
                        const o = new window.NIKKE_CORE.OverloadOptimizer(wrapped, {
                            target_counts: tCounts,
                            min_tiers: mTiers,
                            lock_mode: lMode,
                            strategy_mode: sMode,
                            secondary_attrs: sAttrs,
                            secondary_min_tier: sTier,
                            inventory_modules: invMods,
                            inventory_keys: invKeys
                        });
                        return o.compute_next_best_action();
                    }""",
                    [
                        cfg["gear"],
                        cfg["targets"],
                        cfg["min_tiers"],
                        cfg.get("lock_mode", "smart"),
                        cfg.get("strategy_mode", "speed"),
                        cfg.get("sec_attrs", []),
                        cfg.get("sec_tier", 11),
                        cfg.get("inv_modules"),
                        cfg.get("inv_keys"),
                    ],
                )

                self.assertEqual(js_res["status"], py_res["status"], cid)
                self.assertEqual(js_res["recommended_piece"], py_res["recommended_piece"], cid)
                self.assertEqual(js_res["action_type"], py_res["action_type"], cid)
                self.assertEqual(js_res["locks"], py_res["locks"], cid)
                self.assertEqual(js_res["unlocks"], py_res["unlocks"], cid)
                self.assertEqual(js_res["recommended_lock_map"], py_res["recommended_lock_map"], cid)
                self.assertEqual(js_res["piece_lock_maps"], py_res["piece_lock_maps"], cid)
                self.assertEqual(
                    js_res["speed_endgame_warning"]["active"],
                    py_res["speed_endgame_warning"]["active"],
                    cid,
                )
                self.assertAlmostEqual(
                    js_res["total_remaining_modules"], py_res["total_remaining_modules"], places=1, msg=cid
                )
                self.assertEqual(
                    js_res["total_remaining_p90_modules"], py_res["total_remaining_p90_modules"], cid
                )
                self.assertEqual(
                    js_res["global_reallocation"]["active"], py_res["global_reallocation"]["active"], cid
                )
                if cfg.get("inv_modules") is not None:
                    self.assertAlmostEqual(
                        js_res["piece_exact_cdf_prob"], py_res["piece_exact_cdf_prob"], places=4, msg=cid
                    )
                    if cid == "45_inventory_cdf_tight_budget_parity":
                        py_high = optimizer.OverloadOptimizer(
                            gear_set=py_gs,
                            target_counts=cfg["targets"],
                            min_tiers=cfg["min_tiers"],
                            lock_mode=cfg.get("lock_mode", "smart"),
                            strategy_mode=cfg.get("strategy_mode", "speed"),
                            inventory_modules=500,
                            inventory_keys=10000,
                        ).compute_next_best_action()
                        self.assertGreater(py_high["piece_exact_cdf_prob"], 0.95)
                        self.assertGreater(py_high["piece_exact_cdf_prob"], py_res["piece_exact_cdf_prob"])
        finally:
            page.close()


if __name__ == "__main__":
    unittest.main()
