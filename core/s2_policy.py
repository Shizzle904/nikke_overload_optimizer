"""
Stage-2 (Reset Attributes) Keep-Old vs Apply-New policy model for UI guidance (v2.1).

Provides:
  * ``S2PolicyModel``: a compact tier-class MDP (<= 4^3 states, modules only) that scores any
    concrete tier vector, supporting "met but still unlocked" slots via a one-step roll-0 value.
  * ``decide_keep_or_apply``: whole-roll verdict (the in-game choice applies to ALL unlocked slots at once).
  * ``build_s2_policy_hints``: slot statuses (hold_low / seek_downgrade / delayed_unlock / normal),
    estimated saving vs the greedy "lock on hit, never downgrade" baseline, banner text.

Mirrored 1:1 in extension/shared/core/s2_policy.js.
"""

from typing import Any, Dict, List, Optional, Sequence, Tuple

from .constants import REROLL_MODULE_COST
from .mechanics import get_conditional_tier_probs

_REP_TIER = (1, 6, 11)
_EPS = 1e-9
HIGH_REQ_TIER = 11


def tier_class(tier: int, req_t: int) -> int:
    """0=L (T1-5), 1=M (T6-10), 2=H (T11..req-1), 3=S (>= req)."""
    if tier >= req_t:
        return 3
    if tier <= 5:
        return 0
    if tier <= 10:
        return 1
    return 2


def _class_probs(cur_tier: int, req_t: int) -> List[float]:
    cp = get_conditional_tier_probs(exclude_tier=cur_tier)
    acc = [0.0, 0.0, 0.0, 0.0]
    for t in range(1, 16):
        p = cp[t - 1]
        if p > 0.0:
            acc[tier_class(t, req_t)] += p
    return acc


def _roll_cost(num_locks: int) -> float:
    return float(REROLL_MODULE_COST.get(min(2, max(0, int(num_locks))), 1))


