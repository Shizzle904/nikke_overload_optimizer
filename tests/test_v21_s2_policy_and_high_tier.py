"""
v2.1 regression: Stage-2 Keep/Apply policy hints, whole-roll verdicts, and high-tier discard notice.
Verifies behaviour plus exact Python <-> Node.js parity of the new solver outputs.
"""

import json
import os
import subprocess
import sys
import unittest

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from core.mechanics import GearState, LineState  # noqa: E402
from core.optimizer import OverloadOptimizer  # noqa: E402
from core.s2_policy import build_s2_policy_hints, decide_keep_or_apply, get_model  # noqa: E402

CORE_JS = os.path.join(ROOT_DIR, "extension", "shared", "core.js")


def _gear(specs):
    return [{"attribute": a, "tier": t, "lock_type": lt} for a, t, lt in specs]


def _to_py(raw):
    return {p: GearState([LineState(l["attribute"], l["tier"], l["lock_type"]) for l in lines]) for p, lines in raw.items()}


def _node(js_body, payload):
    code = (
        f"const core = require({json.dumps(CORE_JS)});\n"
        f"const data = {json.dumps(payload, ensure_ascii=False)};\n"
        + js_body
    )
    res = subprocess.run(["node", "-e", code], capture_output=True, text=True, encoding="utf-8")
    if res.returncode != 0:
        raise AssertionError(res.stderr)
    return json.loads(res.stdout)


_FULL = _gear([("elemental_damage", 11, "module"), ("atk", 8, "module"), ("max_ammo", 11, "module")])
CASE_4B = {
    "head": _gear([("atk", 8, "none"), ("elemental_damage", 5, "none"), ("max_ammo", 13, "module")]),
    "torso": _FULL, "arms": _FULL, "legs": _FULL,
}
CASE_4B_TARGETS = ({"elemental_damage": 4, "atk": 4, "max_ammo": 4}, {"elemental_damage": 11, "atk": 8, "max_ammo": 11})

_T11 = _gear([("elemental_damage", 11, "module"), ("atk", 11, "module"), ("max_ammo", 11, "module")])
CASE_T15 = {
    "head": _T11, "torso": _T11, "legs": _T11,
    "arms": _gear([("atk", 15, "none"), ("def", 5, "none"), ("hit_rate", 5, "none")]),
}
CASE_T15_TARGETS = ({"elemental_damage": 4, "atk": 4, "max_ammo": 4}, {"elemental_damage": 11, "atk": 11, "max_ammo": 11})

_JS_OPT = (
    "const wrapped = {};\n"
    "for (const p of Object.keys(data.gear)) wrapped[p] = { lines: data.gear[p] };\n"
    "const res = new core.OverloadOptimizer(wrapped, data.opts).compute_next_best_action();\n"
    "process.stdout.write(JSON.stringify({locks: res.locks, action_type: res.action_type,\n"
    "  s2_policy_hints: res.s2_policy_hints, high_tier_discard: res.high_tier_discard,\n"
    "  decision_tree: res.decision_tree, expected_modules: res.expected_modules}));\n"
)


class TestS2PolicyModel(unittest.TestCase):
    def test_single_slot_downgrade_value_matches_closed_form(self):
        # From T10 toward T15 with 2 locks (3 mods/roll): keep-low policy = 3 * (1 + 0.6/0.93*88) / (1 - 0.32/0.93)
        v = get_model([15], 2).evaluate([10])["value"]
        expected = 3.0 * (1.0 + (0.60 / 0.93) * 88.0) / (1.0 - 0.32 / 0.93)
        self.assertAlmostEqual(v, expected, delta=0.05)

    def test_single_slot_verdicts(self):
        self.assertTrue(decide_keep_or_apply([15], 2, [10], [3])["apply"])
        self.assertEqual(decide_keep_or_apply([15], 2, [10], [3])["reason"], "downgrade")
        self.assertFalse(decide_keep_or_apply([15], 2, [3], [8])["apply"])
        self.assertEqual(decide_keep_or_apply([15], 2, [3], [15])["reason"], "done")

    def test_case_4b_whole_roll_verdicts(self):
        # Slot A: atk T8 (met, unlocked, req 8); slot B: ele T5 (req 11); 1 perm lock elsewhere
        hit = decide_keep_or_apply([8, 11], 1, [8, 5], [3, 12])
        self.assertTrue(hit["apply"])
        self.assertEqual(hit["reason"], "hit")
        self.assertEqual(hit["lock_slots"], [1])
        self.assertFalse(decide_keep_or_apply([8, 11], 1, [8, 5], [9, 7])["apply"])
        self.assertTrue(decide_keep_or_apply([8, 11], 1, [3, 7], [2, 3])["apply"])

    def test_case_4b_hints(self):
        h = build_s2_policy_hints(
            [
                {"slot": 0, "attr": "atk", "attr_short": "攻击", "cur_tier": 8, "req_tier": 8},
                {"slot": 1, "attr": "elemental_damage", "attr_short": "优越", "cur_tier": 5, "req_tier": 11},
            ],
            1,
        )
        self.assertTrue(h["active"])
        self.assertTrue(h["delayed_lock_active"])
        self.assertEqual([s["status"] for s in h["slots"]], ["delayed_unlock", "hold_low"])
        self.assertGreater(h["estimated_saving_modules"], 5.0)
        self.assertIn("暂不锁 #1", h["banner_text"])

    def test_low_threshold_stays_quiet(self):
        h = build_s2_policy_hints([{"slot": 0, "attr": "atk", "attr_short": "攻击", "cur_tier": 7, "req_tier": 8}], 2)
        self.assertFalse(h["active"])
        self.assertEqual(h["banner_text"], "")


