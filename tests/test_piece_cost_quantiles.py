import http.server
import json
import os
import random
import re
import socketserver
import threading
import unittest
from functools import partial

from playwright.sync_api import sync_playwright

from core import constants, mechanics, mdp_solver, optimizer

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


def _extract_inpage_fn_js() -> str:
    js_path = os.path.join(EXT_DIR, "sidepanel.js")
    with open(js_path, "r", encoding="utf-8") as f:
        text = f.read()
    start = text.index("async function inPageSelfHealingExtract()")
    end = text.index("function requestPageSync()", start)
    return text[start:end]


class TestPieceCostQuantilesMath(unittest.TestCase):
    def _run_mc_rollouts(self, init_lines, targets, lock_mode="module", strategy_mode="speed", trials=20000, seed=42):
        rng_state = random.getstate()
        random.seed(seed)
        try:
            solver = mdp_solver.SingleGearDPSolver(
                targets, lock_mode=lock_mode, strategy_mode=strategy_mode
            )
            cache = {}
            grad_costs = []
            s1_costs = []

            for _ in range(trials):
                gear = mechanics.GearState(
                    [mechanics.LineState(l.attribute, l.tier, l.lock_type) for l in init_lines]
                )
                total = 0
                s1_done = False
                s1_cost = None

                for _step in range(600):
                    key = tuple(
                        (
                            l.attribute if l.attribute in solver.target_attrs else ("_OTHER_" if l.attribute else None),
                            l.tier if l.attribute in solver.target_attrs else 0,
                            l.lock_type,
                        )
                        for l in gear.lines
                    )
                    act = cache.get(key)
                    if act is None:
                        act = solver.get_best_action_for_gear(gear)
                        cache[key] = act

                    if act["is_satisfied"]:
                        if not s1_done:
                            s1_cost = total
                        break

                    if not s1_done and act["recommended_action"] == "reset_attributes":
                        s1_done = True
                        s1_cost = total

                    existing_perm = sum(1 for l in gear.lines if l.lock_type == "module")
                    for i in range(3):
                        target_lt = act["lock_types"].get(i, "none")
                        if target_lt == "module":
                            if gear.lines[i].lock_type != "module":
                                existing_perm += 1
                                total += constants.CUSTOM_MODULE_PERM_LOCK_COST[existing_perm]
                                gear.lines[i].lock_type = "module"
                        elif target_lt == "key":
                            gear.lines[i].lock_type = "key"
                        else:
                            gear.lines[i].lock_type = "none"

                    total += constants.REROLL_MODULE_COST[sum(1 for l in gear.lines if l.is_locked)]
                    if act["recommended_action"] == "change_effects":
                        gear = mechanics.roll_change_effects(gear)
                    else:
                        gear = mechanics.roll_reset_attributes(gear)

                    for l in gear.lines:
                        if l.lock_type == "key":
                            l.lock_type = "none"

                grad_costs.append(total)
                s1_costs.append(s1_cost if s1_cost is not None else total)

            grad_costs.sort()
            s1_costs.sort()
            n = len(grad_costs)
            return {
                "grad_mean": sum(grad_costs) / n,
                "grad_p50": grad_costs[int(0.50 * n)],
                "grad_p90": grad_costs[int(0.90 * n)],
                "grad_p95": grad_costs[int(0.95 * n)],
                "s1_mean": sum(s1_costs) / n,
                "s1_p90": s1_costs[int(0.90 * n)],
            }
        finally:
            random.setstate(rng_state)

    def test_mc_20000_cross_validation(self):
        cases = [
            (
                "blank_2attr",
                [mechanics.LineState(None, 0, "none") for _ in range(3)],
                {"elemental_damage": 11, "atk": 11},
                0.06,
                3.5,
                True,
            ),
            (
                "s3_ele12",
                [
                    mechanics.LineState(None, 0, "none"),
                    mechanics.LineState(None, 0, "none"),
                    mechanics.LineState("elemental_damage", 12, "none"),
                ],
                {"elemental_damage": 11, "atk": 11},
                0.03,
                2.0,
                True,
            ),
            (
                "s2_2unmet",
                [
                    mechanics.LineState("elemental_damage", 5, "none"),
                    mechanics.LineState("atk", 5, "none"),
                    mechanics.LineState(None, 0, "none"),
                ],
                {"elemental_damage": 11, "atk": 11},
                0.06,
                3.5,
                False,
            ),
            (
                "s2_locked1",
                [
                    mechanics.LineState("elemental_damage", 12, "module"),
                    mechanics.LineState("atk", 5, "none"),
                    mechanics.LineState(None, 0, "none"),
                ],
                {"elemental_damage": 11, "atk": 11},
                0.03,
                2.0,
                False,
            ),
        ]

        for idx, (name, lines, targets, rel_tol, abs_tol, has_stage1) in enumerate(cases):
            mc = self._run_mc_rollouts(lines, targets, trials=20000, seed=42 + idx)
            solver = mdp_solver.SingleGearDPSolver(targets, lock_mode="module", strategy_mode="speed")
            dp = solver.get_best_action_for_gear(mechanics.GearState(lines))["cost_budget"]
            grad = dp["graduation"]

            mean_tol = max(abs_tol, grad["expected_modules"] * rel_tol)
            p90_tol = max(abs_tol, grad["p90_modules"] * rel_tol)
            p95_tol = max(abs_tol, grad["p95_modules"] * (rel_tol + 0.02))

            self.assertAlmostEqual(
                mc["grad_mean"],
                grad["expected_modules"],
                delta=mean_tol,
                msg=f"{name} grad mean mismatch: MC={mc['grad_mean']} vs DP={grad['expected_modules']}",
            )
            self.assertAlmostEqual(
                mc["grad_p90"],
                grad["p90_modules"],
                delta=p90_tol,
                msg=f"{name} grad P90 mismatch: MC={mc['grad_p90']} vs DP={grad['p90_modules']}",
            )
            self.assertAlmostEqual(
                mc["grad_p95"],
                grad["p95_modules"],
                delta=p95_tol,
                msg=f"{name} grad P95 mismatch: MC={mc['grad_p95']} vs DP={grad['p95_modules']}",
            )

            if has_stage1:
                st = dp["short_term"]
                s1_tol = max(3.0, st["p90_modules"] * 0.08)
                self.assertAlmostEqual(
                    mc["s1_p90"],
                    st["p90_modules"],
                    delta=s1_tol,
                    msg=f"{name} Stage1 P90 mismatch: MC={mc['s1_p90']} vs DP={st['p90_modules']}",
                )

    def test_pmf_invariants_and_extreme_cases(self):
        # 1. PMF normalization & mean consistency across 1, 2, 3 target attrs + blank 3xT15
        for targets in (
            {"elemental_damage": 11},
            {"elemental_damage": 11, "atk": 11},
            {"elemental_damage": 11, "atk": 11, "max_ammo": 11},
            {"elemental_damage": 15, "atk": 15, "max_ammo": 15},
        ):
            solver = mdp_solver.SingleGearDPSolver(targets, lock_mode="smart", strategy_mode="speed")
            gear = mechanics.GearState([mechanics.LineState(None, 0, "none") for _ in range(3)])
            res = solver.get_best_action_for_gear(gear)
            pmf = res["_grad_pmf"]
            shift = res["_grad_shift"]
            total_mass = sum(pmf)
            self.assertAlmostEqual(total_mass, 1.0, delta=0.005, msg=f"PMF mass != 1 for {targets}: {total_mass}")

            pmf_mean = sum((i + shift) * p for i, p in enumerate(pmf) if p > 0.0)
            max_tier = max(targets.values())
            mean_tol = 0.5 if max_tier <= 12 else max(1.0, res["expected_modules"] * 0.025)
            self.assertLess(
                abs(pmf_mean - res["expected_modules"]),
                mean_tol,
                msg=f"PMF mean drift for {targets}: pmf_mean={pmf_mean:.2f}, ev={res['expected_modules']}",
            )

            budget = res["cost_budget"]
            st = budget["short_term"]
            grad = budget["graduation"]
            self.assertLessEqual(st["p50_modules"], st["p90_modules"])
            self.assertLessEqual(st["p90_modules"], st["p95_modules"])
            self.assertLessEqual(grad["p50_modules"], grad["p90_modules"])
            self.assertLessEqual(grad["p90_modules"], grad["p95_modules"])
            self.assertLessEqual(st["expected_modules"], grad["expected_modules"])
            self.assertLessEqual(st["p90_modules"], grad["p90_modules"])
            self.assertIn("meta", budget)

            for scope_key in ("short_term", "graduation"):
                dist = budget[scope_key].get("distribution")
                self.assertIsNotNone(dist, msg=f"Missing distribution for {targets} {scope_key}")
                self.assertGreater(len(dist["bins"]), 0)
                self.assertLessEqual(dist["p25"], dist["p50"])
                self.assertLessEqual(dist["p50"], dist["p75"])
                self.assertLessEqual(dist["p75"], dist["p90"])
                self.assertLessEqual(dist["p90"], dist["p95"])
                self.assertGreaterEqual(dist["x_max"], dist["p95"])
                prev_cdf = 0.0
                for b in dist["bins"]:
                    self.assertGreaterEqual(b["cdf"], prev_cdf - 1e-9)
                    self.assertLessEqual(b["cdf"], 1.0)
                    prev_cdf = b["cdf"]
                z_sum = sum(z["prob"] for z in dist["zones"])
                self.assertAlmostEqual(z_sum, 1.0, delta=0.005, msg=f"Zones prob sum mismatch: {z_sum}")

        # 2. Stage 1->2 sequential Markov mixture avoids naive max-lock linear overestimation
        s3_t11 = mdp_solver.SingleGearDPSolver(
            {"elemental_damage": 11, "atk": 11, "max_ammo": 11}, lock_mode="smart", strategy_mode="speed"
        )
        r3_t11 = s3_t11.get_best_action_for_gear(
            mechanics.GearState([mechanics.LineState(None, 0, "none") for _ in range(3)])
        )
        self.assertLess(r3_t11["expected_modules"], 150.0)

        # Stage 2 distribution invariant on 2 unmet lines
        s2_multi = mdp_solver.SingleGearDPSolver({"elemental_damage": 11, "atk": 11}, lock_mode="smart")
        r2_multi = s2_multi.get_best_action_for_gear(
            mechanics.GearState(
                [
                    mechanics.LineState("elemental_damage", 5, "none"),
                    mechanics.LineState("atk", 5, "none"),
                    mechanics.LineState(None, 0, "none"),
                ]
            )
        )
        b2 = r2_multi["cost_budget"]
        self.assertIsNone(b2["short_term"]["distribution"])
        self.assertIsNotNone(b2["graduation"]["distribution"])
        self.assertGreater(len(b2["graduation"]["distribution"]["bins"]), 0)

        # 3. Deterministic 1-roll T1 -> T2 upgrade
        s_t2 = mdp_solver.SingleGearDPSolver({"elemental_damage": 2})
        g_t1 = mechanics.GearState(
            [
                mechanics.LineState("elemental_damage", 1, "none"),
                mechanics.LineState(None, 0, "none"),
                mechanics.LineState(None, 0, "none"),
            ]
        )
        cb_t2 = s_t2.get_best_action_for_gear(g_t1)["cost_budget"]
        b_t2 = cb_t2["graduation"]
        self.assertEqual(b_t2["expected_modules"], 1.0)
        self.assertEqual(b_t2["p50_modules"], 1)
        self.assertEqual(b_t2["p90_modules"], 1)
        self.assertEqual(b_t2["p95_modules"], 1)
        self.assertIsNotNone(b_t2["distribution"])
        self.assertIsNotNone(cb_t2["short_term"]["distribution"])
        self.assertGreaterEqual(b_t2["distribution"]["x_max"], 4)
        self.assertAlmostEqual(sum(z["prob"] for z in b_t2["distribution"]["zones"]), 1.0, delta=0.005)

        # 4. 3xT15 extreme tail non-truncation & monotonic exact_cdf_prob
        s15 = mdp_solver.SingleGearDPSolver({"elemental_damage": 15, "atk": 15, "max_ammo": 15}, inventory_modules=100)
        g_blank = mechanics.GearState([mechanics.LineState(None, 0, "none") for _ in range(3)])
        r15_low = s15.get_best_action_for_gear(g_blank)
        b15 = r15_low["cost_budget"]["graduation"]
        self.assertGreater(b15["p90_modules"], b15["expected_modules"])
        self.assertGreaterEqual(b15["p95_modules"], b15["p90_modules"])

        s15_high = mdp_solver.SingleGearDPSolver({"elemental_damage": 15, "atk": 15, "max_ammo": 15}, inventory_modules=1000)
        r15_high = s15_high.get_best_action_for_gear(g_blank)
        self.assertLess(r15_low["exact_cdf_prob"], r15_high["exact_cdf_prob"])
        self.assertGreaterEqual(r15_high["exact_cdf_prob"], 0.95)

    def test_speed_endgame_warning_boundaries(self):
        blank_set = {
            p: mechanics.GearState([mechanics.LineState(None, 0, "none") for _ in range(3)])
            for p in constants.PIECES
        }
        satisfied_set = {
            p: mechanics.GearState(
                [
                    mechanics.LineState("elemental_damage", 12, "none"),
                    mechanics.LineState("atk", 12, "none"),
                    mechanics.LineState("max_ammo", 12, "none"),
                ]
            )
            for p in constants.PIECES
        }

        cases = [
            # (strategy_mode, target_counts, min_tiers, gear_set, secondary_attrs, expected_active)
            ("speed", {"elemental_damage": 4, "atk": 4}, {"elemental_damage": 10, "atk": 10}, blank_set, None, True),
            ("speed", {"elemental_damage": 4, "atk": 3}, {"elemental_damage": 11, "atk": 11}, blank_set, None, False),
            ("speed", {"elemental_damage": 4, "atk": 4}, {"elemental_damage": 9, "atk": 10}, blank_set, None, False),
            ("ceiling", {"elemental_damage": 4, "atk": 4, "max_ammo": 2}, {"elemental_damage": 11, "atk": 11, "max_ammo": 11}, blank_set, None, False),
            ("speed", {"elemental_damage": 4}, {"elemental_damage": 11}, blank_set, ["atk", "max_ammo"], False),
            ("speed", {"elemental_damage": 4, "atk": 4}, {"elemental_damage": 10, "atk": 10}, satisfied_set, None, False),
        ]

        for strat, tcounts, mtiers, gset, sec, expected in cases:
            opt = optimizer.OverloadOptimizer(
                gset, tcounts, min_tiers=mtiers, strategy_mode=strat, secondary_attrs=sec
            )
            res = opt.compute_next_best_action()
            warn = res["speed_endgame_warning"]
            self.assertEqual(
                warn["active"],
                expected,
                msg=f"Boundary failed for strat={strat}, tcounts={tcounts}, mtiers={mtiers}, sec={sec}: got {warn}",
            )