class S2PolicyModel:
    """Tier-class MDP over unlocked target slots; met slots in a class state count as locked."""

    def __init__(self, req_tiers: Sequence[int], base_locks: int):
        self.req = [max(1, min(15, int(r))) for r in req_tiers]
        self.n = len(self.req)
        self.base = min(2, max(0, int(base_locks)))
        self.valid: List[List[int]] = []
        self.rep_probs: List[Dict[int, List[float]]] = []
        for rt in self.req:
            vc: List[int] = []
            pm: Dict[int, List[float]] = {}
            for c, lo in ((0, 1), (1, 6), (2, 11)):
                if rt > lo:
                    vc.append(c)
                    pm[c] = _class_probs(_REP_TIER[c], rt)
            vc.append(3)
            self.valid.append(vc)
            self.rep_probs.append(pm)
        self.v_opt: Dict[Tuple[int, ...], float] = {}
        self.v_greedy: Dict[Tuple[int, ...], float] = {}
        self._solve()

    def _states(self) -> List[Tuple[int, ...]]:
        out: List[Tuple[int, ...]] = [()]
        for i in range(self.n):
            out = [s + (c,) for s in out for c in self.valid[i]]
        return out

    def state_cost(self, st: Tuple[int, ...]) -> float:
        return _roll_cost(self.base + sum(1 for c in st if c == 3))

    def _outcomes(self, st: Tuple[int, ...]) -> List[Tuple[Tuple[int, ...], float]]:
        res: List[Tuple[Tuple[int, ...], float]] = [((), 1.0)]
        for i, c in enumerate(st):
            if c == 3:
                res = [(v + (3,), p) for v, p in res]
                continue
            probs = self.rep_probs[i][c]
            nxt: List[Tuple[Tuple[int, ...], float]] = []
            for v, p in res:
                for c2 in range(4):
                    q = probs[c2]
                    if q > 1e-12:
                        nxt.append((v + (c2,), p * q))
            res = nxt
        return res

    def _solve(self) -> None:
        states = self._states()
        by_unmet: Dict[int, List[Tuple[int, ...]]] = {}
        for st in states:
            by_unmet.setdefault(sum(1 for c in st if c < 3), []).append(st)
        outs = {st: self._outcomes(st) for st in states}
        for table, greedy in ((self.v_opt, False), (self.v_greedy, True)):
            for k in sorted(by_unmet.keys()):
                group = by_unmet[k]
                for st in group:
                    table[st] = 0.0 if k == 0 else 1e6
                if k == 0:
                    continue
                for _ in range(80):
                    diff = 0.0
                    for st in group:
                        v_cur = table[st]
                        met_cur = sum(1 for c in st if c == 3)
                        p_keep = 0.0
                        acc = 0.0
                        for n_st, pr in outs[st]:
                            if n_st == st:
                                p_keep += pr
                                continue
                            vn = table[n_st]
                            if greedy:
                                take = sum(1 for c in n_st if c == 3) > met_cur
                            else:
                                take = vn < v_cur - 1e-12
                            if take:
                                acc += pr * vn
                            else:
                                p_keep += pr
                        v_new = (self.state_cost(st) + acc) / max(1e-9, 1.0 - p_keep)
                        diff = max(diff, abs(v_new - v_cur))
                        table[st] = v_new
                    if diff < 1e-10:
                        break

    def lock_form(self, tiers: Sequence[int]) -> Tuple[int, ...]:
        return tuple(tier_class(int(t), self.req[i]) for i, t in enumerate(tiers))

    def evaluate(self, tiers: Sequence[int]) -> Dict[str, Any]:
        """Expected remaining modules from a concrete tier vector (all slots currently unlocked)."""
        st = self.lock_form(tiers)
        v_lock = self.v_opt.get(st, 0.0)
        met = [i for i, c in enumerate(st) if c == 3]
        if not met or len(met) == self.n:
            return {"value": v_lock, "lock_now": True, "v_lock": v_lock, "v_roll": v_lock}
        # Roll-0 option: keep met slots unlocked and roll every slot together at base cost
        outs: List[Tuple[Tuple[int, ...], float]] = [((), 1.0)]
        for i, t in enumerate(tiers):
            probs = _class_probs(int(t), self.req[i])
            nxt = []
            for v, p in outs:
                for c2 in range(4):
                    q = probs[c2]
                    if q > 1e-12:
                        nxt.append((v + (c2,), p * q))
            outs = nxt
        c0 = _roll_cost(self.base)
        r_val = v_lock
        for _ in range(80):
            acc = 0.0
            p_keep = 0.0
            for n_st, pr in outs:
                vn = self.v_opt.get(n_st, 0.0)
                if vn < r_val - 1e-12:
                    acc += pr * vn
                else:
                    p_keep += pr
            r_new = (c0 + acc) / max(1e-9, 1.0 - p_keep)
            if abs(r_new - r_val) < 1e-10:
                r_val = r_new
                break
            r_val = r_new
        lock_now = v_lock <= r_val + _EPS
        return {"value": min(v_lock, r_val), "lock_now": lock_now, "v_lock": v_lock, "v_roll": r_val}

    def greedy_value(self, tiers: Sequence[int]) -> float:
        return self.v_greedy.get(self.lock_form(tiers), 0.0)


_MODEL_CACHE: Dict[Tuple[Tuple[int, ...], int], S2PolicyModel] = {}


def get_model(req_tiers: Sequence[int], base_locks: int) -> S2PolicyModel:
    key = (tuple(int(r) for r in req_tiers), min(2, max(0, int(base_locks))))
    m = _MODEL_CACHE.get(key)
    if m is None:
        m = S2PolicyModel(key[0], key[1])
        if len(_MODEL_CACHE) > 256:
            _MODEL_CACHE.clear()
        _MODEL_CACHE[key] = m
    return m


def decide_keep_or_apply(
    req_tiers: Sequence[int], base_locks: int, old_tiers: Sequence[int], new_tiers: Sequence[int]
) -> Dict[str, Any]:
    """Whole-roll verdict: 'apply' (应用新数值) or 'keep' (保留原数值), plus which met slots to lock."""
    model = get_model(req_tiers, base_locks)
    ev_old = model.evaluate(old_tiers)
    ev_new = model.evaluate(new_tiers)
    apply_new = ev_new["value"] < ev_old["value"] - 1e-6
    new_cls = model.lock_form(new_tiers)
    old_cls = model.lock_form(old_tiers)
    lock_slots: List[int] = []
    hold_unlocked: List[int] = []
    if apply_new:
        met_new = [i for i, c in enumerate(new_cls) if c == 3]
        if ev_new["lock_now"]:
            lock_slots = met_new
        else:
            hold_unlocked = met_new
    n_met_new = sum(1 for c in new_cls if c == 3)
    if not apply_new:
        reason = "keep"
    elif n_met_new == model.n:
        reason = "done"
    elif any(new_cls[i] == 3 and old_cls[i] < 3 for i in range(model.n)):
        reason = "hit"
    elif any(new_cls[i] == 0 and old_cls[i] in (1, 2) for i in range(model.n)):
        reason = "downgrade"
    else:
        reason = "improve"
    return {
        "apply": bool(apply_new),
        "reason": reason,
        "lock_slots": lock_slots,
        "hold_unlocked": hold_unlocked,
        "value_old": round(ev_old["value"], 2),
        "value_new": round(ev_new["value"], 2),
        "saving": round(max(0.0, ev_old["value"] - ev_new["value"]), 2),
    }


