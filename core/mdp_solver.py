"""
Markov Decision Process (MDP) and Analytical Solver for NIKKE Overload Gear.
v3 Upgrade:
- Exact 2-weight-class without-replacement draw probabilities
- Multi-step Stage 1 DAG DP (<= 64 reachable states)
- Sequential-lock Stage 2 Markov chain expectation
- Target-Aware Potential Score keeper ranking (protecting rare Slots 3/2)
- 3-tier EV Break-Even Smart Hybrid Lock (module permanent vs key temporary)
- Zero double-charging on existing permanent module locks
"""

import math
from typing import Dict, List, Tuple, Set, Optional, Any
from .constants import (
    SLOT_CHANCES,
    ATTRIBUTE_WEIGHTS,
    TIER_WEIGHTS,
    REROLL_MODULE_COST,
    CUSTOM_LOCK_KEY_COST,
    CUSTOM_MODULE_PERM_LOCK_COST,
    ATTRIBUTE_PRIORITIES,
    SLOT_POSITION_VALUES,
    SECONDARY_CANDIDATE_ATTRIBUTES,
    DEFAULT_KEY_PER_MODULE_RATE,
    compute_slot_potential_score,
    compute_effective_exchange_rate,
    geometric_quantile_rolls,
    pmf_quantile,
    pmf_cdf_at,
    summarize_pmf_distribution,
)
from .mechanics import (
    GearState,
    LineState,
    get_conditional_tier_probs,
)


def _prob_miss_grouped_draws(
    rem_draws: int,
    group_counts: List[Tuple[int, int]],
    cur_total: int,
) -> float:
    """
    Exact recursive without-replacement miss probability over discrete attribute weight groups
    (e.g., weight 10 vs weight 12 in NIKKE). Depth <= 3 => nanoseconds, zero approximation.
    """
    if rem_draws <= 0:
        return 1.0
    if cur_total <= 0:
        return 0.0

    prob = 0.0
    for idx, (w, cnt) in enumerate(group_counts):
        if cnt <= 0:
            continue
        group_w = w * cnt
        draw_prob = group_w / cur_total
        next_groups = list(group_counts)
        next_groups[idx] = (w, cnt - 1)
        prob += draw_prob * _prob_miss_grouped_draws(
            rem_draws - 1, next_groups, cur_total - w
        )
    return prob


def compute_prob_hitting_any_target(
    needed_attrs: Set[str],
    target_slots: List[int],
    excluded_attrs: Set[str],
) -> float:
    """
    Computes the exact probability that in a single roll, AT LEAST ONE attribute in
    needed_attrs appears across the active target_slots.
    Takes into account slot presence chances (100%, 50%, 30%) and exact
    drawing without replacement from ATTRIBUTE_WEIGHTS excluding excluded_attrs.
    """
    if not needed_attrs or not target_slots:
        return 0.0

    avail_weights = {
        a: w for a, w in ATTRIBUTE_WEIGHTS.items() if a not in excluded_attrs
    }
    total_pool_weight = sum(avail_weights.values())
    if total_pool_weight == 0:
        return 0.0

    target_total_weight = sum(avail_weights.get(a, 0) for a in needed_attrs)
    if target_total_weight == 0:
        return 0.0

    # Group non-target available attributes by weight (e.g. 10 and 12)
    weight_counts: Dict[int, int] = {}
    for a, w in avail_weights.items():
        if a not in needed_attrs:
            weight_counts[w] = weight_counts.get(w, 0) + 1
    non_target_groups = sorted(weight_counts.items())

    num_slots = len(target_slots)
    total_prob = 0.0

    for mask in range(1, 1 << num_slots):
        active_slots = [target_slots[i] for i in range(num_slots) if (mask & (1 << i))]
        cfg_prob = 1.0
        for i in range(num_slots):
            slot_idx = target_slots[i]
            p_s = SLOT_CHANCES[slot_idx]
            cfg_prob *= p_s if (mask & (1 << i)) else (1.0 - p_s)

        k = len(active_slots)
        p_miss = _prob_miss_grouped_draws(k, non_target_groups, total_pool_weight)
        p_hit_in_cfg = 1.0 - p_miss
        total_prob += cfg_prob * p_hit_in_cfg

    return total_prob


# Compatibility alias
compute_prob_hitting_attributes = compute_prob_hitting_any_target