class TestExtensionParityAndUI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not os.path.exists(CHROME_PATH):
            raise AssertionError(f"Chrome executable not found: {CHROME_PATH}")
        cls.httpd, cls.port = _start_static_server(EXT_DIR)
        cls.base_url = f"http://127.0.0.1:{cls.port}"
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch(
            executable_path=CHROME_PATH,
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )

    @classmethod
    def tearDownClass(cls):
        try:
            cls.browser.close()
        finally:
            try:
                cls.playwright.stop()
            finally:
                cls.httpd.shutdown()
                cls.httpd.server_close()

    def _new_sidepanel_context(self, seed_ls=None):
        context = self.browser.new_context(viewport={"width": 430, "height": 900})
        seed_json = json.dumps(seed_ls or {})
        init_script = f"""
            window.__appErrors = [];
            window.addEventListener("error", (e) => {{
                if (!String(e.filename || "").includes("chroma.min.js")) {{
                    window.__appErrors.push(`${{e.filename}}:${{e.lineno}} ${{e.message}}`);
                }}
            }});
            window.addEventListener("unhandledrejection", (e) => window.__appErrors.push(String(e.reason)));
            window.__chromeMessages = [];
            window.__chromeOnMessageListeners = [];
            window.chrome = {{
                runtime: {{
                    onMessage: {{
                        addListener: (fn) => window.__chromeOnMessageListeners.push(fn)
                    }},
                    sendMessage: (msg, cb) => {{
                        window.__chromeMessages.push(msg);
                        if (cb) cb({{ received: true }});
                    }},
                    getURL: (p) => p
                }},
                storage: {{
                    local: {{
                        get: (keys, cb) => cb({{}}),
                        set: (obj, cb) => {{ if (cb) cb(); }}
                    }}
                }},
                tabs: {{
                    query: (q, cb) => cb([]),
                    sendMessage: (id, msg, cb) => {{ if (cb) cb(null); }}
                }}
            }};
            const initialSeed = {seed_json};
            for (const [k, v] of Object.entries(initialSeed)) {{
                try {{ localStorage.setItem(k, v); }} catch (e) {{}}
            }}
        """
        context.add_init_script(init_script)
        return context

    def test_python_js_parity(self):
        gear_dict = {
            "head": [
                {"attribute": None, "tier": 0, "lock_type": "none"},
                {"attribute": None, "tier": 0, "lock_type": "none"},
                {"attribute": None, "tier": 0, "lock_type": "none"},
            ],
            "torso": [
                {"attribute": "elemental_damage", "tier": 12, "lock_type": "module"},
                {"attribute": "atk", "tier": 5, "lock_type": "none"},
                {"attribute": None, "tier": 0, "lock_type": "none"},
            ],
            "arms": [
                {"attribute": "elemental_damage", "tier": 13, "lock_type": "none"},
                {"attribute": "atk", "tier": 12, "lock_type": "none"},
                {"attribute": None, "tier": 0, "lock_type": "none"},
            ],
            "legs": [
                {"attribute": None, "tier": 0, "lock_type": "none"},
                {"attribute": None, "tier": 0, "lock_type": "none"},
                {"attribute": "max_ammo", "tier": 6, "lock_type": "none"},
            ],
        }
        target_counts = {"elemental_damage": 4, "atk": 4, "max_ammo": 2}
        min_tiers = {"elemental_damage": 11, "atk": 11, "max_ammo": 11}
        inv_modules = 50

        py_gear_set = {
            p: mechanics.GearState(
                [mechanics.LineState(l["attribute"], l["tier"], l["lock_type"]) for l in gear_dict[p]]
            )
            for p in constants.PIECES
        }
        py_res = optimizer.OverloadOptimizer(
            py_gear_set,
            target_counts,
            min_tiers=min_tiers,
            lock_mode="smart",
            strategy_mode="speed",
            inventory_modules=inv_modules,
            inventory_keys=200,
        ).compute_next_best_action()

        page = self.browser.new_page()
        try:
            page.goto(f"{self.base_url}/sidepanel.html", wait_until="domcontentloaded")
            js_res = page.evaluate(
                """([gearDict, targetCounts, minTiers, invMods]) => {
                    const gset = {};
                    for (const [p, lines] of Object.entries(gearDict)) {
                        gset[p] = new window.NIKKE_CORE.GearState(
                            lines.map(l => new window.NIKKE_CORE.LineState(l.attribute, l.tier, l.lock_type))
                        );
                    }
                    const opt = new window.NIKKE_CORE.OverloadOptimizer(
                        gset, targetCounts, minTiers, "smart", "speed", [], 11, invMods, 200
                    );
                    return opt.compute_next_best_action();
                }""",
                [gear_dict, target_counts, min_tiers, inv_modules],
            )
            js_str_warn = page.evaluate(
                """() => {
                    const gset = {};
                    for (const p of window.NIKKE_CORE.PIECES) {
                        gset[p] = new window.NIKKE_CORE.GearState();
                    }
                    const opt = new window.NIKKE_CORE.OverloadOptimizer(
                        gset,
                        { elemental_damage: "4", atk: "4" },
                        { elemental_damage: "10", atk: "10" },
                        "smart",
                        "speed"
                    );
                    return opt.compute_next_best_action().speed_endgame_warning;
                }"""
            )
        finally:
            page.close()

        self.assertTrue(js_str_warn["active"], msg=f"String-coerced warning failed: {js_str_warn}")
        self.assertEqual(js_str_warn["total_primary_lines"], 8)
        self.assertEqual(js_str_warn["avg_target_tier"], 10.0)

        self.assertEqual(js_res["recommended_piece"], py_res["recommended_piece"])
        self.assertEqual(js_res["speed_endgame_warning"]["active"], py_res["speed_endgame_warning"]["active"])
        self.assertEqual(js_res["piece_actions"], py_res["piece_actions"])
        self.assertEqual(js_res["piece_lock_maps"], py_res["piece_lock_maps"])
        for p in constants.PIECES:
            py_unkept = [td.get("is_unkept") for td in py_res["piece_targets_details"][p]]
            js_unkept = [td.get("is_unkept") for td in js_res["piece_targets_details"][p]]
            self.assertEqual(js_unkept, py_unkept, msg=f"{p}.is_unkept mismatch")
        self.assertAlmostEqual(
            js_res["piece_exact_cdf_prob"],
            py_res["piece_exact_cdf_prob"],
            delta=1e-3,
        )

        for p in constants.PIECES:
            py_b = py_res["piece_cost_budgets"][p]
            js_b = js_res["piece_cost_budgets"][p]
            self.assertEqual(js_b["status"], py_b["status"])
            self.assertEqual(js_b.get("meta"), py_b.get("meta"), msg=f"{p}.meta mismatch")
            for scope in ("short_term", "graduation"):
                self.assertAlmostEqual(
                    js_b[scope]["expected_modules"],
                    py_b[scope]["expected_modules"],
                    delta=0.11,
                    msg=f"{p}.{scope} EV mismatch",
                )
                self.assertEqual(js_b[scope]["p50_modules"], py_b[scope]["p50_modules"], msg=f"{p}.{scope} P50")
                self.assertEqual(js_b[scope]["p90_modules"], py_b[scope]["p90_modules"], msg=f"{p}.{scope} P90")
                self.assertEqual(js_b[scope]["p95_modules"], py_b[scope]["p95_modules"], msg=f"{p}.{scope} P95")

                py_d = py_b[scope].get("distribution")
                js_d = js_b[scope].get("distribution")
                self.assertEqual(py_d is None, js_d is None, msg=f"{p}.{scope} distribution presence mismatch")
                if py_d is not None:
                    for k in ("x_max", "p25", "p50", "p75", "p90", "p95"):
                        self.assertEqual(js_d[k], py_d[k], msg=f"{p}.{scope}.dist.{k} mismatch")
                    self.assertEqual(len(js_d["bins"]), len(py_d["bins"]), msg=f"{p}.{scope}.dist.bins len mismatch")
                    self.assertEqual(len(js_d["zones"]), len(py_d["zones"]), msg=f"{p}.{scope}.dist.zones len mismatch")
                    for zi, (jz, pz) in enumerate(zip(js_d["zones"], py_d["zones"])):
                        self.assertEqual(jz["id"], pz["id"])
                        self.assertEqual(jz["min"], pz["min"])
                        self.assertEqual(jz["max"], pz["max"])
                        self.assertAlmostEqual(jz["prob"], pz["prob"], delta=2e-4, msg=f"{p}.{scope}.zone[{zi}].prob")
                        self.assertAlmostEqual(jz["cum"], pz["cum"], delta=2e-4, msg=f"{p}.{scope}.zone[{zi}].cum")

    def test_sidepanel_ui_viewports_warning_and_collapse(self):
        context = self._new_sidepanel_context()
        page = context.new_page()
        try:
            page.goto(f"{self.base_url}/sidepanel.html", wait_until="domcontentloaded")
            page.wait_for_selector("#template-pills-container .template-pill")
            # Select 10-line T11 DPS template and speed mode
            page.click('#template-pills-container .template-pill[data-tpl-id="standard_dps"]')
            page.click("#btn-strat-speed")
            page.wait_for_selector("#route-collapse-card.speed-warn-active")

            # Verify expanded mode warning highlights, per-piece target & cost strips, and zero horizontal overflow
            for vp in ({"width": 360, "height": 800}, {"width": 430, "height": 900}, {"width": 1440, "height": 900}):
                page.set_viewport_size(vp)
                page.wait_for_timeout(120)
                metrics = page.evaluate(
                    """() => {
                        const isVis = (el) => {
                            if (!el) return false;
                            const st = getComputedStyle(el);
                            return st.display !== "none" && st.visibility !== "hidden" && el.getBoundingClientRect().height > 0;
                        };
                        const gearCards = Array.from(document.querySelectorAll(".gear-card"));
                        const recCards = gearCards.filter(c => c.classList.contains("recommended-focus"));
                        const nonRecCards = gearCards.filter(c => !c.classList.contains("recommended-focus"));
                        return {
                            scrollWidth: document.documentElement.scrollWidth,
                            innerWidth: window.innerWidth,
                            routeWarnActive: document.getElementById("route-collapse-card").classList.contains("speed-warn-active"),
                            btnSpeedWarnActive: document.getElementById("btn-strat-speed").classList.contains("speed-warn-active"),
                            routeBannerVisible: isVis(document.getElementById("route-speed-warn-banner")),
                            gearWarnCount: document.querySelectorAll(".gear-card.speed-warn-highlight").length,
                            costWarnActive: !!document.querySelector(".cost-card.speed-warn-highlight"),
                            costAlertVisible: isVis(document.querySelector(".cost-speed-warn-alert")),
                            costStripCount: gearCards.filter(c => isVis(c.querySelector(".gear-cost-strip"))).length,
                            recStripCount: recCards.filter(c => isVis(c.querySelector(".gear-rec-strip"))).length,
                            nonRecTargetsCount: nonRecCards.filter(c => isVis(c.querySelector(".gear-all-targets-strip"))).length,
                            visibleDetailPanels: document.querySelectorAll(".gear-cost-detail-panel").length
                              ? Array.from(document.querySelectorAll(".gear-cost-detail-panel")).filter(el => isVis(el)).length
                              : 0,
                        };
                    }"""
                )
                self.assertLessEqual(
                    metrics["scrollWidth"],
                    metrics["innerWidth"],
                    msg=f"Horizontal overflow at {vp}: {metrics}",
                )
                self.assertTrue(metrics["routeWarnActive"], msg=f"routeWarnActive missing at {vp}")
                self.assertTrue(metrics["btnSpeedWarnActive"], msg=f"btnSpeedWarnActive missing at {vp}")
                self.assertTrue(metrics["routeBannerVisible"], msg=f"routeBannerVisible false at {vp}")
                self.assertEqual(metrics["gearWarnCount"], 0, msg="Speed warn must not highlight gear cards")
                self.assertTrue(metrics["costWarnActive"])
                self.assertTrue(metrics["costAlertVisible"])
                self.assertEqual(metrics["costStripCount"], 4)
                self.assertEqual(metrics["recStripCount"], 1)
                self.assertGreaterEqual(metrics["nonRecTargetsCount"], 1)
                self.assertEqual(metrics["visibleDetailPanels"], 0, msg="Detail panel must stay hidden in all-view")

            # Click switch-to-ceiling quick button and assert warning clears
            page.click("#btn-switch-ceiling-from-route")
            page.wait_for_timeout(120)
            after_switch = page.evaluate(
                """() => ({
                    routeWarnActive: document.getElementById("route-collapse-card").classList.contains("speed-warn-active"),
                    btnSpeedWarnActive: document.getElementById("btn-strat-speed").classList.contains("speed-warn-active"),
                    routeBannerDisplay: getComputedStyle(document.getElementById("route-speed-warn-banner")).display,
                    gearWarnCount: document.querySelectorAll(".gear-card.speed-warn-highlight").length,
                    costAlertCount: document.querySelectorAll(".cost-speed-warn-alert").length,
                })"""
            )
            self.assertFalse(after_switch["routeWarnActive"])
            self.assertFalse(after_switch["btnSpeedWarnActive"])
            self.assertEqual(after_switch["routeBannerDisplay"], "none")
            self.assertEqual(after_switch["gearWarnCount"], 0)
            self.assertEqual(after_switch["costAlertCount"], 0)

            # Test Single-Piece Tabs: [head] & [arms] detail panel + SVG distribution curve + zero overflow
            page.click('#gear-tabs .tab-btn[data-tab="head"]')
            page.wait_for_timeout(100)
            for vp in ({"width": 360, "height": 800}, {"width": 430, "height": 900}, {"width": 1440, "height": 900}):
                page.set_viewport_size(vp)
                page.wait_for_timeout(100)
                head_detail = page.evaluate(
                    """() => {
                        const panel = document.querySelector("#gear-card-head .gear-cost-detail-panel");
                        const st = panel ? getComputedStyle(panel) : null;
                        const svg = panel ? panel.querySelector(".cost-dist-svg") : null;
                        const costStrip = document.querySelector("#gear-card-head .gear-cost-strip");
                        const legend = panel ? panel.querySelector(".gcd-chart-legend") : null;
                        return {
                            scrollWidth: document.documentElement.scrollWidth,
                            innerWidth: window.innerWidth,
                            panelVisible: Boolean(panel && st && st.display !== "none" && panel.getBoundingClientRect().height > 0),
                            headCostStripDisplay: costStrip ? getComputedStyle(costStrip).display : null,
                            svgPresent: Boolean(svg),
                            svgPaths: svg ? svg.querySelectorAll("path").length : 0,
                            svgHasOverlapLegendText: svg ? svg.textContent.includes("虚线:") : false,
                            legendVisible: Boolean(legend && getComputedStyle(legend).display !== "none" && legend.getBoundingClientRect().height > 0),
                            zoneRows: panel ? panel.querySelectorAll(".gcd-zone-row").length : 0,
                            explainPresent: Boolean(panel && panel.querySelector(".gcd-explain-box")),
                            kpis: panel ? Array.from(panel.querySelectorAll(".gcd-kpi-val")).map(e => e.textContent.trim()) : []
                        };
                    }"""
                )
                self.assertLessEqual(head_detail["scrollWidth"], head_detail["innerWidth"], msg=f"Head single-tab overflow at {vp}: {head_detail}")
                self.assertTrue(head_detail["panelVisible"], msg=f"Head detail panel not visible at {vp}")
                self.assertEqual(head_detail["headCostStripDisplay"], "none", msg="Single-tab mode must hide duplicate card cost footer")
                self.assertTrue(head_detail["svgPresent"])
                self.assertFalse(head_detail["svgHasOverlapLegendText"], msg="Legend text must not be inside SVG")
                self.assertTrue(head_detail["legendVisible"], msg="External chart legend must be visible")
                self.assertGreaterEqual(head_detail["svgPaths"], 2)
                self.assertEqual(head_detail["zoneRows"], 4)
                self.assertTrue(head_detail["explainPresent"])

            # Toggle to short_term curve inside head detail panel and verify KPIs update
            page.click('#gear-card-head .detail-curve-tab[data-curve="short_term"]')
            page.wait_for_timeout(80)
            short_check = page.evaluate(
                """() => {
                    const panel = document.querySelector("#gear-card-head .gear-cost-detail-panel");
                    const stBtn = panel.querySelector('.detail-curve-tab[data-curve="short_term"]');
                    const kpis = Array.from(panel.querySelectorAll(".gcd-kpi-val")).map(e => e.textContent.trim());
                    const b = window.sidepanelState.optimizationResult.piece_cost_budgets.head.short_term;
                    return {
                        stActive: Boolean(stBtn && stBtn.classList.contains("active")),
                        kpis,
                        expectedShortP50: `${b.p50_modules}石`,
                        expectedShortP90: `${b.p90_modules}石`,
                    };
                }"""
            )
            self.assertTrue(short_check["stActive"])
            self.assertIn(short_check["expectedShortP50"], short_check["kpis"])
            self.assertIn(short_check["expectedShortP90"], short_check["kpis"])

            # Click arms tab and verify detail panel & zero overflow at mobile 360px
            page.set_viewport_size({"width": 360, "height": 800})
            page.click('#gear-tabs .tab-btn[data-tab="arms"]')
            page.wait_for_timeout(100)
            arms_detail = page.evaluate(
                """() => {
                    const armsPanel = document.querySelector("#gear-card-arms .gear-cost-detail-panel");
                    const headPanel = document.querySelector("#gear-card-head .gear-cost-detail-panel");
                    const svg = armsPanel ? armsPanel.querySelector(".cost-dist-svg") : null;
                    return {
                        scrollWidth: document.documentElement.scrollWidth,
                        innerWidth: window.innerWidth,
                        armsVisible: Boolean(armsPanel && getComputedStyle(armsPanel).display !== "none"),
                        headHidden: Boolean(!headPanel || getComputedStyle(headPanel).display === "none"),
                        svgPaths: svg ? svg.querySelectorAll("path").length : 0,
                        zoneRows: armsPanel ? armsPanel.querySelectorAll(".gcd-zone-row").length : 0,
                    };
                }"""
            )
            self.assertLessEqual(arms_detail["scrollWidth"], arms_detail["innerWidth"])
            self.assertTrue(arms_detail["armsVisible"])
            self.assertTrue(arms_detail["headHidden"])
            self.assertGreaterEqual(arms_detail["svgPaths"], 2)
            self.assertEqual(arms_detail["zoneRows"], 4)

            # Return to all-view and verify detail panels hide cleanly
            page.click('#gear-tabs .tab-btn[data-tab="all"]')
            page.wait_for_timeout(80)
            all_panels_disp = page.evaluate(
                """() => Array.from(document.querySelectorAll(".gear-cost-detail-panel")).map(el => getComputedStyle(el).display)"""
            )
            self.assertTrue(all(d == "none" for d in all_panels_disp))

            # Collapse gear section and verify strips, detail panels & potential/chance tags compute display: none
            page.click("#btn-collapse-gear")
            page.wait_for_timeout(100)
            collapsed_check = page.evaluate(
                """() => {
                    const sec = document.querySelector(".gear-section");
                    const sels = [
                        ".gear-cost-strip",
                        ".gear-cost-detail-panel",
                        ".gear-all-targets-strip",
                        ".gear-rec-strip",
                        ".piece-potential-badge",
                        ".slot-chance-tag",
                    ];
                    const bad = [];
                    for (const sel of sels) {
                        for (const el of document.querySelectorAll(sel)) {
                            const d = getComputedStyle(el).display;
                            if (d !== "none") bad.push([sel, d]);
                        }
                    }
                    const recPending = document.querySelector(".gear-card.recommended-focus .gear-collapsed-pending");
                    const recPendingDisplay = recPending ? getComputedStyle(recPending).display : null;
                    const nonRecPendingDisplays = Array.from(
                        document.querySelectorAll(".gear-card:not(.recommended-focus) .gear-collapsed-pending")
                    ).map(el => getComputedStyle(el).display);
                    return {
                        hasCollapsedClass: sec && sec.classList.contains("collapsed"),
                        nonHidden: bad,
                        recPendingDisplay,
                        recPendingChips: recPending ? recPending.querySelectorAll(".rec-target-chip").length : 0,
                        nonRecPendingDisplays,
                    };
                }"""
            )
            self.assertTrue(collapsed_check["hasCollapsedClass"])
            self.assertEqual(collapsed_check["nonHidden"], [], msg=f"Visible elements in collapsed mode: {collapsed_check}")
            self.assertNotEqual(collapsed_check["recPendingDisplay"], "none")
            self.assertGreaterEqual(collapsed_check["recPendingChips"], 1)
            self.assertTrue(all(d == "none" for d in collapsed_check["nonRecPendingDisplays"]))
            app_errors = page.evaluate("() => window.__appErrors")
            self.assertEqual(app_errors, [], msg=f"Unexpected app JS errors: {app_errors}")
        finally:
            context.close()

    def test_scheme_a_v3_badges_unkept_and_collapsed_pending(self):
        """Verify SVG locks, unkept Slot-1 suppression, key/module row accents, collapsed pending strip, and 360px overflow."""
        seeded_store = {
            "activeCharacterId": "scheme_a_test",
            "activeTemplateId": "standard_dps",
            "strategyMode": "speed",
            "lockMode": "smart",
            "calcScope": "piece",
            "characters": {
                "scheme_a_test": {
                    "id": "scheme_a_test",
                    "name": "测试角色",
                    "template_id": "standard_dps",
                    "gear_set": {
                        "head": {
                            "lines": [
                                {"attribute": "elemental_damage", "tier": 12, "lock_type": "module"},
                                {"attribute": "atk", "tier": 12, "lock_type": "module"},
                                {"attribute": "max_ammo", "tier": 12, "lock_type": "module"},
                            ]
                        },
                        "torso": {
                            "lines": [
                                {"attribute": "elemental_damage", "tier": 12, "lock_type": "module"},
                                {"attribute": "atk", "tier": 12, "lock_type": "module"},
                                {"attribute": None, "tier": 11, "lock_type": "none"},
                            ]
                        },
                        "arms": {
                            "lines": [
                                {"attribute": "elemental_damage", "tier": 12, "lock_type": "module"},
                                {"attribute": "atk", "tier": 12, "lock_type": "module"},
                                {"attribute": None, "tier": 11, "lock_type": "none"},
                            ]
                        },
                        "legs": {
                            "lines": [
                                {"attribute": "elemental_damage", "tier": 6, "lock_type": "none"},
                                {"attribute": None, "tier": 11, "lock_type": "none"},
                                {"attribute": "max_ammo", "tier": 11, "lock_type": "module"},
                            ]
                        },
                    },
                }
            },
        }
        ctx = self._new_sidepanel_context({"nikke_sidepanel_profiles_v2": json.dumps(seeded_store, ensure_ascii=False)})
        page = ctx.new_page()
        try:
            page.goto(f"{self.base_url}/sidepanel.html", wait_until="domcontentloaded")
            page.wait_for_selector("#gear-card-legs.recommended-focus")

            for vp in ({"width": 360, "height": 800}, {"width": 430, "height": 900}, {"width": 1440, "height": 900}):
                page.set_viewport_size(vp)
                page.wait_for_timeout(100)
                obs = page.evaluate(
                    """() => {
                        const legs = document.getElementById("gear-card-legs");
                        const rows = legs.querySelectorAll(".slot-row");
                        const sel0 = rows[0].querySelector(".slot-attr-select").getBoundingClientRect();
                        const sel2 = rows[2].querySelector(".slot-attr-select").getBoundingClientRect();
                        const tier0 = rows[0].querySelector(".slot-tier-select").getBoundingClientRect();
                        const tier2 = rows[2].querySelector(".slot-tier-select").getBoundingClientRect();
                        const row0Badges = Array.from(rows[0].querySelectorAll(".slot-rec-badge")).map(e => e.textContent.trim());
                        const row2Badge = rows[2].querySelector(".slot-rec-badge");
                        const btnLocks = Array.from(document.querySelectorAll(".btn-lock"));
                        const hasLockEmoji = btnLocks.some(b => /[🔑🔷🔓]/.test(b.textContent));
                        const allBtnLockSvgs = btnLocks.every(b => Boolean(b.querySelector("svg")));
                        const expandedChips = Array.from(legs.querySelectorAll(".gear-rec-strip .rec-target-chip")).map(e => e.textContent.trim());
                        const unkeptChips = Array.from(legs.querySelectorAll(".gear-rec-strip .rec-target-chip.chip-unkept")).map(e => e.textContent.trim());
                        return {
                            scrollWidth: document.documentElement.scrollWidth,
                            innerWidth: window.innerWidth,
                            recFocusCount: document.querySelectorAll(".gear-card.recommended-focus").length,
                            selLeftDiff: Math.abs(sel0.left - sel2.left),
                            tierLeftDiff: Math.abs(tier0.left - tier2.left),
                            selWidthDiff: Math.abs(sel0.width - sel2.width),
                            row0Badges,
                            row0Classes: rows[0].className,
                            row2Classes: rows[2].className,
                            row2BadgeText: row2Badge ? row2Badge.textContent.trim() : "",
                            row2BadgeHasSvg: Boolean(row2Badge && row2Badge.querySelector("svg")),
                            expandedChips,
                            unkeptChips,
                            hasLockEmoji,
                            allBtnLockSvgs,
                        };
                    }"""
                )
                self.assertLessEqual(obs["scrollWidth"], obs["innerWidth"], msg=f"Overflow at {vp}: {obs}")
                self.assertLessEqual(obs["selLeftDiff"], 1.0, msg=f"Attr select misaligned at {vp}: {obs}")
                self.assertLessEqual(obs["tierLeftDiff"], 1.0, msg=f"Tier select misaligned at {vp}: {obs}")
                self.assertLessEqual(obs["selWidthDiff"], 1.0, msg=f"Attr select width mismatch at {vp}: {obs}")
                self.assertEqual(obs["recFocusCount"], 1)
                self.assertEqual(obs["row0Badges"], [], msg="Unkept Slot-1 wash-away must render zero prefix badge")
                self.assertNotIn("slot-rec-mod", obs["row0Classes"])
                self.assertNotIn("slot-rec-key", obs["row0Classes"])
                self.assertIn("slot-rec-mod", obs["row2Classes"])
                self.assertEqual(obs["row2BadgeText"], "荐·模块锁")
                self.assertTrue(obs["row2BadgeHasSvg"])
                self.assertEqual(len(obs["unkeptChips"]), 1)
                self.assertFalse(obs["unkeptChips"][0].startswith("↑"))
                self.assertFalse(obs["unkeptChips"][0].startswith("+"))
                self.assertFalse(obs["hasLockEmoji"])
                self.assertTrue(obs["allBtnLockSvgs"])
                expanded_rec_chips = obs["expandedChips"]

            # Collapse gear section -> recommended card shows exact same targets strip as expanded view; non-rec hides it; Slot-1 unkept lacks has-target
            page.click("#btn-collapse-gear")
            page.wait_for_timeout(100)
            col_obs = page.evaluate(
                """() => {
                    const legs = document.getElementById("gear-card-legs");
                    const head = document.getElementById("gear-card-head");
                    const legPending = legs.querySelector(".gear-collapsed-pending");
                    const headPending = head.querySelector(".gear-collapsed-pending");
                    const compact0 = legs.querySelectorAll(".compact-slot-badge")[0];
                    const cpLabel = legPending ? legPending.querySelector(".cp-label") : null;
                    return {
                        legPendingDisplay: legPending ? getComputedStyle(legPending).display : null,
                        legPendingLabel: cpLabel ? cpLabel.textContent.trim() : "",
                        legPendingChips: legPending ? Array.from(legPending.querySelectorAll(".rec-target-chip")).map(e => e.textContent.trim()) : [],
                        headPendingDisplay: headPending ? getComputedStyle(headPending).display : null,
                        slot0HasTarget: compact0 ? compact0.classList.contains("has-target") : null,
                    };
                }"""
            )
            self.assertNotEqual(col_obs["legPendingDisplay"], "none")
            self.assertEqual(col_obs["legPendingLabel"], "目标:")
            self.assertEqual(col_obs["legPendingChips"], expanded_rec_chips)
            self.assertTrue(any("优越" in c for c in col_obs["legPendingChips"]))
            self.assertTrue(any("攻击" in c for c in col_obs["legPendingChips"]))
            self.assertEqual(col_obs["headPendingDisplay"], "none")
            self.assertFalse(col_obs["slot0HasTarget"], msg="Unkept Slot-1 must not be highlighted in collapsed compact badges")

            # Expand again and switch to legs single-tab + pure key mode with unlocked Slot-3 to verify rec-key badge & row class
            page.click("#btn-collapse-gear")
            page.wait_for_timeout(80)
            page.click("#btn-mode-key")
            page.wait_for_timeout(80)
            page.click('#gear-card-legs .slot-row[data-slot="2"] .btn-lock')
            page.wait_for_timeout(100)
            page.click('#gear-tabs .tab-btn[data-tab="legs"]')
            page.wait_for_timeout(100)
            page.set_viewport_size({"width": 360, "height": 800})
            page.wait_for_timeout(100)

            key_obs = page.evaluate(
                """() => {
                    const legs = document.getElementById("gear-card-legs");
                    const row2 = legs.querySelector('.slot-row[data-slot="2"]');
                    const row2Badge = row2.querySelector(".slot-rec-badge");
                    const strip = legs.querySelector(".gear-cost-strip");
                    const detail = legs.querySelector(".gear-cost-detail-panel");
                    const svg = detail ? detail.querySelector(".cost-dist-svg") : null;
                    const legend = detail ? detail.querySelector(".gcd-chart-legend") : null;
                    return {
                        scrollWidth: document.documentElement.scrollWidth,
                        innerWidth: window.innerWidth,
                        row2Classes: row2.className,
                        row2BadgeText: row2Badge ? row2Badge.textContent.trim() : "",
                        row2BadgeHasSvg: Boolean(row2Badge && row2Badge.querySelector("svg")),
                        costStripDisplay: strip ? getComputedStyle(strip).display : null,
                        detailDisplay: detail ? getComputedStyle(detail).display : null,
                        svgHasOverlapText: svg ? svg.textContent.includes("虚线:") : false,
                        legendVisible: Boolean(legend && getComputedStyle(legend).display !== "none"),
                    };
                }"""
            )
            self.assertLessEqual(key_obs["scrollWidth"], key_obs["innerWidth"], msg=f"360px single-tab overflow: {key_obs}")
            self.assertIn("slot-rec-key", key_obs["row2Classes"])
            self.assertEqual(key_obs["row2BadgeText"], "荐·钥匙锁")
            self.assertTrue(key_obs["row2BadgeHasSvg"])
            self.assertEqual(key_obs["costStripDisplay"], "none")
            self.assertNotEqual(key_obs["detailDisplay"], "none")
            self.assertFalse(key_obs["svgHasOverlapText"])
            self.assertTrue(key_obs["legendVisible"])

            app_errors = page.evaluate("() => window.__appErrors")
            self.assertEqual(app_errors, [], msg=f"Unexpected app JS errors: {app_errors}")
        finally:
            ctx.close()

        # Phase C (Screenshots 2-3 regression): Satisfied-tier unlocked #1 (atk T9) washed directly on 0-lock torso
        seeded_torso = {
            "activeCharacterId": "torso_unkept_test",
            "activeTemplateId": "custom",
            "strategyMode": "speed",
            "lockMode": "smart",
            "calcScope": "piece",
            "characters": {
                "torso_unkept_test": {
                    "id": "torso_unkept_test",
                    "name": "躯干测试",
                    "template_id": "custom",
                    "target_counts": {"elemental_damage": 4, "atk": 4},
                    "min_tiers": {"elemental_damage": 11, "atk": 11},
                    "gear_set": {
                        "head": {
                            "lines": [
                                {"attribute": "elemental_damage", "tier": 12, "lock_type": "module"},
                                {"attribute": "atk", "tier": 12, "lock_type": "module"},
                                {"attribute": None, "tier": 11, "lock_type": "none"},
                            ]
                        },
                        "torso": {
                            "lines": [
                                {"attribute": "atk", "tier": 9, "lock_type": "none"},
                                {"attribute": None, "tier": 11, "lock_type": "none"},
                                {"attribute": None, "tier": 11, "lock_type": "none"},
                            ]
                        },
                        "arms": {
                            "lines": [
                                {"attribute": "elemental_damage", "tier": 12, "lock_type": "module"},
                                {"attribute": "atk", "tier": 12, "lock_type": "module"},
                                {"attribute": None, "tier": 11, "lock_type": "none"},
                            ]
                        },
                        "legs": {
                            "lines": [
                                {"attribute": "elemental_damage", "tier": 12, "lock_type": "module"},
                                {"attribute": "atk", "tier": 12, "lock_type": "module"},
                                {"attribute": None, "tier": 11, "lock_type": "none"},
                            ]
                        },
                    },
                }
            },
        }
        ctx_c = self._new_sidepanel_context({"nikke_sidepanel_profiles_v2": json.dumps(seeded_torso, ensure_ascii=False)})
        page_c = ctx_c.new_page()
        try:
            page_c.goto(f"{self.base_url}/sidepanel.html", wait_until="domcontentloaded")
            page_c.wait_for_selector("#gear-card-torso.recommended-focus")

            exp_torso = page_c.evaluate(
                """() => {
                    const torso = document.getElementById("gear-card-torso");
                    const chips = Array.from(torso.querySelectorAll(".gear-rec-strip .rec-target-chip")).map(e => ({
                        cls: e.className,
                        text: e.textContent.trim(),
                    }));
                    return { chips };
                }"""
            )
            atk_chips = [c for c in exp_torso["chips"] if "攻击" in c["text"]]
            ele_chips = [c for c in exp_torso["chips"] if "优越" in c["text"]]
            self.assertEqual(len(atk_chips), 1)
            self.assertIn("chip-unkept", atk_chips[0]["cls"], msg=f"Unkept T9 atk must use chip-unkept: {exp_torso}")
            self.assertFalse(atk_chips[0]["text"].startswith("✓"), msg=f"Unkept atk must not show ✓: {atk_chips}")
            self.assertEqual(len(ele_chips), 1)
            self.assertIn("chip-missing", ele_chips[0]["cls"])

            page_c.click("#btn-collapse-gear")
            page_c.wait_for_timeout(100)
            col_torso = page_c.evaluate(
                """() => {
                    const torso = document.getElementById("gear-card-torso");
                    const pending = torso.querySelector(".gear-collapsed-pending");
                    const compact0 = torso.querySelectorAll(".compact-slot-badge")[0];
                    return {
                        pendingDisplay: pending ? getComputedStyle(pending).display : null,
                        chips: pending ? Array.from(pending.querySelectorAll(".rec-target-chip")).map(e => ({
                            cls: e.className,
                            text: e.textContent.trim(),
                        })) : [],
                        slot0HasTarget: compact0 ? compact0.classList.contains("has-target") : null,
                    };
                }"""
            )
            self.assertNotEqual(col_torso["pendingDisplay"], "none")
            self.assertEqual(col_torso["chips"], exp_torso["chips"], msg="Collapsed chips must match expanded target strip")
            self.assertFalse(col_torso["slot0HasTarget"], msg="Unkept #1 atk must not be highlighted in collapsed compact row")
            self.assertEqual(page_c.evaluate("() => window.__appErrors"), [])
        finally:
            ctx_c.close()

    def test_target_quota_starvation_eviction_and_action_pill(self):
        """
        Regression test for user screenshot bug:
        9/12 primary targets (4 elem T9+, 4 atk T8+, 1 max_ammo T7+) + secondary crit_damage/crit_rate T11+:
        head has elem T8, atk T2, max_ammo T5
        torso has atk T9, None, elem T11
        arms has max_ammo T8, elem T4, crit_damage T15 (module)
        legs has atk T1, charge_speed T8, elem T7 (module)
        Previously surplus max_ammo + Slot-3 secondary blocked atk from being allocated to arms,
        causing total primary targets < 9 and arms wrongly recommending reset_attributes.
        Also verifies dynamic .rec-focus-pill displays 推荐洗词条 vs 推荐洗数值.
        """
        gear_dict = {
            "head": [
                {"attribute": "elemental_damage", "tier": 8, "lock_type": "none"},
                {"attribute": "atk", "tier": 2, "lock_type": "none"},
                {"attribute": "max_ammo", "tier": 5, "lock_type": "none"},
            ],
            "torso": [
                {"attribute": "atk", "tier": 9, "lock_type": "none"},
                {"attribute": None, "tier": 11, "lock_type": "none"},
                {"attribute": "elemental_damage", "tier": 11, "lock_type": "none"},
            ],
            "arms": [
                {"attribute": "max_ammo", "tier": 8, "lock_type": "none"},
                {"attribute": "elemental_damage", "tier": 4, "lock_type": "none"},
                {"attribute": "crit_damage", "tier": 15, "lock_type": "module"},
            ],
            "legs": [
                {"attribute": "atk", "tier": 1, "lock_type": "none"},
                {"attribute": "charge_speed", "tier": 8, "lock_type": "none"},
                {"attribute": "elemental_damage", "tier": 7, "lock_type": "module"},
            ],
        }
        target_counts = {"elemental_damage": 4, "atk": 4, "max_ammo": 1}
        min_tiers = {"elemental_damage": 9, "atk": 8, "max_ammo": 7}
        sec_attrs = ["crit_damage", "crit_rate"]

        py_gear = {
            p: mechanics.GearState([mechanics.LineState(l["attribute"], l["tier"], l["lock_type"]) for l in gear_dict[p]])
            for p in constants.PIECES
        }
        py_opt = optimizer.OverloadOptimizer(
            py_gear,
            target_counts,
            min_tiers=min_tiers,
            lock_mode="smart",
            strategy_mode="ceiling",
            secondary_attrs=sec_attrs,
            secondary_min_tier=11,
        )
        py_alloc = py_opt.allocate_targets_to_pieces()
        py_res = py_opt.compute_next_best_action()

        self.assertIn("atk", py_alloc["arms"])
        self.assertIn("elemental_damage", py_alloc["arms"])
        self.assertIn("crit_damage", py_alloc["arms"])
        self.assertNotIn("max_ammo", py_alloc["arms"])
        self.assertEqual(py_res["piece_actions"]["arms"], "change_effects")

        pri_counts = {k: 0 for k in target_counts}
        for p in constants.PIECES:
            for a in py_alloc[p]:
                if a in pri_counts:
                    pri_counts[a] += 1
        self.assertEqual(pri_counts, target_counts)
        self.assertEqual(sum(pri_counts.values()), 9)

        # Verify JS optimizer parity
        page = self.browser.new_page()
        try:
            page.goto(f"{self.base_url}/sidepanel.html", wait_until="domcontentloaded")
            js_out = page.evaluate(
                """([gearDict, targetCounts, minTiers, secAttrs]) => {
                    const gset = {};
                    for (const [p, lines] of Object.entries(gearDict)) {
                        gset[p] = new window.NIKKE_CORE.GearState(
                            lines.map(l => new window.NIKKE_CORE.LineState(l.attribute, l.tier, l.lock_type))
                        );
                    }
                    const opt = new window.NIKKE_CORE.OverloadOptimizer(
                        gset, targetCounts, minTiers, "smart", "ceiling", secAttrs, 11
                    );
                    return { alloc: opt.allocate_targets_to_pieces(), res: opt.compute_next_best_action() };
                }""",
                [gear_dict, target_counts, min_tiers, sec_attrs],
            )
        finally:
            page.close()

        self.assertEqual(js_out["alloc"], py_alloc)
        self.assertEqual(js_out["res"]["piece_actions"], py_res["piece_actions"])
        self.assertEqual(js_out["res"]["recommended_piece"], py_res["recommended_piece"])
        self.assertEqual(js_out["res"]["action_type"], py_res["action_type"])

        # Verify Headless UI: screenshot profile (arms strip has + 攻击, ↑ 优越 T9+, ✓ 副(暴伤/暴击) T15, zero 装弹)
        # PLUS explicit verification of both 推荐洗数值 (.is-reset-values) and 推荐洗词条 pills
        seeded_screenshot = {
            "activeCharacterId": "screenshot_arms_fix",
            "activeTemplateId": "custom",
            "strategyMode": "ceiling",
            "lockMode": "smart",
            "calcScope": "piece",
            "characters": {
                "screenshot_arms_fix": {
                    "id": "screenshot_arms_fix",
                    "name": "配装测试",
                    "template_id": "custom",
                    "target_counts": target_counts,
                    "min_tiers": min_tiers,
                    "secondary_attrs": sec_attrs,
                    "secondary_min_tier": 11,
                    "gear_set": {p: {"lines": gear_dict[p]} for p in constants.PIECES},
                }
            },
        }
        ctx = self._new_sidepanel_context({"nikke_sidepanel_profiles_v2": json.dumps(seeded_screenshot, ensure_ascii=False)})
        p_ui = ctx.new_page()
        try:
            p_ui.goto(f"{self.base_url}/sidepanel.html", wait_until="domcontentloaded")
            p_ui.wait_for_selector(".gear-card.recommended-focus .rec-focus-pill")

            ui_obs = p_ui.evaluate(
                """() => {
                    const res = window.sidepanelState.optimizationResult;
                    const recCard = document.querySelector(".gear-card.recommended-focus");
                    const pill = recCard ? recCard.querySelector(".rec-focus-pill") : null;
                    const arms = document.getElementById("gear-card-arms");
                    const armsChips = Array.from(
                        arms.querySelectorAll(".gear-rec-strip .rec-target-chip, .gear-all-targets-strip .rec-target-chip")
                    ).map(e => e.textContent.trim());
                    return {
                        recPiece: res.recommended_piece,
                        actionType: res.action_type,
                        pillText: pill ? pill.textContent.trim() : "",
                        pillIsResetCls: pill ? pill.classList.contains("is-reset-values") : false,
                        armsAction: res.piece_actions.arms,
                        armsChips,
                    };
                }"""
            )
            self.assertEqual(ui_obs["armsAction"], "change_effects")
            self.assertTrue(any("攻击" in c and c.startswith("+") for c in ui_obs["armsChips"]), msg=f"arms missing + 攻击: {ui_obs}")
            self.assertTrue(any("优越" in c for c in ui_obs["armsChips"]))
            self.assertTrue(any("副(" in c and "T15" in c for c in ui_obs["armsChips"]))
            self.assertFalse(any("装弹" in c for c in ui_obs["armsChips"]), msg=f"Surplus 装弹 must not appear on arms: {ui_obs}")
            if ui_obs["actionType"] == "reset_attributes":
                self.assertEqual(ui_obs["pillText"], "推荐洗数值")
                self.assertTrue(ui_obs["pillIsResetCls"])
            else:
                self.assertEqual(ui_obs["pillText"], "推荐洗词条")
                self.assertFalse(ui_obs["pillIsResetCls"])

            # Mutate head/torso/legs to satisfied tiers so arms is forced as recommended piece (change_effects -> 推荐洗词条)
            change_obs = p_ui.evaluate(
                """() => {
                    const gs = window.sidepanelState.gearSet;
                    gs.head.lines = [
                        { attribute: "elemental_damage", tier: 12, value: 24.96, lock_type: "module" },
                        { attribute: "atk", tier: 12, value: 12.59, lock_type: "module" },
                        { attribute: "max_ammo", tier: 12, value: 73.17, lock_type: "module" },
                    ];
                    gs.legs.lines = [
                        { attribute: "atk", tier: 8, value: 9.74, lock_type: "module" },
                        { attribute: "charge_speed", tier: 8, value: 4.04, lock_type: "none" },
                        { attribute: "elemental_damage", tier: 9, value: 20.28, lock_type: "module" },
                    ];
                    document.querySelector('#gear-card-head .slot-row[data-slot="0"] .slot-tier-select').value = "12";
                    document.querySelector('#gear-card-head .slot-row[data-slot="0"] .slot-tier-select').dispatchEvent(new Event("change", { bubbles: true }));
                    const res = window.sidepanelState.optimizationResult;
                    const pill = document.querySelector("#gear-card-arms .rec-focus-pill");
                    return {
                        recPiece: res.recommended_piece,
                        actionType: res.action_type,
                        pillText: pill ? pill.textContent.trim() : "",
                        pillDisplay: pill ? getComputedStyle(pill).display : null,
                        pillIsResetCls: pill ? pill.classList.contains("is-reset-values") : false,
                        armsChips: Array.from(document.querySelectorAll("#gear-card-arms .gear-rec-strip .rec-target-chip")).map(e => e.textContent.trim()),
                    };
                }"""
            )
            self.assertEqual(change_obs["recPiece"], "arms")
            self.assertEqual(change_obs["actionType"], "change_effects")
            self.assertNotEqual(change_obs["pillDisplay"], "none")
            self.assertEqual(change_obs["pillText"], "推荐洗词条")
            self.assertFalse(change_obs["pillIsResetCls"])
            self.assertTrue(any("攻击" in c and c.startswith("+") for c in change_obs["armsChips"]))
            self.assertFalse(any("装弹" in c for c in change_obs["armsChips"]))

            # Now set arms #1 to atk T1 so arms has all targets present and flips to reset_attributes -> 推荐洗数值
            reset_obs = p_ui.evaluate(
                """() => {
                    const attrSel = document.querySelector('#gear-card-arms .slot-row[data-slot="0"] .slot-attr-select');
                    attrSel.value = "atk";
                    attrSel.dispatchEvent(new Event("change", { bubbles: true }));
                    const tierSel = document.querySelector('#gear-card-arms .slot-row[data-slot="0"] .slot-tier-select');
                    tierSel.value = "1";
                    tierSel.dispatchEvent(new Event("change", { bubbles: true }));
                    const res = window.sidepanelState.optimizationResult;
                    const pill = document.querySelector("#gear-card-arms .rec-focus-pill");
                    return {
                        recPiece: res.recommended_piece,
                        actionType: res.action_type,
                        pillText: pill ? pill.textContent.trim() : "",
                        pillDisplay: pill ? getComputedStyle(pill).display : null,
                        pillIsResetCls: pill ? pill.classList.contains("is-reset-values") : false,
                    };
                }"""
            )
            self.assertEqual(reset_obs["recPiece"], "arms")
            self.assertEqual(reset_obs["actionType"], "reset_attributes")
            self.assertNotEqual(reset_obs["pillDisplay"], "none")
            self.assertEqual(reset_obs["pillText"], "推荐洗数值")
            self.assertTrue(reset_obs["pillIsResetCls"])
            self.assertEqual(p_ui.evaluate("() => window.__appErrors"), [])
        finally:
            ctx.close()

    def test_blablalink_misread_regression(self):
        inpage_src = _extract_inpage_fn_js()

        # Path 1: inPageSelfHealingExtract from sidepanel.js on mock DOM
        page = self.browser.new_page()
        try:
            page.set_content(
                """<!doctype html><html><body>
                <div role="dialog" style="width:200px;height:80px;"><h1 class="title">伺服器選擇</h1></div>
                <div class="filter-panel" style="width:200px;height:80px;"><h2 class="title">篩選</h2></div>
                <div class="nikke-detail-name" style="width:180px;height:30px;">紅蓮：暗影</div>
                </body></html>"""
            )
            res_with_real = page.evaluate(f"async () => {{ {inpage_src}; return await inPageSelfHealingExtract(); }}")
            self.assertEqual(res_with_real["character_name"], "紅蓮：暗影")

            page.set_content(
                """<!doctype html><html><body>
                <div class="modal" style="width:200px;height:80px;"><div class="title">伺服器選擇</div></div>
                <div class="filter-box" style="width:200px;height:80px;"><div class="title">篩選</div></div>
                <div class="nikke-detail-name" style="width:120px;height:24px;">伺服器選擇</div>
                <div class="nikke-name" style="width:120px;height:24px;">篩選</div>
                </body></html>"""
            )
            res_only_bad = page.evaluate(f"async () => {{ {inpage_src}; return await inPageSelfHealingExtract(); }}")
            self.assertEqual(res_only_bad["character_name"], "")
        finally:
            page.close()

        # Path 2: Live content.js execution on served /nikke mock route
        page2 = self.browser.new_page()
        try:
            def _serve_mock_nikke(route):
                route.fulfill(
                    status=200,
                    content_type="text/html; charset=utf-8",
                    body="""<!doctype html><html><head><title>BlablaLink</title></head><body>
                    <div role="dialog" style="width:200px;height:80px;"><h1 class="title">伺服器選擇</h1></div>
                    <div class="filter-panel" style="width:200px;height:80px;"><h2 class="title">篩選</h2></div>
                    </body></html>""",
                )

            page2.route("**/nikke**", _serve_mock_nikke)
            page2.add_init_script(
                """
                window.__sentMessages = [];
                window.__contentListeners = [];
                window.chrome = {
                    runtime: {
                        onMessage: { addListener: (fn) => window.__contentListeners.push(fn) },
                        sendMessage: (msg, cb) => { window.__sentMessages.push(msg); if (cb) cb({}); },
                        getURL: (p) => p
                    }
                };
                """
            )
            page2.goto(f"{self.base_url}/nikke?nikke=", wait_until="domcontentloaded")
            page2.add_script_tag(url=f"{self.base_url}/content.js")
            force_res = page2.evaluate(
                """() => new Promise((resolve) => {
                    const fn = window.__contentListeners[0];
                    fn({ type: "FORCE_EXTRACT" }, {}, (resp) => resolve({
                        resp,
                        sentCount: window.__sentMessages.length
                    }));
                })"""
            )
            self.assertTrue(force_res["resp"]["success"])
            payload = force_res["resp"]["payload"]
            self.assertIsNone(payload)
            self.assertEqual(force_res["sentCount"], 0)
        finally:
            page2.close()

        # Path 3: Sidepanel init() strips stale invalid localStorage profiles & ignores invalid NIKKE_GEAR_UPDATE
        stale_store = {
            "activeCharacterId": "bad1",
            "activeTemplateId": "standard_dps",
            "strategyMode": "speed",
            "lockMode": "smart",
            "calcScope": "piece",
            "characters": {
                "bad1": {
                    "id": "bad1",
                    "name": "伺服器選擇",
                    "template_id": "standard_dps",
                    "gear_set": {
                        p: {"lines": [{"attribute": None, "tier": 11, "lock_type": "none"} for _ in range(3)]}
                        for p in constants.PIECES
                    },
                },
                "bad2": {
                    "id": "bad2",
                    "name": "篩選",
                    "template_id": "standard_dps",
                    "gear_set": {
                        p: {"lines": [{"attribute": None, "tier": 11, "lock_type": "none"} for _ in range(3)]}
                        for p in constants.PIECES
                    },
                },
                "good1": {
                    "id": "good1",
                    "name": "神罰",
                    "template_id": "standard_dps",
                    "gear_set": {
                        p: {"lines": [{"attribute": None, "tier": 11, "lock_type": "none"} for _ in range(3)]}
                        for p in constants.PIECES
                    },
                },
            },
        }
        ctx3 = self._new_sidepanel_context({"nikke_sidepanel_profiles_v2": json.dumps(stale_store, ensure_ascii=False)})
        page3 = ctx3.new_page()
        try:
            page3.goto(f"{self.base_url}/sidepanel.html", wait_until="domcontentloaded")
            page3.wait_for_selector("#character-select")

            # Dispatch invalid NIKKE_GEAR_UPDATE messages (no gear, no nikke_id)
            names_after = page3.evaluate(
                """() => {
                    for (const badName of ["伺服器選擇", "篩選", "服务器选择", "筛选"]) {
                        for (const fn of window.__chromeOnMessageListeners) {
                            fn({ type: "NIKKE_GEAR_UPDATE", payload: { character_name: badName } }, {}, () => {});
                        }
                    }
                    const chars = window.sidepanelState.characters || {};
                    const selectOpts = Array.from(document.querySelectorAll("#character-select option")).map(o => o.textContent.trim());
                    return {
                        charNames: Object.values(chars).map(c => c.name),
                        selectOpts,
                    };
                }"""
            )
            for bad in ("伺服器選擇", "篩選", "服务器选择", "筛选"):
                self.assertNotIn(bad, names_after["charNames"])
                self.assertTrue(all(bad not in opt for opt in names_after["selectOpts"]))
            self.assertIn("神罰", names_after["charNames"])
        finally:
            ctx3.close()


if __name__ == "__main__":
    unittest.main()