def build_s2_policy_hints(slots: List[Dict[str, Any]], base_locks: int) -> Dict[str, Any]:
    """
    `slots`: list of {slot, attr, attr_short, cur_tier, req_tier} for unlocked target slots (slot order).
    """
    empty = {
        "active": False, "downgrade_active": False, "delayed_lock_active": False,
        "estimated_saving_modules": 0.0, "slots": [], "banner_text": "",
        "model": {"req_tiers": [], "base_locks": int(base_locks), "cur_tiers": [], "slot_indices": []},
    }
    if not slots:
        return empty
    req = [int(s["req_tier"]) for s in slots]
    cur = [int(s["cur_tier"]) for s in slots]
    model = get_model(req, base_locks)
    ev = model.evaluate(cur)
    greedy = model.greedy_value(cur)
    saving = round(max(0.0, greedy - ev["value"]), 1)
    st = model.lock_form(cur)
    any_unmet = any(c < 3 for c in st)
    out_slots: List[Dict[str, Any]] = []
    for i, s in enumerate(slots):
        c = st[i]
        status = "normal"
        tip = ""
        if c == 3:
            if any_unmet and not ev["lock_now"]:
                status = "delayed_unlock"
                tip = "暂不锁：维持低单抽成本，等同件难槽达标后再补洗"
        elif req[i] >= HIGH_REQ_TIER:
            if c == 0:
                status = "hold_low"
                tip = "已在 T1~T5 低档：没洗到目标时点【保留】，别升到中高档"
            else:
                status = "seek_downgrade"
                tip = "洗出 T1~T5 时点【应用】降到低档，下一抽命中率更高"
        out_slots.append({
            "slot": int(s["slot"]), "attr": s.get("attr"), "attr_short": s.get("attr_short", ""),
            "current_tier": cur[i], "req_tier": req[i], "tier_class": ["L", "M", "H", "S"][c],
            "status": status, "tip": tip,
        })
    downgrade_active = any(o["status"] in ("hold_low", "seek_downgrade") for o in out_slots)
    delayed_active = any(o["status"] == "delayed_unlock" for o in out_slots)
    active = (downgrade_active and saving >= 1.0) or delayed_active

    banner = ""
    if active:
        parts: List[str] = []
        if delayed_active:
            d = [o for o in out_slots if o["status"] == "delayed_unlock"]
            parts.append("暂不锁 " + "、".join(f"#{o['slot'] + 1}" for o in d) + "，先一起洗难槽")
        seek = [o for o in out_slots if o["status"] == "seek_downgrade"]
        hold = [o for o in out_slots if o["status"] == "hold_low"]
        if seek:
            parts.append("、".join(f"#{o['slot'] + 1}" for o in seek) + " 洗出 T1~T5 点【应用】")
        if hold:
            parts.append("、".join(f"#{o['slot'] + 1}" for o in hold) + " 没中就点【保留】守住低档")
        banner = "卡低档提率：" + "；".join(parts)
        if saving >= 1.0:
            banner += f"，预计省 ~{saving:.1f} 石"
    return {
        "active": bool(active),
        "downgrade_active": bool(downgrade_active),
        "delayed_lock_active": bool(delayed_active),
        "estimated_saving_modules": saving,
        "slots": out_slots,
        "banner_text": banner,
        "model": {
            "req_tiers": req, "base_locks": int(model.base), "cur_tiers": cur,
            "slot_indices": [int(s["slot"]) for s in slots],
        },
    }