class TestOptimizerOutputsAndParity(unittest.TestCase):
    def _py(self, raw, targets, tiers, **kw):
        return OverloadOptimizer(_to_py(raw), targets, tiers, **kw).compute_next_best_action()

    def _js(self, raw, targets, tiers, **kw):
        opts = {"target_counts": targets, "min_tiers": tiers}
        opts.update(kw)
        return _node(_JS_OPT, {"gear": raw, "opts": opts})

    def test_case_4b_hints_and_tree_parity(self):
        py = self._py(CASE_4B, *CASE_4B_TARGETS, lock_mode="module")
        js = self._js(CASE_4B, *CASE_4B_TARGETS, lock_mode="module")
        self.assertEqual(py["action_type"], "reset_attributes")
        self.assertTrue(py["s2_policy_hints"]["active"])
        self.assertEqual(js["s2_policy_hints"]["slots"], py["s2_policy_hints"]["slots"])
        self.assertEqual(js["s2_policy_hints"]["banner_text"], py["s2_policy_hints"]["banner_text"])
        self.assertEqual(js["s2_policy_hints"]["model"], py["s2_policy_hints"]["model"])
        self.assertEqual(js["decision_tree"], py["decision_tree"])
        self.assertIn("缓锁", [n["tag"] for n in py["decision_tree"]])

    def test_high_tier_discard_notice_and_protection_parity(self):
        py = self._py(CASE_T15, *CASE_T15_TARGETS)
        js = self._js(CASE_T15, *CASE_T15_TARGETS)
        htd = py["high_tier_discard"]
        self.assertTrue(htd["active"])
        self.assertFalse(htd["protected"])
        self.assertEqual(py["locks"], [])
        self.assertEqual(htd["slots"][0]["tier"], 15)
        self.assertGreater(htd["saving_modules"], 10.0)
        self.assertEqual(js["high_tier_discard"], htd)

        py_p = self._py(CASE_T15, *CASE_T15_TARGETS, protect_high_tier=True)
        js_p = self._js(CASE_T15, *CASE_T15_TARGETS, protect_high_tier=True)
        self.assertEqual(py_p["locks"], [0])
        self.assertTrue(py_p["high_tier_discard"]["protected"])
        self.assertEqual(js_p["locks"], py_p["locks"])
        self.assertAlmostEqual(js_p["expected_modules"], py_p["expected_modules"], places=1)

    def test_verdict_parity_grid(self):
        cases = []
        for req, base in (([15], 2), ([12], 2), ([8, 11], 1), ([11, 11], 1), ([9, 12, 11], 0)):
            n = len(req)
            olds = [[10] * n, [3] * n, [min(14, r) for r in req]]
            news = [[2] * n, [7] * n, [r for r in req], [12] * n]
            for o in olds:
                for nw in news:
                    cases.append((req, base, o, nw))
        py = [decide_keep_or_apply(*c) for c in cases]
        js = _node(
            "process.stdout.write(JSON.stringify(data.cases.map(c => core.s2_decide_keep_or_apply(c[0], c[1], c[2], c[3]))));\n",
            {"cases": cases},
        )
        for c, a, b in zip(cases, py, js):
            self.assertEqual(a["apply"], b["apply"], c)
            self.assertEqual(a["reason"], b["reason"], c)
            self.assertEqual(a["lock_slots"], b["lock_slots"], c)
            self.assertAlmostEqual(a["value_new"], b["value_new"], places=1, msg=str(c))


if __name__ == "__main__":
    unittest.main()
