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

    def _compute_stage1_dp(
        self,
        gear: GearState,
        initial_locks: Set[int],
    ) -> Dict[str, Any]:
        """
        Exact DAG Backward Induction DP (<= 64 reachable states) for Stage 1 (Change Effects).
        Computes:
          - expected_rolls: total Stage 1 expected rolls to hit all target attributes
          - first_step_hit_prob: single-roll prob from current state of hitting >=1 useful line
          - first_lock_hold_rolls: expected rolls spent under initial_locks
          - extra_lock_modules / extra_lock_keys: expected mid-Stage-1 lock fees after initial_locks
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
                "roll_modules_excl_init_lock": 0.0,
                "roll_keys_excl_init_lock": 0.0,
            }

        prob_blue_black = sum(TIER_WEIGHTS[11:])  # 0.04 (T12..T15)
        sec_set = set(self.secondary_pool)
        memo: Dict[Tuple[int, int, int], Dict[str, float]] = {}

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
        }

    def _compute_stage2_markov(
        self,
        gear: GearState,
        fixed_locks: Set[int],
    ) -> Dict[str, Any]:
        """
        Sequential-lock Markov Chain over subsets of unmet target slots (<= 2^3 = 8 subsets)
        for Stage 2 (Reset Attributes).
        Correctly models incremental lock escalation (L0 -> L0+1 -> min(2, L0+2)) as slots finish.
        """
        unmet_info: List[Tuple[int, float, float]] = []  # (slot_idx, p_init, p_retry)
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
                # Average retry conditional prob across failed tiers (1..min_t-1)
                fail_weights = [TIER_WEIGHTS[t - 1] for t in range(1, min_t)]
                sum_fw = sum(fail_weights)
                if sum_fw > 0:
                    p_retry = 0.0
                    for t_idx, fw in enumerate(fail_weights, start=1):
                        c_probs = get_conditional_tier_probs(exclude_tier=t_idx)
                        p_retry += (fw / sum_fw) * sum(c_probs[min_t - 1 :])
                    p_retry = max(0.01, min(1.0, p_retry))
                else:
                    p_retry = p_init
                unmet_info.append((idx, p_init, p_retry))

        n_unmet = len(unmet_info)
        if n_unmet == 0:
            return {
                "expected_rolls": 0.0,
                "expected_modules_rolls": 0.0,
                "extra_keys_rolls": 0.0,
            }

        # Exact number of initially locked slots (never inflate for unlocked blank/junk slots)
        base_locks = min(2, len(fixed_locks))

        def _extra_lock_key_cost(num_l: int) -> float:
            if self.lock_mode == "module" or num_l <= base_locks:
                return 0.0
            cost = 0.0
            for lk_pos in range(base_locks + 1, min(2, num_l) + 1):
                cost += float(CUSTOM_LOCK_KEY_COST[lk_pos])
            return cost

        # Solve retry expected values V_retry[mask] bottom-up for nonempty bitmasks of unmet_info
        v_retry_rolls: Dict[int, float] = {0: 0.0}
        v_retry_mods: Dict[int, float] = {0: 0.0}
        v_retry_extra_keys: Dict[int, float] = {0: 0.0}

        for mask in range(1, 1 << n_unmet):
            bits = [i for i in range(n_unmet) if (mask & (1 << i))]
            cur_locks = min(2, base_locks + (n_unmet - len(bits)))
            c_mod = float(REROLL_MODULE_COST.get(cur_locks, 1))
            c_extra_key = _extra_lock_key_cost(cur_locks)

            p_stay = 1.0
            sum_child_r = 0.0
            sum_child_m = 0.0
            sum_child_k = 0.0

            # Enumerate hit/miss outcomes among slots in mask (size <= 3 -> <= 8 submasks)
            k_len = len(bits)
            for h_mask in range(1 << k_len):
                trans_p = 1.0
                next_mask = mask
                for bi in range(k_len):
                    p_s = unmet_info[bits[bi]][2]  # p_retry
                    if h_mask & (1 << bi):
                        trans_p *= p_s
                        next_mask &= ~(1 << bits[bi])
                    else:
                        trans_p *= (1.0 - p_s)
                if next_mask == mask:
                    p_stay = trans_p
                else:
                    sum_child_r += trans_p * v_retry_rolls[next_mask]
                    sum_child_m += trans_p * v_retry_mods[next_mask]
                    sum_child_k += trans_p * v_retry_extra_keys[next_mask]

            denom = max(1e-6, 1.0 - p_stay)
            v_retry_rolls[mask] = (1.0 + sum_child_r) / denom
            v_retry_mods[mask] = (c_mod + sum_child_m) / denom
            v_retry_extra_keys[mask] = (c_extra_key + sum_child_k) / denom

        # First step uses exact current line tiers (p_init)
        full_mask = (1 << n_unmet) - 1
        cur_locks_0 = base_locks
        c_mod_0 = float(REROLL_MODULE_COST.get(cur_locks_0, 1))
        c_extra_key_0 = _extra_lock_key_cost(cur_locks_0)

        exp_r = 1.0
        exp_m = c_mod_0
        exp_extra_k = c_extra_key_0

        for h_mask in range(1 << n_unmet):
            trans_p = 1.0
            next_mask = full_mask
            for bi in range(n_unmet):
                p_init = unmet_info[bi][1]
                if h_mask & (1 << bi):
                    trans_p *= p_init
                    next_mask &= ~(1 << bi)
                else:
                    trans_p *= (1.0 - p_init)
            if next_mask > 0:
                exp_r += trans_p * v_retry_rolls[next_mask]
                exp_m += trans_p * v_retry_mods[next_mask]
                exp_extra_k += trans_p * v_retry_extra_keys[next_mask]

        return {
            "expected_rolls": exp_r,
            "expected_modules_rolls": exp_m,
            "extra_keys_rolls": exp_extra_k,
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

    def evaluate_lock_candidate_cost(
        self,
        gear: GearState,
        lock_indices: Set[int],
        action_type: str,
        resolved_locks: Optional[Dict[int, Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """
        Computes two-stage analytical expectation + hybrid EV lock billing:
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
            }

        # Case 2: Reset Attributes
        if action_type == "reset_attributes":
            s2_data = self._compute_stage2_markov(gear, lock_indices)
            s2_rolls = s2_data["expected_rolls"]
            if s2_rolls <= 0:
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
                }

            lock_map = resolved_locks or self.resolve_slot_lock_types(
                gear, ordered_locks, "reset_attributes", stage1_rolls=0.0, stage2_rolls=s2_rolls
            )
            perm_fee = sum(info["perm_module_fee"] for info in lock_map.values())
            key_per_roll_0 = sum(info["key_per_roll"] for info in lock_map.values())

            # Stage 2 modules and keys: existing module locks contribute 0 new cost,
            # newly added key locks pay key_per_roll_0 across Stage 2, and sequential newly-locked slots add extra_keys_rolls
            y_mod = round(perm_fee + s2_data["expected_modules_rolls"], 1)
            x_mod, x_key = 0.0, 0
            y_key = int(round(s2_rolls * key_per_roll_0 + s2_data["extra_keys_rolls"]))
            z_mod = round(x_mod + y_mod, 1)
            z_key = x_key + y_key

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
            }

        # Case 3: Change Effects
        locked_attrs = {gear.lines[i].attribute for i in lock_indices if gear.lines[i].attribute}
        needed_primary = set(self.target_keys) - locked_attrs
        unlocked_slots = [i for i in range(3) if i not in lock_indices]

        if not unlocked_slots:
            unlocked_slots = []

        # Compute Stage 1 DP rolls
        s1_dp = self._compute_stage1_dp(gear, lock_indices)
        stage1_rolls = s1_dp["expected_rolls"]

        # Estimate Stage 2 upgrade burden after hitting Stage 1 targets (used for both total cost & EV hold horizon)
        stage2_rolls_per_new_attr: List[float] = []
        target_count = len(self.target_keys) + self.secondary_needed
        stage2_locks = min(2, max(0, target_count - 1))
        s2_mod_cost = float(REROLL_MODULE_COST.get(stage2_locks, 2))
        s2_key_cost = 0
        if self.lock_mode == "key":
            if stage2_locks == 1:
                s2_key_cost = CUSTOM_LOCK_KEY_COST[1]
            elif stage2_locks >= 2:
                s2_key_cost = CUSTOM_LOCK_KEY_COST[1] + CUSTOM_LOCK_KEY_COST[2]

        substandard_locked_attrs = [
            gear.lines[i].attribute
            for i in lock_indices
            if gear.lines[i].attribute
            and gear.lines[i].attribute in self.target_attrs
            and gear.lines[i].tier < self.target_attrs[gear.lines[i].attribute]
        ]

        stage2_reset_modules = 0.0
        stage2_reset_keys = 0.0
        total_s2_rolls = 0.0

        for attr in list(needed_primary) + substandard_locked_attrs:
            min_t = self.target_attrs[attr]
            if min_t > 1:
                p_tier_ok = sum(TIER_WEIGHTS[min_t - 1 :])
                prob_needs_reset = (1.0 - p_tier_ok) if attr in needed_primary else 1.0
                cond_p = max(0.02, min(1.0, p_tier_ok / 0.90))
                exp_resets = prob_needs_reset * (1.0 / cond_p)
                total_s2_rolls += exp_resets
                stage2_reset_modules += exp_resets * s2_mod_cost
                stage2_reset_keys += exp_resets * s2_key_cost
                stage2_rolls_per_new_attr.append(exp_resets)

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
        x_mod_raw = perm_fee + s1_dp["roll_modules_total"]
        x_key_raw = (stage1_rolls * key_per_roll_0) + s1_dp["roll_keys_extra"]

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
        }