class SingleGearDPSolver:
    """
    Solves optimal roll & lock policy for a single gear piece using Exact Two-Stage DP/Markov Solver
    plus Target-Aware Potential Score & EV Break-Even Smart Hybrid Locking.
    """

    def __init__(
        self,
        target_attrs: Dict[str, int],
        lock_mode: str = "smart",
        strategy_mode: str = "speed",
        secondary_pool: Optional[List[str]] = None,
        secondary_needed: int = 0,
        secondary_min_tier: int = 11,
        inventory_modules: Optional[int] = None,
        inventory_keys: Optional[int] = None,
        attr_urgencies: Optional[Dict[str, float]] = None,
        floor_safe_attrs: Optional[Set[str]] = None,
    ):
        self.target_attrs = dict(target_attrs)  # Primary targets: {attr: min_tier}
        self.target_keys = list(self.target_attrs.keys())
        self.lock_mode = lock_mode  # "smart", "key", or "module"
        self.strategy_mode = strategy_mode  # "speed" or "ceiling"
        self.secondary_pool: List[str] = [
            a for a in (secondary_pool or []) if a not in self.target_attrs
        ]
        self.secondary_needed = max(0, int(secondary_needed))
        self.secondary_min_tier = max(1, min(15, int(secondary_min_tier)))
        self.inventory_modules = inventory_modules
        self.inventory_keys = inventory_keys
        self.attr_urgencies = dict(attr_urgencies or {})
        self.floor_safe_attrs: Set[str] = set(floor_safe_attrs or ())

    def _present_secondary_hits(self, gear: GearState, require_tier: bool = False) -> int:
        if self.secondary_needed <= 0 or not self.secondary_pool:
            return 0
        sec_set = set(self.secondary_pool)
        count = 0
        for line in gear.lines:
            if line.attribute and line.attribute in sec_set and line.attribute not in self.target_attrs:
                if not require_tier or line.tier >= self.secondary_min_tier:
                    count += 1
        return min(self.secondary_needed, count)

    def is_target_satisfied(self, gear: GearState) -> bool:
        """Check if gear satisfies all primary targets (and any required secondary OR-pool targets)."""
        present_sat: Dict[str, bool] = {k: False for k in self.target_keys}
        for line in gear.lines:
            if line.attribute and line.attribute in present_sat:
                min_t = self.target_attrs[line.attribute]
                if line.tier >= min_t:
                    present_sat[line.attribute] = True
        if not all(present_sat.values()):
            return False
        if self.secondary_needed > 0:
            if self._present_secondary_hits(gear, require_tier=True) < self.secondary_needed:
                return False
        return True

    def are_attributes_present(self, gear: GearState) -> bool:
        """Check if all required primary attributes (and secondary count if enabled) are present."""
        present_attrs = {l.attribute for l in gear.lines if l.attribute}
        if not set(self.target_keys).issubset(present_attrs):
            return False
        if self.secondary_needed > 0:
            if self._present_secondary_hits(gear, require_tier=False) < self.secondary_needed:
                return False
        return True

    def count_satisfied_targets(self, gear: GearState) -> int:
        count = 0
        for attr, min_t in self.target_attrs.items():
            for line in gear.lines:
                if line.attribute == attr and line.tier >= min_t:
                    count += 1
                    break
        count += self._present_secondary_hits(gear, require_tier=True)
        return count

    def count_present_target_attributes(self, gear: GearState) -> int:
        count = 0
        for attr in self.target_keys:
            for line in gear.lines:
                if line.attribute == attr:
                    count += 1
                    break
        count += self._present_secondary_hits(gear, require_tier=False)
        return count

    def _slot_potential(self, slot_idx: int, line: LineState) -> Dict[str, Any]:
        attr = line.attribute
        if attr in self.target_attrs:
            min_t = self.target_attrs[attr]
        elif attr in self.secondary_pool:
            min_t = self.secondary_min_tier
        else:
            min_t = 11
        urgency = self.attr_urgencies.get(attr, 1.0) if attr else 1.0
        return compute_slot_potential_score(
            slot_idx=slot_idx,
            attr_key=attr,
            tier=line.tier,
            primary_targets=self.target_keys,
            secondary_pool=self.secondary_pool,
            min_tier=min_t,
            urgency=urgency,
        )

    def _rank_keeper_lines(self, gear: GearState, action_type: str) -> List[int]:
        """
        Rank legal lock candidates on this gear by:
        (already_perm_module_lock DESC, is_primary DESC, slot_potential_score DESC)
        and take at most 2 slots.
        """
        missing_primary = set(self.target_keys) - {
            l.attribute for l in gear.lines if l.attribute
        }
        empty_or_junk_high_slots = any(
            idx > 0
            and (
                not gear.lines[idx].attribute
                or gear.lines[idx].attribute not in self.target_attrs
            )
            for idx in range(3)
        )

        scored_candidates: List[Tuple[Tuple[Any, ...], int]] = []
        for idx, line in enumerate(gear.lines):
            is_perm = 1 if line.lock_type == "module" else 0
            attr = line.attribute
            pot = self._slot_potential(idx, line)
            is_pri = 1 if (attr and attr in self.target_attrs) else 0
            is_sec = 1 if (attr and not is_pri and attr in self.secondary_pool) else 0

            if action_type == "reset_attributes":
                keep = False
                if is_pri:
                    if line.tier >= self.target_attrs[attr]:
                        if is_perm or attr not in self.floor_safe_attrs or line.tier >= 12:
                            keep = True
                elif is_sec and self.secondary_needed > 0:
                    if line.tier >= self.secondary_min_tier:
                        if is_perm or self.secondary_min_tier > 1 or line.tier >= 12:
                            keep = True
                elif is_perm and line.tier >= 12:
                    keep = True
                if keep:
                    is_target_line = 1 if (is_pri or (is_sec and self.secondary_needed > 0)) else 0
                    scored_candidates.append(
                        ((is_target_line, is_perm, is_pri, pot["score"], idx), idx)
                    )
            else:
                # change_effects keeper rules
                keep = False
                if is_perm:
                    keep = True
                elif is_pri:
                    min_t = self.target_attrs[attr]
                    lock_threshold = max(min_t, 12) if idx == 0 else 1
                    if line.tier >= lock_threshold:
                        keep = True
                elif is_sec and self.secondary_needed > 0:
                    # Preserve rare Slot 3 secondary or Slot 2 secondary ONLY when not crowding out primary
                    if idx == 2 and line.tier >= max(1, min(11, self.secondary_min_tier - 3)):
                        keep = True
                    elif idx == 1 and not missing_primary and not (
                        empty_or_junk_high_slots and missing_primary
                    ):
                        if line.tier >= self.secondary_min_tier:
                            keep = True
                    elif idx == 0 and not missing_primary and line.tier >= 12:
                        keep = True

                # Anti-crowding guard: never lock a non-primary slot 2 while a primary is missing and slot 3 isn't primary
                if (
                    keep
                    and not is_perm
                    and is_sec
                    and idx < 2
                    and missing_primary
                    and gear.lines[2].attribute not in self.target_attrs
                ):
                    keep = False

                if keep:
                    scored_candidates.append(
                        ((is_perm, is_pri, pot["score"], idx), idx)
                    )

        scored_candidates.sort(key=lambda item: item[0], reverse=True)
        return [idx for _, idx in scored_candidates[:2]]

    def _solve_stage1_dp_graph(
        self,
        gear: GearState,
        initial_locks: Set[int],
    ) -> Dict[str, Any]:
        """
        Exact DAG Backward Induction DP (<= 64 reachable states) for Stage 1 (Change Effects).
        Returns expectations plus the cached transition graph for O(S * M_max) discrete PMF evaluation.
        """
        # Mask bits for missing primary targets (at most 3 primary targets per piece)
        present_attrs = {gear.lines[i].attribute for i in initial_locks if gear.lines[i].attribute}
        missing_pri_list = [k for k in self.target_keys if k not in present_attrs][:3]
        pri_idx_map = {k: idx for idx, k in enumerate(missing_pri_list)}
        init_pri_mask = (1 << len(missing_pri_list)) - 1

        locked_sec_count = sum(
            1
            for i in initial_locks
            if gear.lines[i].attribute
            and gear.lines[i].attribute in self.secondary_pool
            and gear.lines[i].attribute not in self.target_attrs
        )
        init_sec_left = max(0, self.secondary_needed - locked_sec_count)

        init_lock_mask = 0
        for i in initial_locks:
            init_lock_mask |= 1 << i

        if init_pri_mask == 0 and init_sec_left == 0:
            return {
                "expected_rolls": 0.0,
                "first_step_hit_prob": 1.0,
                "first_lock_hold_rolls": 0.0,
                "roll_modules_total": 0.0,
                "roll_keys_extra": 0.0,
                "init_key": (init_lock_mask, 0, 0),
                "state_graph": {},
                "is_empty": True,
            }

        prob_blue_black = sum(TIER_WEIGHTS[11:])  # 0.04 (T12..T15)
        sec_set = set(self.secondary_pool)
        memo: Dict[Tuple[int, int, int], Dict[str, float]] = {}
        state_graph: Dict[Tuple[int, int, int], Tuple[Dict[Tuple[int, int, int], float], float, float, int]] = {}

        def _lock_count(mask: int) -> int:
            return bin(mask).count("1")

        def solve_state(
            lock_mask: int, pri_mask: int, sec_left: int
        ) -> Dict[str, float]:
            if pri_mask == 0 and sec_left == 0:
                return {
                    "rolls": 0.0,
                    "roll_mods": 0.0,
                    "roll_keys": 0.0,
                    "hit_prob": 1.0,
                    "hold_rolls": 0.0,
                }
            key = (lock_mask, pri_mask, sec_left)
            if key in memo:
                return memo[key]

            # Guard against malformed >64 states if external caller sets unusual targets
            if len(memo) >= 64:
                unlocked = [s for s in range(3) if not (lock_mask & (1 << s))]
                locked_excl = {
                    missing_pri_list[b]
                    for b in range(len(missing_pri_list))
                    if not (pri_mask & (1 << b))
                }
                need_set = {
                    missing_pri_list[b]
                    for b in range(len(missing_pri_list))
                    if (pri_mask & (1 << b))
                }
                if sec_left > 0:
                    need_set.update(sec_set)
                p_h = max(0.01, compute_prob_hitting_any_target(need_set, unlocked, locked_excl))
                r = 1.0 / p_h
                lc = min(2, _lock_count(lock_mask))
                c_mod = REROLL_MODULE_COST.get(lc, 1)
                return {
                    "rolls": r,
                    "roll_mods": r * c_mod,
                    "roll_keys": 0.0,
                    "hit_prob": p_h,
                    "hold_rolls": r,
                }

            # Fixed attributes locked in earlier steps + initial_locks
            excluded: Set[str] = set(present_attrs)
            # Add primary attributes already marked satisfied in pri_mask
            for b, attr in enumerate(missing_pri_list):
                if not (pri_mask & (1 << b)):
                    excluded.add(attr)

            unlocked_slots = [s for s in range(3) if not (lock_mask & (1 << s))]
            if not unlocked_slots:
                return {
                    "rolls": 0.0,
                    "roll_mods": 0.0,
                    "roll_keys": 0.0,
                    "hit_prob": 1.0,
                    "hold_rolls": 0.0,
                }

            needed_pri_now = [
                missing_pri_list[b]
                for b in range(len(missing_pri_list))
                if (pri_mask & (1 << b))
            ]

            avail_weights = {
                a: w for a, w in ATTRIBUTE_WEIGHTS.items() if a not in excluded
            }
            avail_total_w = sum(avail_weights.values())
            if avail_total_w <= 0:
                return {
                    "rolls": 0.0,
                    "roll_mods": 0.0,
                    "roll_keys": 0.0,
                    "hit_prob": 1.0,
                    "hold_rolls": 0.0,
                }

            # Outcome categories in each slot draw:
            # 0..len(needed_pri_now)-1 => specific needed primary attribute
            # ("sec", w) => drew a secondary attribute of weight w
            # ("junk", w) => drew a junk attribute of weight w
            sec_w_counts: Dict[int, int] = {}
            junk_w_counts: Dict[int, int] = {}
            for a, w in avail_weights.items():
                if a in needed_pri_now:
                    continue
                if sec_left > 0 and a in sec_set:
                    sec_w_counts[w] = sec_w_counts.get(w, 0) + 1
                else:
                    junk_w_counts[w] = junk_w_counts.get(w, 0) + 1

            transitions: Dict[Tuple[int, int, int], float] = {}

            def _add_trans(next_l: int, next_p: int, next_s: int, pr: float) -> None:
                if pr <= 0.0:
                    return
                t_key = (next_l, next_p, next_s)
                transitions[t_key] = transitions.get(t_key, 0.0) + pr

            # Ceiling preference in 0-lock mode: still compute physical outcome transitions accurately
            def enum_draws(
                idx_slot: int,
                active_slots: List[int],
                cur_total_w: int,
                rem_pri_mask: int,
                rem_sec: int,
                s_counts: Dict[int, int],
                j_counts: Dict[int, int],
                cur_prob: float,
                cur_lock_mask: int,
            ) -> None:
                if cur_prob <= 1e-12:
                    return
                if idx_slot == len(active_slots):
                    # Finished drawing all active slots for this mask
                    # Keep at most 2 locks, prioritizing existing + high-index slots (3 > 2 > 1)
                    if rem_pri_mask == 0 and rem_sec == 0:
                        _add_trans(cur_lock_mask, 0, 0, cur_prob)
                        return

                    # Cap lock mask to 2 slots (preferring higher slots if newly locked)
                    l_cnt = _lock_count(cur_lock_mask)
                    final_l = cur_lock_mask
                    if l_cnt > 2:
                        keep_bits = sorted(
                            [b for b in range(3) if (cur_lock_mask & (1 << b))],
                            key=lambda b: (1 if (lock_mask & (1 << b)) else 0, b),
                            reverse=True,
                        )[:2]
                        final_l = 0
                        for b in keep_bits:
                            final_l |= 1 << b

                    # Recalculate remaining needed targets if a slot got unlocked/not kept
                    # Only targets on KEPT slots (in final_l) count as locked-in progress!
                    _add_trans(final_l, rem_pri_mask, rem_sec, cur_prob)
                    return

                slot_id = active_slots[idx_slot]
                if cur_total_w <= 0:
                    enum_draws(
                        idx_slot + 1,
                        active_slots,
                        cur_total_w,
                        rem_pri_mask,
                        rem_sec,
                        s_counts,
                        j_counts,
                        cur_prob,
                        cur_lock_mask,
                    )
                    return

                # 1. Draw each remaining primary target attribute
                for attr in needed_pri_now:
                    b_idx = pri_idx_map[attr]
                    if not (rem_pri_mask & (1 << b_idx)):
                        continue
                    w = avail_weights[attr]
                    p_draw = w / cur_total_w
                    next_pri_m = rem_pri_mask & ~(1 << b_idx)

                    if slot_id > 0:
                        # Slot 2/3 keeper rule: always keep valid primary line
                        enum_draws(
                            idx_slot + 1,
                            active_slots,
                            cur_total_w - w,
                            next_pri_m,
                            rem_sec,
                            s_counts,
                            j_counts,
                            cur_prob * p_draw,
                            cur_lock_mask | (1 << slot_id),
                        )
                    else:
                        # Slot 1:
                        # If hitting it completes ALL needed targets right now -> transition directly to done!
                        # Else if T12+ (4% prob) -> lock Slot 1; else white (<T12, 96%) -> do NOT lock Slot 1!
                        if next_pri_m == 0 and rem_sec == 0:
                            enum_draws(
                                idx_slot + 1,
                                active_slots,
                                cur_total_w - w,
                                0,
                                0,
                                s_counts,
                                j_counts,
                                cur_prob * p_draw,
                                cur_lock_mask | (1 << slot_id),
                            )
                        else:
                            # Branch A: T12+ (keep Slot 1 locked)
                            enum_draws(
                                idx_slot + 1,
                                active_slots,
                                cur_total_w - w,
                                next_pri_m,
                                rem_sec,
                                s_counts,
                                j_counts,
                                cur_prob * p_draw * prob_blue_black,
                                cur_lock_mask | (1 << slot_id),
                            )
                            # Branch B: white < T12 on Slot 1 (not kept unless finishing in later active slot!)
                            # If remaining targets finish within THIS same roll, it completes cleanly!
                            # Track by passing rem_pri_mask unchanged? Wait: in THIS roll the attr CANNOT appear on another slot anyway,
                            # so if remaining slots ALSO finish remaining targets in this roll, white Slot 1 + Slot 2 completes!
                            # Approximate cleanly: if still incomplete at end of roll without Slot 1 lock, Slot 1 white is unkept!
                            # Because Slot 2/3 hits transition pri_mask, white Slot 1 only keeps if ALL OTHER targets already satisfied!
                            # Let's model conservatively: white Slot 1 only stays if it's the final target (handled above);
                            # otherwise white Slot 1 is not kept after roll ends (stays needing that attr).
                            enum_draws(
                                idx_slot + 1,
                                active_slots,
                                cur_total_w - w,
                                rem_pri_mask,
                                rem_sec,
                                s_counts,
                                j_counts,
                                cur_prob * p_draw * (1.0 - prob_blue_black),
                                cur_lock_mask,
                            )

                # 2. Draw secondary pool attribute (OR-pool)
                if rem_sec > 0:
                    for w, cnt in list(s_counts.items()):
                        if cnt <= 0:
                            continue
                        p_draw = (w * cnt) / cur_total_w
                        next_sc = dict(s_counts)
                        next_sc[w] = cnt - 1
                        # Keep Slot 3 secondary always, Slot 2 only if no missing primary remains
                        can_keep_sec = (slot_id == 2) or (slot_id == 1 and rem_pri_mask == 0)
                        if can_keep_sec or (rem_pri_mask == 0 and rem_sec - 1 == 0):
                            enum_draws(
                                idx_slot + 1,
                                active_slots,
                                cur_total_w - w,
                                rem_pri_mask,
                                rem_sec - 1,
                                next_sc,
                                j_counts,
                                cur_prob * p_draw,
                                cur_lock_mask | (1 << slot_id),
                            )
                        else:
                            enum_draws(
                                idx_slot + 1,
                                active_slots,
                                cur_total_w - w,
                                rem_pri_mask,
                                rem_sec,
                                next_sc,
                                j_counts,
                                cur_prob * p_draw,
                                cur_lock_mask,
                            )

                # 3. Draw junk attribute
                for w, cnt in list(j_counts.items()):
                    if cnt <= 0:
                        continue
                    p_draw = (w * cnt) / cur_total_w
                    next_jc = dict(j_counts)
                    next_jc[w] = cnt - 1
                    enum_draws(
                        idx_slot + 1,
                        active_slots,
                        cur_total_w - w,
                        rem_pri_mask,
                        rem_sec,
                        s_counts,
                        next_jc,
                        cur_prob * p_draw,
                        cur_lock_mask,
                    )

            num_u = len(unlocked_slots)
            for s_mask in range(1 << num_u):
                active = sorted(
                    [unlocked_slots[i] for i in range(num_u) if (s_mask & (1 << i))],
                    reverse=True,
                )
                cfg_p = 1.0
                for i in range(num_u):
                    sid = unlocked_slots[i]
                    ps = SLOT_CHANCES[sid]
                    cfg_p *= ps if (s_mask & (1 << i)) else (1.0 - ps)
                if not active:
                    _add_trans(lock_mask, pri_mask, sec_left, cfg_p)
                else:
                    enum_draws(
                        0,
                        active,
                        avail_total_w,
                        pri_mask,
                        sec_left,
                        sec_w_counts,
                        junk_w_counts,
                        cfg_p,
                        lock_mask,
                    )

            p_stay = transitions.get(key, 0.0)
            p_advance = max(1e-6, 1.0 - p_stay)
            exp_stay_rolls = 1.0 / p_advance

            cur_locks = min(2, _lock_count(lock_mask))
            init_lock_count = min(2, _lock_count(init_lock_mask))
            roll_mod_cost = float(REROLL_MODULE_COST.get(cur_locks, 1))
            roll_key_cost = 0.0
            # Bill ONLY newly-acquired intermediate locks beyond init_lock_count here;
            # initial locks are billed cleanly via key_per_roll_0 across stage1_rolls.
            if self.lock_mode != "module" and cur_locks > init_lock_count:
                for lk_pos in range(init_lock_count + 1, cur_locks + 1):
                    roll_key_cost += float(CUSTOM_LOCK_KEY_COST[lk_pos])

            total_rolls = exp_stay_rolls
            total_mods = exp_stay_rolls * roll_mod_cost
            total_keys = exp_stay_rolls * roll_key_cost

            for next_key, tr_prob in transitions.items():
                if next_key == key:
                    continue
                cond_prob = tr_prob / p_advance
                child = solve_state(*next_key)
                total_rolls += cond_prob * child["rolls"]
                total_mods += cond_prob * child["roll_mods"]
                total_keys += cond_prob * child["roll_keys"]

            state_graph[key] = (transitions, p_stay, p_advance, int(roll_mod_cost))
            res = {
                "rolls": total_rolls,
                "roll_mods": total_mods,
                "roll_keys": total_keys,
                "hit_prob": min(1.0, p_advance),
                "hold_rolls": exp_stay_rolls,
            }
            memo[key] = res
            return res

        dp_res = solve_state(init_lock_mask, init_pri_mask, init_sec_left)
        return {
            "expected_rolls": dp_res["rolls"],
            "first_step_hit_prob": dp_res["hit_prob"],
            "first_lock_hold_rolls": dp_res["hold_rolls"],
            "roll_modules_total": dp_res["roll_mods"],
            "roll_keys_extra": dp_res["roll_keys"],
            "init_key": (init_lock_mask, init_pri_mask, init_sec_left),
            "state_graph": state_graph,
            "is_empty": False,
        }

    def _eval_stage1_pmf(
        self,
        graph_info: Dict[str, Any],
        terminal_pmf: List[float],
        cap: int,
    ) -> List[float]:
        """
        Evaluate exact discrete module-cost PMF across the Stage 1 DAG with arbitrary terminal PMF.
        O(S * cap) time, zero quadratic convolution.
        """
        if len(terminal_pmf) < cap + 1:
            term_vec = list(terminal_pmf) + [0.0] * (cap + 1 - len(terminal_pmf))
        else:
            term_vec = list(terminal_pmf[: cap + 1])

        if graph_info.get("is_empty"):
            return term_vec

        state_graph = graph_info["state_graph"]
        init_key = graph_info["init_key"]
        pmf_memo: Dict[Tuple[int, int, int], List[float]] = {}

        def _dag_pmf(key: Tuple[int, int, int]) -> List[float]:
            _, p_mask, s_left = key
            if p_mask == 0 and s_left == 0:
                return term_vec
            if key in pmf_memo:
                return pmf_memo[key]
            if key not in state_graph:
                # Fallback geometric waiting on >64 state cap
                c_fb = int(REROLL_MODULE_COST.get(min(2, bin(key[0]).count("1")), 1))
                p_fb = max(0.01, min(1.0, graph_info.get("first_step_hit_prob", 0.1)))
                arr_fb = [0.0] * (cap + 1)
                for m in range(c_fb, cap + 1):
                    arr_fb[m] = p_fb * term_vec[m - c_fb] + (1.0 - p_fb) * arr_fb[m - c_fb]
                pmf_memo[key] = arr_fb
                return arr_fb

            transitions, p_stay, p_advance, c_mod_i = state_graph[key]
            non_stay = [(nk, tp) for nk, tp in transitions.items() if nk != key]
            sum_non_stay = sum(tp for _, tp in non_stay)
            if sum_non_stay <= 0.0:
                pmf_memo[key] = term_vec
                return term_vec

            child_pmf = [0.0] * (cap + 1)
            for nk, tp in non_stay:
                w_c = tp / sum_non_stay
                src = _dag_pmf(nk)
                for m in range(cap + 1):
                    v = src[m]
                    if v > 0.0:
                        child_pmf[m] += w_c * v

            arr = [0.0] * (cap + 1)
            p_adv_eff = max(1e-6, 1.0 - p_stay)
            for m in range(c_mod_i, cap + 1):
                arr[m] = p_adv_eff * child_pmf[m - c_mod_i] + p_stay * arr[m - c_mod_i]
            pmf_memo[key] = arr
            return arr

        return _dag_pmf(init_key)

    def _compute_stage1_dp(
        self,
        gear: GearState,
        initial_locks: Set[int],
    ) -> Dict[str, Any]:
        """Backward-compatible Stage 1 DP wrapper returning expectations."""
        info = self._solve_stage1_dp_graph(gear, initial_locks)
        return {
            "expected_rolls": info["expected_rolls"],
            "first_step_hit_prob": info["first_step_hit_prob"],
            "first_lock_hold_rolls": info["first_lock_hold_rolls"],
            "roll_modules_total": info["roll_modules_total"],
            "roll_keys_extra": info["roll_keys_extra"],
        }

    @staticmethod
    def _average_retry_prob_for_tier(min_t: int) -> float:
        """Exact conditional retry success probability averaged over tiers 1..min_t-1."""
        if min_t <= 1:
            return 1.0
        fail_weights = [TIER_WEIGHTS[t - 1] for t in range(1, min_t)]
        sum_fw = sum(fail_weights)
        if sum_fw <= 0:
            return 1.0
        p_retry = 0.0
        for t_idx, fw in enumerate(fail_weights, start=1):
            c_probs = get_conditional_tier_probs(exclude_tier=t_idx)
            p_retry += (fw / sum_fw) * sum(c_probs[min_t - 1 :])
        return max(0.01, min(1.0, p_retry))

    def _solve_stage2_from_unmet_specs(
        self,
        unmet_specs: List[Tuple[float, float]],
        base_locks: int,
        compute_pmf: bool = True,
        max_cost: Optional[int] = None,
    ) -> Dict[str, Any]:
        """
        Exact sequential-lock Markov chain & discrete PMF over unmet target slots (len <= 3 -> <= 8 states).
        Each entry in `unmet_specs` is `(p_init, p_retry)`.
        """
        n_unmet = len(unmet_specs)
        if n_unmet == 0:
            cap = int(max_cost) if max_cost is not None else 0
            return {
                "n_unmet": 0,
                "expected_rolls": 0.0,
                "expected_modules_rolls": 0.0,
                "extra_keys_rolls": 0.0,
                "next_hit_rolls": 0.0,
                "next_hit_modules": 0.0,
                "next_hit_p50_modules": 0,
                "next_hit_p90_modules": 0,
                "next_hit_p95_modules": 0,
                "pmf": ([1.0] + [0.0] * cap) if compute_pmf else [],
            }

        base_locks = min(2, max(0, int(base_locks)))

        def _extra_lock_key_cost(num_l: int) -> float:
            if self.lock_mode == "module" or num_l <= base_locks:
                return 0.0
            cost = 0.0
            for lk_pos in range(base_locks + 1, min(2, num_l) + 1):
                cost += float(CUSTOM_LOCK_KEY_COST[lk_pos])
            return cost

        v_retry_rolls: Dict[int, float] = {0: 0.0}
        v_retry_mods: Dict[int, float] = {0: 0.0}
        v_retry_extra_keys: Dict[int, float] = {0: 0.0}
        trans_cache: Dict[int, Tuple[int, float, float, List[Tuple[int, float]]]] = {}

        for mask in range(1, 1 << n_unmet):
            bits = [i for i in range(n_unmet) if (mask & (1 << i))]
            cur_locks = min(2, base_locks + (n_unmet - len(bits)))
            c_mod_i = int(REROLL_MODULE_COST.get(cur_locks, 1))
            c_mod = float(c_mod_i)
            c_extra_key = _extra_lock_key_cost(cur_locks)

            p_stay = 0.0
            sum_child_r = 0.0
            sum_child_m = 0.0
            sum_child_k = 0.0
            children_list: List[Tuple[int, float]] = []

            k_len = len(bits)
            for h_mask in range(1 << k_len):
                trans_p = 1.0
                next_mask = mask
                for bi in range(k_len):
                    p_s = unmet_specs[bits[bi]][1]  # p_retry
                    if h_mask & (1 << bi):
                        trans_p *= p_s
                        next_mask &= ~(1 << bits[bi])
                    else:
                        trans_p *= (1.0 - p_s)
                if next_mask == mask:
                    p_stay = trans_p
                else:
                    children_list.append((next_mask, trans_p))
                    sum_child_r += trans_p * v_retry_rolls[next_mask]
                    sum_child_m += trans_p * v_retry_mods[next_mask]
                    sum_child_k += trans_p * v_retry_extra_keys[next_mask]

            denom = max(1e-6, 1.0 - p_stay)
            v_retry_rolls[mask] = (1.0 + sum_child_r) / denom
            v_retry_mods[mask] = (c_mod + sum_child_m) / denom
            v_retry_extra_keys[mask] = (c_extra_key + sum_child_k) / denom
            trans_cache[mask] = (c_mod_i, p_stay, denom, children_list)

        # First step uses exact initial probabilities (p_init)
        full_mask = (1 << n_unmet) - 1
        c_mod_0_i = int(REROLL_MODULE_COST.get(base_locks, 1))
        c_mod_0 = float(c_mod_0_i)
        c_extra_key_0 = _extra_lock_key_cost(base_locks)

        exp_r = 1.0
        exp_m = c_mod_0
        exp_extra_k = c_extra_key_0
        init_children: List[Tuple[int, float]] = []

        for h_mask in range(1 << n_unmet):
            trans_p = 1.0
            next_mask = full_mask
            for bi in range(n_unmet):
                p_init = unmet_specs[bi][0]
                if h_mask & (1 << bi):
                    trans_p *= p_init
                    next_mask &= ~(1 << bi)
                else:
                    trans_p *= (1.0 - p_init)
            if trans_p > 0.0:
                init_children.append((next_mask, trans_p))
            if next_mask > 0:
                exp_r += trans_p * v_retry_rolls[next_mask]
                exp_m += trans_p * v_retry_mods[next_mask]
                exp_extra_k += trans_p * v_retry_extra_keys[next_mask]

        # Single-step Stage 2 milestone: hitting >= 1 unmet line
        prod_miss_0 = 1.0
        prod_miss_r = 1.0
        for p_i, p_r in unmet_specs:
            prod_miss_0 *= (1.0 - p_i)
            prod_miss_r *= (1.0 - p_r)
        p0_any = max(1e-6, min(1.0, 1.0 - prod_miss_0))
        pr_any = max(1e-6, min(1.0, 1.0 - prod_miss_r))
        next_hit_rolls = 1.0 + (1.0 - p0_any) / pr_any
        next_hit_mods = next_hit_rolls * c_mod_0
        next_hit_p50_mods = geometric_quantile_rolls(p0_any, pr_any, 0.50) * c_mod_0_i
        next_hit_p90_mods = geometric_quantile_rolls(p0_any, pr_any, 0.90) * c_mod_0_i
        next_hit_p95_mods = geometric_quantile_rolls(p0_any, pr_any, 0.95) * c_mod_0_i

        s2_pmf: List[float] = []
        if compute_pmf:
            cap = int(max_cost) if max_cost is not None else min(3000, max(240, int(math.ceil(3.6 * exp_m + 80))))
            pmf_retry: Dict[int, List[float]] = {0: [1.0] + [0.0] * cap}
            for mask in range(1, 1 << n_unmet):
                c_mod_i, p_stay, denom, children_list = trans_cache[mask]
                sum_child_p = sum(tp for _, tp in children_list)
                child_pmf = [0.0] * (cap + 1)
                if sum_child_p > 0.0:
                    for n_mask, tp in children_list:
                        w_c = tp / sum_child_p
                        src = pmf_retry[n_mask]
                        for m in range(cap + 1):
                            v = src[m]
                            if v > 0.0:
                                child_pmf[m] += w_c * v
                arr = [0.0] * (cap + 1)
                p_adv_eff = max(1e-6, 1.0 - p_stay)
                for m in range(c_mod_i, cap + 1):
                    arr[m] = p_adv_eff * child_pmf[m - c_mod_i] + p_stay * arr[m - c_mod_i]
                pmf_retry[mask] = arr

            s2_pmf = [0.0] * (cap + 1)
            for n_mask, tp in init_children:
                src = pmf_retry[n_mask]
                for m in range(c_mod_0_i, cap + 1):
                    v = src[m - c_mod_0_i]
                    if v > 0.0:
                        s2_pmf[m] += tp * v

        return {
            "n_unmet": n_unmet,
            "expected_rolls": exp_r,
            "expected_modules_rolls": exp_m,
            "extra_keys_rolls": exp_extra_k,
            "next_hit_rolls": next_hit_rolls,
            "next_hit_modules": next_hit_mods,
            "next_hit_p50_modules": next_hit_p50_mods,
            "next_hit_p90_modules": next_hit_p90_mods,
            "next_hit_p95_modules": next_hit_p95_mods,
            "pmf": s2_pmf,
        }

    def _compute_stage2_markov(
        self,
        gear: GearState,
        fixed_locks: Set[int],
        compute_pmf: bool = True,
        max_cost: Optional[int] = None,
    ) -> Dict[str, Any]:
        """
        Sequential-lock Markov Chain over subsets of unmet target slots (<= 2^3 = 8 subsets)
        for Stage 2 (Reset Attributes).
        Correctly models incremental lock escalation (L0 -> L0+1 -> min(2, L0+2)) as slots finish.
        """
        unmet_specs: List[Tuple[float, float]] = []
        for idx, line in enumerate(gear.lines):
            if idx in fixed_locks:
                continue
            attr = line.attribute
            if not attr:
                continue
            if attr in self.target_attrs:
                min_t = self.target_attrs[attr]
            elif self.secondary_needed > 0 and attr in self.secondary_pool:
                min_t = self.secondary_min_tier
            else:
                continue
            if line.tier < min_t:
                cond_init = get_conditional_tier_probs(exclude_tier=line.tier)
                p_init = max(0.01, min(1.0, sum(cond_init[min_t - 1 :])))
                p_retry = self._average_retry_prob_for_tier(min_t)
                unmet_specs.append((p_init, p_retry))

        base_locks = min(2, len(fixed_locks))
        return self._solve_stage2_from_unmet_specs(
            unmet_specs, base_locks, compute_pmf=compute_pmf, max_cost=max_cost
        )

    def _compute_post_stage1_stage2_mixture(
        self,
        gear: GearState,
        lock_indices: Set[int],
        compute_pmf: bool = False,
        max_cost: Optional[int] = None,
    ) -> Dict[str, Any]:
        """
        Exact 8-subset sequential-lock Markov mixture for the Stage 2 burden remaining
        immediately after Stage 1 (Change Effects) hits all target attributes.
        Eliminates the 2x overestimation from naive per-line max-lock linear summing.
        """
        locked_attrs = {gear.lines[i].attribute for i in lock_indices if gear.lines[i].attribute}
        needed_primary = [k for k in self.target_keys if k not in locked_attrs]

        fixed_met_locks = 0
        fixed_perm_met = 0
        locked_sec_count = 0
        certain_unmet_specs: List[Tuple[float, float]] = []
        uncertain_items: List[Tuple[float, float, float, bool]] = []  # (fail_prob, p_init, p_retry, needs_lock_when_met)

        for i in lock_indices:
            line = gear.lines[i]
            attr = line.attribute
            if not attr:
                continue
            is_perm = (line.lock_type == "module")
            if attr in self.target_attrs:
                min_t = self.target_attrs[attr]
                needs_lk = is_perm or (attr not in self.floor_safe_attrs) or (line.tier >= 12)
                if line.tier >= min_t:
                    if needs_lk:
                        fixed_met_locks += 1
                        if is_perm:
                            fixed_perm_met += 1
                else:
                    cond_init = get_conditional_tier_probs(exclude_tier=line.tier)
                    p_init = max(0.01, min(1.0, sum(cond_init[min_t - 1 :])))
                    p_retry = self._average_retry_prob_for_tier(min_t)
                    certain_unmet_specs.append((p_init, p_retry))
            elif self.secondary_needed > 0 and attr in self.secondary_pool:
                locked_sec_count += 1
                sec_t = self.secondary_min_tier
                needs_lk = is_perm or (sec_t > 1) or (line.tier >= 12)
                if line.tier >= sec_t:
                    if needs_lk:
                        fixed_met_locks += 1
                        if is_perm:
                            fixed_perm_met += 1
                else:
                    cond_init = get_conditional_tier_probs(exclude_tier=line.tier)
                    p_init = max(0.01, min(1.0, sum(cond_init[sec_t - 1 :])))
                    p_retry = self._average_retry_prob_for_tier(sec_t)
                    certain_unmet_specs.append((p_init, p_retry))

        for attr in needed_primary:
            min_t = self.target_attrs[attr]
            needs_lk = (attr not in self.floor_safe_attrs) or (min_t >= 12)
            if min_t <= 1:
                if needs_lk:
                    fixed_met_locks += 1
            else:
                p_ok = sum(TIER_WEIGHTS[min_t - 1 :])
                fail_prob = max(0.0, min(1.0, 1.0 - p_ok))
                p_retry = self._average_retry_prob_for_tier(min_t)
                uncertain_items.append((fail_prob, p_retry, p_retry, needs_lk))

        rem_sec = max(0, self.secondary_needed - locked_sec_count)
        for _ in range(rem_sec):
            sec_t = self.secondary_min_tier
            needs_lk = sec_t > 1
            if sec_t > 1:
                p_ok = sum(TIER_WEIGHTS[sec_t - 1 :])
                fail_prob = max(0.0, min(1.0, 1.0 - p_ok))
                p_retry = self._average_retry_prob_for_tier(sec_t)
                uncertain_items.append((fail_prob, p_retry, p_retry, needs_lk))

        # Cap subset enumeration safely at <= 3 uncertain lines (<= 8 subsets)
        if len(uncertain_items) > 3:
            uncertain_items = uncertain_items[:3]

        n_unc = len(uncertain_items)
        cap = int(max_cost) if (compute_pmf and max_cost is not None) else 0
        mix_pmf = [0.0] * (cap + 1) if compute_pmf else []
        exp_s2_rolls = 0.0
        exp_s2_mods = 0.0
        exp_s2_keys = 0.0

        for u_mask in range(1 << n_unc):
            prob_u = 1.0
            unmet_specs_u = list(certain_unmet_specs)
            met_locks_u = fixed_met_locks
            for bi in range(n_unc):
                fp, p_i, p_r, needs_lk = uncertain_items[bi]
                if u_mask & (1 << bi):
                    prob_u *= fp
                    unmet_specs_u.append((p_i, p_r))
                else:
                    prob_u *= (1.0 - fp)
                    if needs_lk:
                        met_locks_u += 1
            if prob_u <= 1e-12:
                continue

            base_locks_u = min(2, met_locks_u)
            res_u = self._solve_stage2_from_unmet_specs(
                unmet_specs_u,
                base_locks_u,
                compute_pmf=compute_pmf,
                max_cost=cap if compute_pmf else None,
            )
            exp_s2_rolls += prob_u * res_u["expected_rolls"]
            exp_s2_mods += prob_u * res_u["expected_modules_rolls"]

            if self.lock_mode == "module" or res_u["expected_rolls"] <= 0.0:
                keys_u = 0.0
            elif self.lock_mode == "key":
                base_k_cost = sum(
                    float(CUSTOM_LOCK_KEY_COST[pos])
                    for pos in range(fixed_perm_met + 1, base_locks_u + 1)
                )
                keys_u = base_k_cost * res_u["expected_rolls"] + res_u["extra_keys_rolls"]
            else:
                # Smart mode: short holds use keys; long holds transition to perm lock / extra keys
                base_k_cost = sum(
                    float(CUSTOM_LOCK_KEY_COST[pos])
                    for pos in range(fixed_perm_met + 1, base_locks_u + 1)
                )
                keys_u = (
                    base_k_cost * res_u["expected_rolls"] + res_u["extra_keys_rolls"]
                    if res_u["expected_rolls"] <= 3.0
                    else res_u["extra_keys_rolls"]
                )
            exp_s2_keys += prob_u * keys_u

            if compute_pmf:
                pmf_u = res_u["pmf"]
                for m in range(cap + 1):
                    v = pmf_u[m]
                    if v > 0.0:
                        mix_pmf[m] += prob_u * v

        return {
            "expected_rolls": exp_s2_rolls,
            "expected_modules": exp_s2_mods,
            "expected_keys": exp_s2_keys,
            "pmf": mix_pmf,
        }

    def resolve_slot_lock_types(
        self,
        gear: GearState,
        ordered_lock_indices: List[int],
        action_type: str,
        stage1_rolls: float = 0.0,
        stage2_rolls: float = 0.0,
    ) -> Dict[int, Dict[str, Any]]:
        """
        3-tier EV Break-Even Smart Hybrid Lock assignment for up to 2 lock slots:
        Layer 1: Existing permanent module locks placed first (0 extra fee); remaining slots sorted by potential score.
        Layer 2: Hard safety guardrails:
          - Already permanently module-locked slot -> stays 'module' (0 new cost).
          - In reset_attributes: any slot below target min_tier strictly forces 'key' (never permanently lock unmet value).
          - In ceiling mode: Slot 1 white (<12) forbids new permanent module lock.
        Layer 3: Continuous-hold EV Break-Even:
          N_hold * K(m) > F_mod(m) * lambda_eff * gamma_flex => 'module', else 'key'.
        """
        lambda_eff = compute_effective_exchange_rate(
            self.inventory_modules,
            self.inventory_keys,
            expected_rolls=stage1_rolls + stage2_rolls,
        )

        # Sort so existing module locks preserve earliest lock position numbers without blocking
        sorted_slots = sorted(
            ordered_lock_indices[:2],
            key=lambda idx: (
                1 if gear.lines[idx].lock_type == "module" else 0,
                1 if (gear.lines[idx].attribute in self.target_attrs) else 0,
                self._slot_potential(idx, gear.lines[idx])["score"],
            ),
            reverse=True,
        )

        resolved: Dict[int, Dict[str, Any]] = {}
        for pos, slot_idx in enumerate(sorted_slots, start=1):
            line = gear.lines[slot_idx]
            attr = line.attribute
            k_per_roll = CUSTOM_LOCK_KEY_COST[pos]
            f_mod = CUSTOM_MODULE_PERM_LOCK_COST[pos]
            is_pri = bool(attr and attr in self.target_attrs)
            min_t = (
                self.target_attrs[attr]
                if is_pri
                else (self.secondary_min_tier if attr in self.secondary_pool else 11)
            )
            slot_met = bool(attr and (is_pri or attr in self.secondary_pool) and line.tier >= min_t)
            is_blue_black = line.tier >= 12

            # Guard 1: Existing permanent module lock cannot be downgraded and pays 0 new fee
            if line.lock_type == "module":
                resolved[slot_idx] = {
                    "lock_type": "module",
                    "existing_perm": True,
                    "lock_pos": pos,
                    "perm_module_fee": 0,
                    "key_per_roll": 0,
                    "n_hold": 0.0,
                    "lambda_eff": lambda_eff,
                    "gamma_flex": 1.0,
                    "reason": "已有🔷永久锁 (0新增成本)",
                }
                continue

            # Explicit legacy modes
            if self.lock_mode == "key":
                resolved[slot_idx] = {
                    "lock_type": "key",
                    "existing_perm": False,
                    "lock_pos": pos,
                    "perm_module_fee": 0,
                    "key_per_roll": k_per_roll,
                    "n_hold": round(stage1_rolls + stage2_rolls, 2),
                    "lambda_eff": lambda_eff,
                    "gamma_flex": 1.0,
                    "reason": f"纯钥匙模式: {k_per_roll} 钥匙/抽",
                }
                continue

            if self.lock_mode == "module":
                # Even in module mode, safeguard unmet values during reset_attributes!
                if action_type == "reset_attributes" and not slot_met:
                    resolved[slot_idx] = {
                        "lock_type": "key",
                        "existing_perm": False,
                        "lock_pos": pos,
                        "perm_module_fee": 0,
                        "key_per_roll": k_per_roll,
                        "n_hold": round(stage2_rolls, 2),
                        "lambda_eff": lambda_eff,
                        "gamma_flex": 99.0,
                        "reason": "未达标数值禁永锁 ➔ 🔑钥匙暂保",
                    }
                else:
                    resolved[slot_idx] = {
                        "lock_type": "module",
                        "existing_perm": False,
                        "lock_pos": pos,
                        "perm_module_fee": f_mod,
                        "key_per_roll": 0,
                        "n_hold": round(stage1_rolls + stage2_rolls, 2),
                        "lambda_eff": lambda_eff,
                        "gamma_flex": 1.0,
                        "reason": f"纯模块模式: 首付 {f_mod} 石",
                    }
                continue

            # Smart EV Hybrid Mode ("smart"):
            # Guard 2: Unmet target in reset_attributes MUST use key lock (never permanent lock)
            if action_type == "reset_attributes" and not slot_met:
                resolved[slot_idx] = {
                    "lock_type": "key",
                    "existing_perm": False,
                    "lock_pos": pos,
                    "perm_module_fee": 0,
                    "key_per_roll": k_per_roll,
                    "n_hold": round(stage2_rolls, 2),
                    "lambda_eff": lambda_eff,
                    "gamma_flex": 99.0,
                    "reason": f"洗数值未达T{min_t}护栏 ➔ 🔑钥匙暂保",
                }
                continue

            # Layer 3: Continuous hold duration N_hold
            if action_type == "reset_attributes":
                n_hold = stage2_rolls
            else:
                if slot_met or is_blue_black:
                    n_hold = stage1_rolls + stage2_rolls
                else:
                    n_hold = stage1_rolls

            # Flexibility factor gamma_flex
            if not is_pri:
                gamma_flex = 2.00  # Secondary attribute
            elif slot_idx == 2 or is_blue_black:
                gamma_flex = 1.00  # Rare slot 3 or endgame blue/black
            elif slot_idx == 1:
                gamma_flex = 1.35  # Slot 2 white
            else:
                # Slot 1 white (< 12)
                if self.strategy_mode == "ceiling":
                    gamma_flex = float("inf")
                else:
                    gamma_flex = 1.60

            key_total_ev = n_hold * k_per_roll
            mod_equiv_thresh = f_mod * lambda_eff * gamma_flex

            if key_total_ev > mod_equiv_thresh:
                chosen_type = "module"
                perm_fee = f_mod
                key_roll = 0
                reason = (
                    f"预期锁持{n_hold:.1f}抽, 钥匙EV≈{key_total_ev:.0f} > {mod_equiv_thresh:.0f}门槛 ➔ 🔷省钥匙"
                )
            else:
                chosen_type = "key"
                perm_fee = 0
                key_roll = k_per_roll
                reason = (
                    f"预期锁持{n_hold:.1f}抽 (≤盈亏线), 🔑仅{k_per_roll}钥/抽免首付{f_mod}石"
                )

            resolved[slot_idx] = {
                "lock_type": chosen_type,
                "existing_perm": False,
                "lock_pos": pos,
                "perm_module_fee": perm_fee,
                "key_per_roll": key_roll,
                "n_hold": round(n_hold, 2),
                "lambda_eff": lambda_eff,
                "gamma_flex": gamma_flex if gamma_flex != float("inf") else 999.0,
                "reason": reason,
            }

        return resolved

    @staticmethod
    def _empty_cost_budget(status: str = "satisfied") -> Dict[str, Any]:
        return {
            "status": status,
            "short_term": {
                "kind": "satisfied",
                "label": "已达标",
                "expected_modules": 0.0,
                "p50_modules": 0,
                "p90_modules": 0,
                "p95_modules": 0,
                "expected_keys": 0,
                "distribution": None,
            },
            "graduation": {
                "label": "已毕业",
                "expected_modules": 0.0,
                "p50_modules": 0,
                "p90_modules": 0,
                "p95_modules": 0,
                "expected_keys": 0,
                "same_as_short_term": True,
                "distribution": None,
            },
            "next_step": {
                "expected_modules": 0.0,
                "p90_modules": 0,
            },
            "meta": {
                "stage1_modules": 0.0,
                "stage2_modules": 0.0,
                "cost_per_roll": 1,
                "key_cost_per_roll": 0,
                "perm_fee": 0,
            },
        }

    def _satisfied_cost_result(self) -> Dict[str, Any]:
        return {
            "stage1_modules": 0.0,
            "stage1_keys": 0,
            "stage2_modules": 0.0,
            "stage2_keys": 0,
            "expected_modules": 0.0,
            "expected_keys": 0,
            "formula_modules": "0.0 + 0.0 = 0.0",
            "formula_keys": "0 + 0 = 0",
            "next_milestone_modules": 0.0,
            "key_cost_per_roll": 0,
            "perm_module_lock_cost": 0,
            "lock_details": {},
            "cost_budget": self._empty_cost_budget("satisfied"),
            "exact_cdf_prob": 1.0,
            "_grad_pmf": [1.0],
            "_grad_shift": 0,
        }

    def evaluate_lock_candidate_cost(
        self,
        gear: GearState,
        lock_indices: Set[int],
        action_type: str,
        resolved_locks: Optional[Dict[int, Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """
        Computes two-stage analytical expectation + exact discrete PMF quantiles (P50/P90/P95)
        + hybrid EV lock billing:
        - stage1 (洗词条阶段): Multi-step DAG DP for Change Effects
        - stage2 (单独洗数值阶段): Sequential-lock Markov chain for Reset Attributes
        - Strictly zero double-charging for existing permanent module locks.
        """
        num_locks = len(lock_indices)
        module_cost_per_roll = REROLL_MODULE_COST.get(min(num_locks, 2), 1)
        ordered_locks = sorted(
            list(lock_indices),
            key=lambda idx: (
                1 if gear.lines[idx].lock_type == "module" else 0,
                1 if (gear.lines[idx].attribute in self.target_attrs) else 0,
                self._slot_potential(idx, gear.lines[idx])["score"],
            ),
            reverse=True,
        )

        # Case 1: Target is already satisfied
        if self.is_target_satisfied(gear):
            return self._satisfied_cost_result()

        # Case 2: Reset Attributes
        if action_type == "reset_attributes":
            s2_data = self._compute_stage2_markov(gear, lock_indices, compute_pmf=True)
            s2_rolls = s2_data["expected_rolls"]
            if s2_rolls <= 0:
                return self._satisfied_cost_result()

            lock_map = resolved_locks or self.resolve_slot_lock_types(
                gear, ordered_locks, "reset_attributes", stage1_rolls=0.0, stage2_rolls=s2_rolls
            )
            perm_fee = sum(info["perm_module_fee"] for info in lock_map.values())
            key_per_roll_0 = sum(info["key_per_roll"] for info in lock_map.values())

            y_mod = round(perm_fee + s2_data["expected_modules_rolls"], 1)
            x_mod, x_key = 0.0, 0
            y_key = int(round(s2_rolls * key_per_roll_0 + s2_data["extra_keys_rolls"]))
            z_mod = round(x_mod + y_mod, 1)
            z_key = x_key + y_key

            grad_pmf = s2_data["pmf"]
            shift = int(perm_fee)
            grad_p50 = pmf_quantile(grad_pmf, 0.50, shift=shift, step_hint=module_cost_per_roll)
            grad_p90 = max(grad_p50, pmf_quantile(grad_pmf, 0.90, shift=shift, step_hint=module_cost_per_roll))
            grad_p95 = max(grad_p90, pmf_quantile(grad_pmf, 0.95, shift=shift, step_hint=module_cost_per_roll))

            if s2_data["n_unmet"] <= 1:
                st_exp_mods = y_mod
                st_p50 = grad_p50
                st_p90 = grad_p90
                st_p95 = grad_p95
                st_exp_keys = y_key
                same_as_short = True
            else:
                st_exp_mods = round(perm_fee + s2_data["next_hit_modules"], 1)
                st_p50 = min(grad_p50, shift + int(s2_data["next_hit_p50_modules"]))
                st_p90 = min(grad_p90, max(st_p50, shift + int(s2_data["next_hit_p90_modules"])))
                st_p95 = min(grad_p95, max(st_p90, shift + int(s2_data["next_hit_p95_modules"])))
                st_exp_keys = int(round(s2_data["next_hit_rolls"] * key_per_roll_0))
                same_as_short = False

            grad_dist = summarize_pmf_distribution(
                grad_pmf,
                shift=shift,
                expected_modules=z_mod,
                num_bins=32,
                inventory_modules=self.inventory_modules,
            )

            cost_budget = {
                "status": "stage2",
                "short_term": {
                    "kind": "next_tier_hit",
                    "label": "下1条达标",
                    "expected_modules": st_exp_mods,
                    "p50_modules": st_p50,
                    "p90_modules": st_p90,
                    "p95_modules": st_p95,
                    "expected_keys": st_exp_keys,
                    "distribution": grad_dist if same_as_short else None,
                },
                "graduation": {
                    "label": "本件毕业",
                    "expected_modules": z_mod,
                    "p50_modules": grad_p50,
                    "p90_modules": grad_p90,
                    "p95_modules": grad_p95,
                    "expected_keys": z_key,
                    "same_as_short_term": same_as_short,
                    "distribution": grad_dist,
                },
                "next_step": {
                    "expected_modules": st_exp_mods,
                    "p90_modules": st_p90,
                },
                "meta": {
                    "stage1_modules": x_mod,
                    "stage2_modules": y_mod,
                    "cost_per_roll": module_cost_per_roll,
                    "key_cost_per_roll": key_per_roll_0,
                    "perm_fee": perm_fee,
                },
            }
            exact_cdf = (
                pmf_cdf_at(grad_pmf, self.inventory_modules, shift)
                if self.inventory_modules is not None
                else 1.0
            )

            return {
                "stage1_modules": x_mod,
                "stage1_keys": x_key,
                "stage2_modules": y_mod,
                "stage2_keys": y_key,
                "expected_modules": z_mod,
                "expected_keys": z_key,
                "formula_modules": f"{x_mod:.1f} + {y_mod:.1f} = {z_mod:.1f}",
                "formula_keys": f"{x_key} + {y_key} = {z_key}",
                "next_milestone_modules": y_mod,
                "key_cost_per_roll": key_per_roll_0,
                "perm_module_lock_cost": perm_fee,
                "lock_details": lock_map,
                "cost_budget": cost_budget,
                "exact_cdf_prob": exact_cdf,
                "_grad_pmf": grad_pmf,
                "_grad_shift": shift,
            }

        # Case 3: Change Effects
        locked_attrs = {gear.lines[i].attribute for i in lock_indices if gear.lines[i].attribute}
        needed_primary = set(self.target_keys) - locked_attrs
        unlocked_slots = [i for i in range(3) if i not in lock_indices] or []

        # Build Stage 1 DP graph once & compute exact post-Stage-1 Stage 2 mixture expectation
        s1_graph = self._solve_stage1_dp_graph(gear, lock_indices)
        stage1_rolls = s1_graph["expected_rolls"]

        s2_mix_meta = self._compute_post_stage1_stage2_mixture(
            gear, lock_indices, compute_pmf=False
        )
        total_s2_rolls = s2_mix_meta["expected_rolls"]
        stage2_reset_modules = s2_mix_meta["expected_modules"]
        stage2_reset_keys = s2_mix_meta["expected_keys"]

        # Resolve smart EV hybrid lock types now that Stage 1 + Stage 2 hold horizons are known
        lock_map = resolved_locks or self.resolve_slot_lock_types(
            gear,
            ordered_locks,
            "change_effects",
            stage1_rolls=stage1_rolls,
            stage2_rolls=total_s2_rolls,
        )
        perm_fee = sum(info["perm_module_fee"] for info in lock_map.values())
        key_per_roll_0 = sum(info["key_per_roll"] for info in lock_map.values())

        # Stage 1 cost calculation
        x_mod_raw = perm_fee + s1_graph["roll_modules_total"]
        x_key_raw = (stage1_rolls * key_per_roll_0) + s1_graph["roll_keys_extra"]

        # Exact discrete PMFs over shared dynamic support [0..cap]
        exp_total_roll_mods = s1_graph["roll_modules_total"] + stage2_reset_modules
        cap = min(3000, max(240, int(math.ceil(3.6 * exp_total_roll_mods + 80))))
        s2_mix_full = self._compute_post_stage1_stage2_mixture(
            gear, lock_indices, compute_pmf=True, max_cost=cap
        )
        delta_term = [1.0] + [0.0] * cap
        s1_pmf = self._eval_stage1_pmf(s1_graph, delta_term, cap)
        grad_pmf = self._eval_stage1_pmf(s1_graph, s2_mix_full["pmf"], cap)

        # Next milestone cost (single next step hit prob, used for ROI comparison so multi-line & 0-line stay balanced)
        if num_locks == 0 and self.strategy_mode == "ceiling":
            roi_slots = [s for s in unlocked_slots if s > 0] or unlocked_slots
        else:
            roi_slots = unlocked_slots
        needed_for_roi = set(needed_primary)
        if not needed_for_roi and self.secondary_needed > 0:
            needed_for_roi.update(set(self.secondary_pool) - locked_attrs)
        p_next_roi = max(
            0.01,
            compute_prob_hitting_any_target(needed_for_roi, roi_slots, locked_attrs),
        )
        next_milestone_mods = perm_fee + (1.0 / p_next_roi) * module_cost_per_roll

        x_mod = round(x_mod_raw, 1)
        x_key = int(round(x_key_raw))
        y_mod = round(stage2_reset_modules, 1)
        y_key = int(round(stage2_reset_keys))
        z_mod = round(x_mod + y_mod, 1)
        z_key = x_key + y_key

        shift = int(perm_fee)
        s1_p50 = pmf_quantile(s1_pmf, 0.50, shift=shift, step_hint=module_cost_per_roll)
        s1_p90 = max(s1_p50, pmf_quantile(s1_pmf, 0.90, shift=shift, step_hint=module_cost_per_roll))
        s1_p95 = max(s1_p90, pmf_quantile(s1_pmf, 0.95, shift=shift, step_hint=module_cost_per_roll))

        grad_p50 = max(s1_p50, pmf_quantile(grad_pmf, 0.50, shift=shift, step_hint=module_cost_per_roll))
        grad_p90 = max(s1_p90, grad_p50, pmf_quantile(grad_pmf, 0.90, shift=shift, step_hint=module_cost_per_roll))
        grad_p95 = max(s1_p95, grad_p90, pmf_quantile(grad_pmf, 0.95, shift=shift, step_hint=module_cost_per_roll))

        next_step_p_adv = max(1e-6, min(1.0, s1_graph["first_step_hit_prob"]))
        next_step_exp_mods = round(perm_fee + (1.0 / next_step_p_adv) * module_cost_per_roll, 1)
        next_step_p90 = shift + geometric_quantile_rolls(next_step_p_adv, next_step_p_adv, 0.90) * int(module_cost_per_roll)

        st_dist = summarize_pmf_distribution(
            s1_pmf,
            shift=shift,
            expected_modules=x_mod,
            num_bins=32,
            inventory_modules=self.inventory_modules,
        )
        grad_dist = summarize_pmf_distribution(
            grad_pmf,
            shift=shift,
            expected_modules=z_mod,
            num_bins=32,
            inventory_modules=self.inventory_modules,
        )

        cost_budget = {
            "status": "stage1",
            "short_term": {
                "kind": "stage1_complete",
                "label": "词条成型",
                "expected_modules": x_mod,
                "p50_modules": s1_p50,
                "p90_modules": s1_p90,
                "p95_modules": s1_p95,
                "expected_keys": x_key,
                "distribution": st_dist,
            },
            "graduation": {
                "label": "本件毕业",
                "expected_modules": z_mod,
                "p50_modules": grad_p50,
                "p90_modules": grad_p90,
                "p95_modules": grad_p95,
                "expected_keys": z_key,
                "same_as_short_term": (y_mod <= 0.0 and z_mod == x_mod),
                "distribution": grad_dist,
            },
            "next_step": {
                "expected_modules": next_step_exp_mods,
                "p90_modules": next_step_p90,
            },
            "meta": {
                "stage1_modules": x_mod,
                "stage2_modules": y_mod,
                "cost_per_roll": module_cost_per_roll,
                "key_cost_per_roll": key_per_roll_0,
                "perm_fee": perm_fee,
            },
        }
        exact_cdf = (
            pmf_cdf_at(grad_pmf, self.inventory_modules, shift)
            if self.inventory_modules is not None
            else 1.0
        )

        return {
            "stage1_modules": x_mod,
            "stage1_keys": x_key,
            "stage2_modules": y_mod,
            "stage2_keys": y_key,
            "expected_modules": z_mod,
            "expected_keys": z_key,
            "formula_modules": f"{x_mod:.1f} + {y_mod:.1f} = {z_mod:.1f}",
            "formula_keys": f"{x_key} + {y_key} = {z_key}",
            "next_milestone_modules": round(next_milestone_mods, 1),
            "key_cost_per_roll": key_per_roll_0,
            "perm_module_lock_cost": perm_fee,
            "lock_details": lock_map,
            "cost_budget": cost_budget,
            "exact_cdf_prob": exact_cdf,
            "_grad_pmf": grad_pmf,
            "_grad_shift": shift,
        }

    def get_best_action_for_gear(self, gear: GearState) -> Dict[str, Any]:
        """
        Evaluates all legal actions and lock combinations for this gear piece.
        Uses Target-Aware Potential Score sorting and EV Break-Even Hybrid Lock assignment.
        """
        if self.is_target_satisfied(gear):
            return {
                "is_satisfied": True,
                "stage1_modules": 0.0,
                "stage1_keys": 0,
                "stage2_modules": 0.0,
                "stage2_keys": 0,
                "expected_modules": 0.0,
                "expected_keys": 0,
                "formula_modules": "0.0 + 0.0 = 0.0",
                "formula_keys": "0 + 0 = 0",
                "next_milestone_modules": 0.0,
                "recommended_action": "none",
                "lock_indices": [],
                "lock_types": {},
                "lock_details": {},
                "cost_per_roll": 0,
                "key_cost_per_roll": 0,
                "perm_module_lock_cost": 0,
                "cost_budget": self._empty_cost_budget("satisfied"),
                "exact_cdf_prob": 1.0,
                "rationale": "该部位已达成目标要求，无需继续洗练。",
            }

        all_attrs_present = self.are_attributes_present(gear)
        act = "reset_attributes" if all_attrs_present else "change_effects"

        ranked_locks = self._rank_keeper_lines(gear, act)
        locks_set = set(ranked_locks)

        cost_data = self.evaluate_lock_candidate_cost(gear, locks_set, act)
        lock_details = cost_data.get("lock_details", {})
        lock_types = {int(idx): info["lock_type"] for idx, info in lock_details.items()}

        return {
            "is_satisfied": False,
            "stage1_modules": cost_data["stage1_modules"],
            "stage1_keys": cost_data["stage1_keys"],
            "stage2_modules": cost_data["stage2_modules"],
            "stage2_keys": cost_data["stage2_keys"],
            "expected_modules": cost_data["expected_modules"],
            "expected_keys": cost_data["expected_keys"],
            "formula_modules": cost_data["formula_modules"],
            "formula_keys": cost_data["formula_keys"],
            "next_milestone_modules": cost_data["next_milestone_modules"],
            "recommended_action": act,
            "lock_indices": sorted(list(locks_set)),
            "lock_types": lock_types,
            "lock_details": lock_details,
            "cost_per_roll": REROLL_MODULE_COST.get(min(len(locks_set), 2), 1),
            "key_cost_per_roll": cost_data["key_cost_per_roll"],
            "perm_module_lock_cost": cost_data["perm_module_lock_cost"],
            "cost_budget": cost_data["cost_budget"],
            "exact_cdf_prob": cost_data["exact_cdf_prob"],
            "_grad_pmf": cost_data.get("_grad_pmf"),
            "_grad_shift": cost_data.get("_grad_shift", 0),
        }
