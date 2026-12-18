"""
Regression, Monte Carlo, and Python<->JS Headless Chrome Parity Tests
for the Algorithm Audit Bugfixes.
"""

import http.server
import os
import random
import socketserver
import threading
import unittest
from functools import partial

from playwright.sync_api import sync_playwright

from core import constants, mdp_solver, mechanics, optimizer, prob_math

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


class TestAuditBugfixes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not os.path.exists(CHROME_PATH):
            raise unittest.SkipTest("Chrome executable not found; skipping Py/JS parity tests.")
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

    def _run_both(
        self,
        page,
        raw_gear,
        targets,
        min_tiers,
        lock_mode="smart",
        strategy_mode="speed",
        sec_attrs=None,
        sec_tier=11,
        inv_modules=None,
        inv_keys=None,
    ):
        sec_attrs = sec_attrs or []
        py_res = optimizer.OverloadOptimizer(
            gear_set=_to_py_gear_set(raw_gear),
            target_counts=targets,
            min_tiers=min_tiers,
            lock_mode=lock_mode,
            strategy_mode=strategy_mode,
            secondary_attrs=sec_attrs,
            secondary_min_tier=sec_tier,
            inventory_modules=inv_modules,
            inventory_keys=inv_keys,
        ).compute_next_best_action()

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
            [raw_gear, targets, min_tiers, lock_mode, strategy_mode, sec_attrs, sec_tier, inv_modules, inv_keys],
        )

        self.assertEqual(js_res["status"], py_res["status"])
        self.assertEqual(js_res["recommended_piece"], py_res["recommended_piece"])
        self.assertEqual(js_res["action_type"], py_res["action_type"])
        self.assertEqual(js_res["action_name"], py_res["action_name"])
        self.assertEqual(js_res["locks"], py_res["locks"])
        self.assertEqual(js_res["unlocks"], py_res["unlocks"])
        self.assertEqual(js_res["recommended_lock_map"], py_res["recommended_lock_map"])
        self.assertAlmostEqual(js_res["expected_modules"], py_res["expected_modules"], places=1)
        self.assertAlmostEqual(js_res["total_remaining_modules"], py_res["total_remaining_modules"], places=1)
        self.assertEqual(js_res["total_remaining_p90_modules"], py_res["total_remaining_p90_modules"])
        return py_res, js_res

    def test_audit_bugfixes_py_js_parity(self):
        page = self.browser.new_page()
        try:
            page.goto(f"{self.base_url}/sidepanel.html", wait_until="domcontentloaded")

            # 1. Secondary polish deadlock resolved (4/8 secondary filled, 1 met per piece)
            sec_gear = _gear_dict(
                head=[_line("elemental_damage", 11), _line("crit_damage", 11), _line(None)],
                torso=[_line("elemental_damage", 11), _line("crit_damage", 11), _line(None)],
                arms=[_line("elemental_damage", 11), _line("crit_damage", 11), _line(None)],
                legs=[_line("elemental_damage", 11), _line("crit_damage", 11), _line(None)],
            )
            r1, _ = self._run_both(
                page,
                sec_gear,
                {"elemental_damage": 4},
                {"elemental_damage": 11},
                sec_attrs=["crit_damage", "crit_rate"],
                sec_tier=11,
            )
            self.assertEqual(r1["status"], "ready")
            self.assertEqual(r1["action_type"], "change_effects")
            self.assertGreater(r1["expected_modules"], 0.0)

            # 2. T12+ non-target permanent lock with 3 primary targets -> pigeonhole forced unlock
            alice_legs_perm = _gear_dict(
                head=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("max_ammo", 11, "module")],
                torso=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("max_ammo", 11, "module")],
                arms=[_line("elemental_damage", 11, "module"), _line("atk", 11, "module"), _line("max_ammo", 11, "module")],
                legs=[_line("hit_rate", 13, "module"), _line("def", 5), _line(None)],
            )
            r2, _ = self._run_both(
                page,
                alice_legs_perm,
                {"elemental_damage": 4, "atk": 4, "max_ammo": 4},
                {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            )
            self.assertEqual(r2["recommended_piece"], "legs")
            self.assertEqual(r2["action_type"], "change_effects")
            self.assertEqual(r2["locks"], [])
            self.assertEqual(r2["unlocks"], [0])

            # 3. 3-slot all permanent module locks -> never recommends illegal 3 locks on change_effects
            three_perm = _gear_dict(
                head=[_line("def", 13, "module"), _line("hit_rate", 13, "module"), _line("crit_rate", 13, "module")],
                torso=[_line("elemental_damage", 11), _line("atk", 11), _line(None)],
                arms=[_line("elemental_damage", 11), _line("atk", 11), _line(None)],
                legs=[_line("elemental_damage", 11), _line("atk", 11), _line(None)],
            )
            r3, _ = self._run_both(
                page,
                three_perm,
                {"elemental_damage": 4, "atk": 4},
                {"elemental_damage": 11, "atk": 11},
            )
            self.assertEqual(r3["recommended_piece"], "head")
            self.assertEqual(r3["action_type"], "change_effects")
            self.assertLessEqual(len(r3["locks"]), 2)
            self.assertGreaterEqual(len(r3["unlocks"]), 1)

            # 4. Cross-piece shared deficit -> minimum sufficient subset (no 2x/3x double counting)
            shared_ele = _gear_dict(
                head=[_line("elemental_damage", 15, "module")],
                torso=[_line("elemental_damage", 15, "module")],
                arms=[_line("elemental_damage", 6)],
                legs=[_line("elemental_damage", 6)],
            )
            r4, _ = self._run_both(
                page,
                shared_ele,
                {"elemental_damage": 4},
                {"elemental_damage": 11},
            )
            self.assertAlmostEqual(r4["total_remaining_modules"], 4.7, delta=0.3)
            self.assertLessEqual(r4["total_remaining_p90_modules"], 12)

            ammo_3for2 = _gear_dict(
                head=[_line("elemental_damage", 12, "module"), _line("atk", 12, "module"), _line("max_ammo", 1)],
                torso=[_line("elemental_damage", 12, "module"), _line("atk", 12, "module"), _line("max_ammo", 1)],
                arms=[_line("elemental_damage", 12, "module"), _line("atk", 12, "module"), _line("max_ammo", 1)],
                legs=[_line("elemental_damage", 12), _line("atk", 12), _line(None)],
            )
            r4b, _ = self._run_both(
                page,
                ammo_3for2,
                {"elemental_damage": 4, "atk": 4, "max_ammo": 2},
                {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            )
            self.assertLess(r4b["total_remaining_modules"], 120.0)

            # 5. Ghost sum on 2-target change_effects piece with doomed slot-1 white line
            ghost_2t = _gear_dict(
                head=[_line("elemental_damage", 11, "module"), _line("atk", 10), _line(None)],
                torso=[_line("elemental_damage", 11, "module"), _line("atk", 10), _line(None)],
                arms=[_line("elemental_damage", 11, "module"), _line("max_ammo", 11, "module"), _line(None)],
                legs=[_line("atk", 11), _line(None), _line(None)],
            )
            r5, _ = self._run_both(
                page,
                ghost_2t,
                {"elemental_damage": 4, "atk": 2, "max_ammo": 2},
                {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            )
            self.assertEqual(r5["recommended_piece"], "legs")
            self.assertTrue(r5["global_reallocation"]["active"])
            self.assertTrue(any(r5["pieces_analysis"][pc]["assigned_targets"].get("atk") == 11 for pc in ("head", "torso")))
            self.assertEqual(r5["pieces_analysis"]["legs"]["assigned_targets"]["atk"], 11)

            # 6. JS vs Py exchange rate parity in second scarcity branch (60 <= inv_k < half_expected_keys)
            js_rate = page.evaluate(
                "() => window.NIKKE_CORE.compute_effective_exchange_rate(50, 80, 20.0)"
            )
            py_rate = prob_math.compute_effective_exchange_rate(50, 80, 20.0)
            self.assertAlmostEqual(py_rate, 21.2, places=2)
            self.assertAlmostEqual(js_rate, py_rate, places=2)

            # 7. JS vs Py Stage-1 DAG 2-secondary without-replacement pool parity
            js_s1_mods = page.evaluate(
                """() => {
                    const g = new window.NIKKE_CORE.GearState([
                        new window.NIKKE_CORE.LineState('elemental_damage', 12, 'module'),
                        new window.NIKKE_CORE.LineState(null, 11, 'none'),
                        new window.NIKKE_CORE.LineState(null, 11, 'none')
                    ]);
                    const s = new window.NIKKE_CORE.SingleGearDPSolver(
                        { elemental_damage: 12 }, 'key', 'speed', ['crit_damage', 'crit_rate'], 2, 11
                    );
                    return s._solve_stage1_dp_graph(g, new Set([0])).roll_modules_total;
                }"""
            )
            py_g = mechanics.GearState(
                [mechanics.LineState("elemental_damage", 12, "module"), mechanics.LineState(None), mechanics.LineState(None)]
            )
            py_s = mdp_solver.SingleGearDPSolver(
                {"elemental_damage": 12},
                lock_mode="key",
                secondary_pool=["crit_damage", "crit_rate"],
                secondary_needed=2,
                secondary_min_tier=11,
            )
            py_s1_mods = py_s._solve_stage1_dp_graph(py_g, {0})["roll_modules_total"]
            self.assertAlmostEqual(js_s1_mods, py_s1_mods, places=2)
        finally:
            page.close()

    def test_stage1_secondary_pool_without_replacement_mc_and_stage2_key_fix(self):
        # Verify Stage-1 DP matches Monte Carlo within 5% for 2-secondary without-replacement
        random.seed(2026)
        sec_pool = {"crit_damage", "crit_rate"}
        trials = 6000
        total_mods = 0
        for _ in range(trials):
            g = mechanics.GearState(
                [mechanics.LineState("elemental_damage", 12, "module"), mechanics.LineState(None), mechanics.LineState(None)]
            )
            mods = 0
            for _step in range(500):
                secs = [i for i, l in enumerate(g.lines) if l.attribute in sec_pool]
                if len(secs) >= 2:
                    break
                if len(secs) == 1:
                    g.lines[secs[0]].lock_type = "key"
                mods += g.get_roll_module_cost()
                g = mechanics.roll_change_effects(g)
            total_mods += mods
        mc_mean = total_mods / trials

        py_g = mechanics.GearState(
            [mechanics.LineState("elemental_damage", 12, "module"), mechanics.LineState(None), mechanics.LineState(None)]
        )
        py_s = mdp_solver.SingleGearDPSolver(
            {"elemental_damage": 12},
            lock_mode="key",
            secondary_pool=["crit_damage", "crit_rate"],
            secondary_needed=2,
            secondary_min_tier=11,
        )
        dp_mods = py_s._solve_stage1_dp_graph(py_g, {0})["roll_modules_total"]
        self.assertAlmostEqual(dp_mods, mc_mean, delta=mc_mean * 0.05)

        # Infeasible 1-attr pool needing 2 secondaries
        py_s_imp = mdp_solver.SingleGearDPSolver(
            {"elemental_damage": 12},
            lock_mode="key",
            secondary_pool=["crit_damage"],
            secondary_needed=2,
            secondary_min_tier=11,
        )
        self.assertGreaterEqual(py_s_imp._solve_stage1_dp_graph(py_g, {0})["roll_modules_total"], 1e5)

        # Stage-2 drop-lock recovery must not charge keys for existing module perm lock on slot 0
        g_drop = mechanics.GearState(
            [
                mechanics.LineState("elemental_damage", 15, "module"),
                mechanics.LineState("atk", 10, "none"),
                mechanics.LineState("max_ammo", 5, "none"),
            ]
        )
        s_drop = mdp_solver.SingleGearDPSolver(
            {"elemental_damage": 11, "atk": 5, "max_ammo": 11},
            lock_mode="smart",
            floor_required_tiers={"atk": 5},
        )
        c_drop = s_drop.evaluate_lock_candidate_cost(g_drop, {0}, "reset_attributes")
        self.assertLessEqual(c_drop["expected_keys"], 25)

        # Speed mode [1, 2] bonus > [2] bonus
        gears_rank = {
            "head": mechanics.GearState([mechanics.LineState(None), mechanics.LineState("atk", 11), mechanics.LineState("elemental_damage", 11)]),
            "torso": mechanics.GearState([mechanics.LineState(None), mechanics.LineState(None), mechanics.LineState("elemental_damage", 11)]),
            "arms": mechanics.GearState([mechanics.LineState("elemental_damage", 11), mechanics.LineState("atk", 11), mechanics.LineState("max_ammo", 11)]),
            "legs": mechanics.GearState([mechanics.LineState("elemental_damage", 11), mechanics.LineState("atk", 11), mechanics.LineState("max_ammo", 11)]),
        }
        opt_r = optimizer.OverloadOptimizer(
            gears_rank,
            {"elemental_damage": 4, "atk": 4, "max_ammo": 4},
            strategy_mode="speed",
        )
        res_r = opt_r.compute_next_best_action()
        sc_head = opt_r._score_piece_candidate("head", res_r["pieces_analysis"]["head"], res_r["global_stats"], [])
        self.assertAlmostEqual(
            sc_head - res_r["pieces_analysis"]["head"]["roi"] * 100.0, 50.0, places=2
        )


if __name__ == "__main__":
    unittest.main()
