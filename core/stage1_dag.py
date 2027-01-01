"""
Stage-1 Change-Effects Exact Without-Replacement Hit Probability and Bellman Optimal DAG MDP Solver (v2).
"""

from typing import Any, Dict, List, Set, Tuple

from .constants import (
    ATTRIBUTE_WEIGHTS,
    CUSTOM_LOCK_KEY_COST,
    CUSTOM_MODULE_PERM_LOCK_COST,
    REROLL_MODULE_COST,
    SLOT_CHANCES,
    TIER_WEIGHTS,
    compute_effective_exchange_rate,
)
from .mechanics import GearState

_POPCNT3: Tuple[int, ...] = (0, 1, 1, 2, 1, 2, 2, 3)


def _build_slot_configs_forward() -> Tuple[Tuple[Tuple[Tuple[int, ...], float], ...], ...]:
    """Build exact forward-order [0, 1, 2] slot activation configs for every lock_mask."""
    configs: List[Tuple[Tuple[Tuple[int, ...], float], ...]] = []
    for lm in range(8):
        unlocked = [s for s in range(3) if not (lm & (1 << s))]
        num_u = len(unlocked)
        rows: List[Tuple[Tuple[int, ...], float]] = []
        for s_mask in range(1 << num_u):
            # True forward draw order 0 -> 1 -> 2 (eliminates Wallenius order bias)
            active = tuple(unlocked[i] for i in range(num_u) if (s_mask & (1 << i)))
            cfg_p = 1.0
            for i in range(num_u):
                ps = SLOT_CHANCES[unlocked[i]]
                cfg_p *= ps if (s_mask & (1 << i)) else (1.0 - ps)
            rows.append((active, cfg_p))
        configs.append(tuple(rows))
    return tuple(configs)


_SLOT_CONFIGS_FWD: Tuple[Tuple[Tuple[Tuple[int, ...], float], ...], ...] = _build_slot_configs_forward()


def _advance_recurrence_sparse(
    child_pmf: List[float],
    child_lo: int,
    child_hi: int,
    c_i: int,
    p_adv_eff: float,
    p_stay: float,
    cap: int,
) -> Tuple[List[float], int, int]:
    arr = [0.0] * (cap + 1)
    if child_lo > cap or child_hi < child_lo:
        return arr, cap + 1, -1
    lo = child_lo + c_i
    if lo > cap:
        return arr, cap + 1, -1
    main_end = min(cap, child_hi + c_i)
    hi = -1
    for m in range(lo, main_end + 1):
        val = p_adv_eff * child_pmf[m - c_i] + p_stay * arr[m - c_i]
        arr[m] = val
        if val > 1e-15:
            hi = m
    if p_stay > 0.0 and main_end < cap:
        zero_run = 0
        for m in range(main_end + 1, cap + 1):
            val = p_stay * arr[m - c_i]
            if val <= 1e-15:
                zero_run += 1
                if zero_run >= c_i:
                    break
            else:
                zero_run = 0
                arr[m] = val
                hi = m
    if hi < lo:
        return arr, cap + 1, -1
    return arr, lo, hi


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
        draw_prob = (w * cnt) / cur_total
        next_groups = list(group_counts)
        next_groups[idx] = (w, cnt - 1)
        prob += draw_prob * _prob_miss_grouped_draws(rem_draws - 1, next_groups, cur_total - w)
    return prob


def compute_prob_hitting_any_target(
    needed_attrs: Set[str],
    target_slots: List[int],
    excluded_attrs: Set[str],
) -> float:
    """
    Compute exact single-roll probability that AT LEAST ONE attribute in `needed_attrs`
    appears across `target_slots`, accounting for slot chances and without-replacement draws.
    """
    if not needed_attrs or not target_slots:
        return 0.0

    avail_weights = {a: w for a, w in ATTRIBUTE_WEIGHTS.items() if a not in excluded_attrs}
    total_pool_weight = sum(avail_weights.values())
    if total_pool_weight == 0 or sum(avail_weights.get(a, 0) for a in needed_attrs) == 0:
        return 0.0

    weight_counts: Dict[int, int] = {}
    for a, w in avail_weights.items():
        if a not in needed_attrs:
            weight_counts[w] = weight_counts.get(w, 0) + 1
    non_target_groups = sorted(weight_counts.items())

    num_slots = len(target_slots)
    total_prob = 0.0
    for mask in range(1, 1 << num_slots):
        active_count = 0
        cfg_prob = 1.0
        for i in range(num_slots):
            p_s = SLOT_CHANCES[target_slots[i]]
            if mask & (1 << i):
                cfg_prob *= p_s
                active_count += 1
            else:
                cfg_prob *= 1.0 - p_s
        p_miss = _prob_miss_grouped_draws(active_count, non_target_groups, total_pool_weight)
        total_prob += cfg_prob * (1.0 - p_miss)
    return total_prob


class Stage1DAGMixin:
    """Stage-1 Change Effects keeper ranking, Bellman Optimal DAG MDP, and PMF evaluation."""

    def _rank_keeper_lines(self, gear: GearState, action_type: str) -> List[int]:
        """
        Rank legal lock candidates on this gear by:
        (already_perm_module_lock DESC, is_primary DESC, slot_potential_score DESC)
        and return at most 2 slot indices.
        """
        missing_primary = set(self.target_keys) - {l.attribute for l in gear.lines if l.attribute}
        empty_or_junk_high_slots = any(
            idx > 0 and (not gear.lines[idx].attribute or gear.lines[idx].attribute not in self.target_attrs)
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
                    if line.tier >= self.target_attrs[attr] and (
                        is_perm or attr not in self.floor_safe_attrs or line.tier >= 12
                    ):
                        keep = True
                elif is_sec and self.secondary_needed > 0:
                    if line.tier >= self.secondary_min_tier and (
                        is_perm or self.secondary_min_tier > 1 or line.tier >= 12
                    ):
                        keep = True
                elif is_perm and line.tier >= 12:
                    keep = True
                if keep:
                    is_target_line = 1 if (is_pri or (is_sec and self.secondary_needed > 0)) else 0
                    scored_candidates.append(((is_target_line, is_perm, is_pri, pot["score"], idx), idx))
            else:
                keep = False
                if is_perm:
                    keep = True
                elif is_pri:
                    min_t = self.target_attrs[attr]
                    lock_threshold = max(min_t, 12) if idx == 0 else 1
                    if line.tier >= lock_threshold:
                        keep = True
                elif is_sec and self.secondary_needed > 0:
                    if idx == 2 and line.tier >= max(1, min(11, self.secondary_min_tier - 3)):
                        keep = True
                    elif idx == 1 and not missing_primary and not (empty_or_junk_high_slots and missing_primary):
                        if line.tier >= self.secondary_min_tier:
                            keep = True
                    elif idx == 0 and not missing_primary and line.tier >= 12:
                        keep = True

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
                    scored_candidates.append(((is_perm, is_pri, pot["score"], idx), idx))

        scored_candidates.sort(key=lambda item: item[0], reverse=True)
        return [idx for _, idx in scored_candidates[:2]]

    def _solve_stage1_dp_graph(
        self,
        gear: GearState,
        initial_locks: Set[int],
    ) -> Dict[str, Any]:
        """
        Exact Forward-Order (0->1->2) Bellman Optimal DAG MDP for Stage 1 (Change Effects).
        At every roll outcome, selects the optimal subset of newly hit target/secondary lines to lock
        (or discard to stay in current state) minimizing expected Stage-1 module cost via Howard
        policy iteration per DAG state.
        """
        present_attrs = {gear.lines[i].attribute for i in initial_locks if gear.lines[i].attribute}
        missing_pri_list = [k for k in self.target_keys if k not in present_attrs][:3]
        init_pri_mask = (1 << len(missing_pri_list)) - 1

        locked_sec_count = sum(
            1
            for i in initial_locks
            if gear.lines[i].attribute
            and gear.lines[i].attribute in self.secondary_pool
            and gear.lines[i].attribute not in self.target_attrs
        )
        init_sec_left = min(3, max(0, self.secondary_needed - locked_sec_count))
        init_lock_mask = 0
        for i in initial_locks:
            init_lock_mask |= 1 << i

        sec_set = set(self.secondary_pool)
        pri_set = set(missing_pri_list)
        pri_items = [(b, ATTRIBUTE_WEIGHTS[attr]) for b, attr in enumerate(missing_pri_list)]

        pool_nonpri_w = 0
        pool_s10 = 0
        pool_s12 = 0
        pool_j10 = 0
        pool_j12 = 0
        for a, w in ATTRIBUTE_WEIGHTS.items():
            if a in present_attrs or a in pri_set:
                continue
            pool_nonpri_w += w
            if a in sec_set:
                if w == 10:
                    pool_s10 += 1
                else:
                    pool_s12 += 1
            else:
                if w == 10:
                    pool_j10 += 1
                else:
                    pool_j12 += 1

        if init_pri_mask == 0 and init_sec_left == 0:
            return {
                "expected_rolls": 0.0,
                "first_step_hit_prob": 1.0,
                "first_lock_hold_rolls": 0.0,
                "roll_modules_total": 0.0,
                "roll_keys_extra": 0.0,
                "init_key": (init_lock_mask << 9),
                "state_graph": {},
                "is_empty": True,
            }

        if _POPCNT3[init_lock_mask] + len(missing_pri_list) + init_sec_left > 3 or init_sec_left > (pool_s10 + pool_s12):
            return {
                "expected_rolls": 1e6,
                "first_step_hit_prob": 1e-6,
                "first_lock_hold_rolls": 1e6,
                "roll_modules_total": 1e6,
                "roll_keys_extra": 0.0,
                "init_key": (init_lock_mask << 9),
                "state_graph": {},
                "is_empty": True,
            }

        init_lock_count = min(2, _POPCNT3[init_lock_mask])
        memo: Dict[int, Dict[str, float]] = {}
        state_graph: Dict[int, Tuple[Tuple[Tuple[int, float], ...], float, int]] = {}

        def solve_state(lock_mask: int, pri_mask: int, sec_left: int, used_s10: int, used_s12: int) -> Dict[str, float]:
            if pri_mask == 0 and sec_left == 0:
                return {"rolls": 0.0, "roll_mods": 0.0, "roll_keys": 0.0, "hit_prob": 1.0, "hold_rolls": 0.0}
            key = (lock_mask << 9) | (pri_mask << 6) | (sec_left << 4) | (used_s10 << 2) | used_s12
            if key in memo:
                return memo[key]

            if len(memo) >= 256:
                unlocked = [s for s in range(3) if not (lock_mask & (1 << s))]
                locked_excl = {missing_pri_list[b] for b in range(len(missing_pri_list)) if not (pri_mask & (1 << b))}
                need_set = {missing_pri_list[b] for b in range(len(missing_pri_list)) if (pri_mask & (1 << b))}
                if sec_left > 0:
                    need_set.update(sec_set)
                p_h = max(0.01, compute_prob_hitting_any_target(need_set, unlocked, locked_excl))
                r = 1.0 / p_h
                c_mod = REROLL_MODULE_COST.get(min(2, _POPCNT3[lock_mask]), 1)
                return {"rolls": r, "roll_mods": r * c_mod, "roll_keys": 0.0, "hit_prob": p_h, "hold_rolls": r}

            cur_lcnt = _POPCNT3[lock_mask]
            if cur_lcnt >= 3 or (cur_lcnt + _POPCNT3[pri_mask] + sec_left > 3):
                return {"rolls": 1e6, "roll_mods": 1e6, "roll_keys": 0.0, "hit_prob": 1e-6, "hold_rolls": 1e6}

            rem_s10 = max(0, pool_s10 - used_s10)
            rem_s12 = max(0, pool_s12 - used_s12)
            avail_total_w = pool_nonpri_w - 10 * used_s10 - 12 * used_s12
            for b, w in pri_items:
                if pri_mask & (1 << b):
                    avail_total_w += w
            if avail_total_w <= 0:
                return {"rolls": 0.0, "roll_mods": 0.0, "roll_keys": 0.0, "hit_prob": 1.0, "hold_rolls": 0.0}

            if sec_left > 0:
                s10, s12, j10, j12 = rem_s10, rem_s12, pool_j10, pool_j12
            else:
                s10, s12, j10, j12 = 0, 0, rem_s10 + pool_j10, rem_s12 + pool_j12

            # Group outcomes by best_child_key -> total probability
            # None means no valid target/sec hit (forced stay)
            best_child_probs: Dict[int, float] = {}
            forced_stay_p = 0.0
            child_cache_local: Dict[int, Dict[str, float]] = {}

            def _get_child(nk: int) -> Dict[str, float]:
                if ((nk >> 4) & 31) == 0:
                    return {"rolls": 0.0, "roll_mods": 0.0, "roll_keys": 0.0, "hit_prob": 1.0, "hold_rolls": 0.0}
                c = child_cache_local.get(nk)
                if c is None:
                    c = solve_state(nk >> 9, (nk >> 6) & 7, (nk >> 4) & 3, (nk >> 2) & 3, nk & 3)
                    child_cache_local[nk] = c
                return c

            def enum_draws(
                idx_slot: int,
                active_slots: Tuple[int, ...],
                n_active: int,
                cur_total_w: int,
                rem_pri_mask: int,
                cs10: int,
                cs12: int,
                cj10: int,
                cj12: int,
                cur_prob: float,
                hits: Tuple[Tuple[int, int, int], ...],
            ) -> None:
                nonlocal forced_stay_p
                if cur_prob <= 1e-12:
                    return
                if idx_slot == n_active:
                    if not hits:
                        forced_stay_p += cur_prob
                        return
                    # Check if all remaining primary & secondary targets are present across the 3 slots
                    hit_pri_m = 0
                    hit_sec_c = 0
                    for _, kind, val in hits:
                        if kind == 0:
                            hit_pri_m |= 1 << val
                        else:
                            hit_sec_c += 1
                    if hit_pri_m == pri_mask and hit_sec_c >= sec_left:
                        term_k = (lock_mask << 9)
                        best_child_probs[term_k] = best_child_probs.get(term_k, 0.0) + cur_prob
                        return

                    # Choose the Bellman-optimal non-empty subset of newly hit slots to lock (total locks <= 2)
                    nh = len(hits)
                    best_nk = -1
                    best_mods = 1e18
                    for hm in range(1, 1 << nh):
                        add_l = _POPCNT3[hm] if hm < 8 else bin(hm).count("1")
                        if cur_lcnt + add_l > 2:
                            continue
                        nlm = lock_mask
                        npm = pri_mask
                        nsl = sec_left
                        nu10 = used_s10
                        nu12 = used_s12
                        valid = True
                        for bi in range(nh):
                            if not ((hm >> bi) & 1):
                                continue
                            s_id, kind, val = hits[bi]
                            nlm |= 1 << s_id
                            if kind == 0:
                                npm &= ~(1 << val)
                            else:
                                if nsl <= 0:
                                    valid = False
                                    break
                                nsl -= 1
                                if val == 10:
                                    nu10 += 1
                                else:
                                    nu12 += 1
                        if not valid:
                            continue
                        nk = (nlm << 9) | (npm << 6) | (nsl << 4) | (nu10 << 2) | nu12
                        cm = _get_child(nk)["roll_mods"]
                        if cm < best_mods - 1e-12:
                            best_mods = cm
                            best_nk = nk

                    if best_nk == -1:
                        forced_stay_p += cur_prob
                    else:
                        best_child_probs[best_nk] = best_child_probs.get(best_nk, 0.0) + cur_prob
                    return

                slot_id = active_slots[idx_slot]
                if cur_total_w <= 0:
                    enum_draws(idx_slot + 1, active_slots, n_active, cur_total_w, rem_pri_mask, cs10, cs12, cj10, cj12, cur_prob, hits)
                    return

                nxt_idx = idx_slot + 1
                for b_idx, w in pri_items:
                    if rem_pri_mask & (1 << b_idx):
                        enum_draws(
                            nxt_idx, active_slots, n_active, cur_total_w - w,
                            rem_pri_mask & ~(1 << b_idx), cs10, cs12, cj10, cj12,
                            cur_prob * (w / cur_total_w), hits + ((slot_id, 0, b_idx),),
                        )
                if cs10 > 0:
                    enum_draws(
                        nxt_idx, active_slots, n_active, cur_total_w - 10,
                        rem_pri_mask, cs10 - 1, cs12, cj10, cj12,
                        cur_prob * ((10 * cs10) / cur_total_w), hits + ((slot_id, 1, 10),),
                    )
                if cs12 > 0:
                    enum_draws(
                        nxt_idx, active_slots, n_active, cur_total_w - 12,
                        rem_pri_mask, cs10, cs12 - 1, cj10, cj12,
                        cur_prob * ((12 * cs12) / cur_total_w), hits + ((slot_id, 1, 12),),
                    )
                if cj10 > 0:
                    enum_draws(
                        nxt_idx, active_slots, n_active, cur_total_w - 10,
                        rem_pri_mask, cs10, cs12, cj10 - 1, cj12,
                        cur_prob * ((10 * cj10) / cur_total_w), hits,
                    )
                if cj12 > 0:
                    enum_draws(
                        nxt_idx, active_slots, n_active, cur_total_w - 12,
                        rem_pri_mask, cs10, cs12, cj10, cj12 - 1,
                        cur_prob * ((12 * cj12) / cur_total_w), hits,
                    )

            for active, cfg_p in _SLOT_CONFIGS_FWD[lock_mask]:
                n_act = len(active)
                if n_act == 0:
                    forced_stay_p += cfg_p
                else:
                    enum_draws(0, active, n_act, avail_total_w, pri_mask, s10, s12, j10, j12, cfg_p, ())

            cur_locks = min(2, cur_lcnt)
            roll_mod_cost = float(REROLL_MODULE_COST.get(cur_locks, 1))
            roll_key_cost = 0.0
            if self.lock_mode != "module" and cur_locks > init_lock_count:
                for lk_pos in range(init_lock_count + 1, cur_locks + 1):
                    roll_key_cost += float(CUSTOM_LOCK_KEY_COST[lk_pos])

            # Howard Policy Iteration to decide which child outcomes to accept (V(child) < V(self)) vs discard (stay)
            v_mods = 1e9
            for _ in range(25):
                p_stay = forced_stay_p
                sum_c_mods = 0.0
                for nk, pr in best_child_probs.items():
                    cm = _get_child(nk)["roll_mods"]
                    if cm < v_mods - 1e-12:
                        sum_c_mods += pr * cm
                    else:
                        p_stay += pr
                p_adv = max(1e-9, 1.0 - p_stay)
                v_new = (roll_mod_cost + sum_c_mods) / p_adv
                if abs(v_new - v_mods) < 1e-11:
                    v_mods = v_new
                    break
                v_mods = v_new

            # Finalize accepted transitions under optimal policy
            p_stay = forced_stay_p
            non_stay_raw: List[Tuple[int, float]] = []
            sum_ns = 0.0
            for nk, pr in best_child_probs.items():
                if _get_child(nk)["roll_mods"] < v_mods - 1e-12:
                    non_stay_raw.append((nk, pr))
                    sum_ns += pr
                else:
                    p_stay += pr

            p_advance = max(1e-6, 1.0 - p_stay)
            exp_stay_rolls = 1.0 / p_advance
            total_rolls = exp_stay_rolls
            total_mods = exp_stay_rolls * roll_mod_cost
            total_keys = exp_stay_rolls * roll_key_cost
            for nk, pr in non_stay_raw:
                cond_p = pr / p_advance
                ch = _get_child(nk)
                total_rolls += cond_p * ch["rolls"]
                total_mods += cond_p * ch["roll_mods"]
                total_keys += cond_p * ch["roll_keys"]

            non_stay_norm = tuple((nk, tp / sum_ns) for nk, tp in non_stay_raw) if sum_ns > 0.0 else ()
            state_graph[key] = (non_stay_norm, p_stay, int(roll_mod_cost))
            res = {"rolls": total_rolls, "roll_mods": total_mods, "roll_keys": total_keys, "hit_prob": min(1.0, p_advance), "hold_rolls": exp_stay_rolls}
            memo[key] = res
            return res

        dp_res = solve_state(init_lock_mask, init_pri_mask, init_sec_left, 0, 0)
        init_key = (init_lock_mask << 9) | (init_pri_mask << 6) | (init_sec_left << 4)
        roll_mods_out = dp_res["roll_mods"]
        roll_keys_out = dp_res["roll_keys"]
        smart_perm_fees: Dict[Tuple[int, int], Tuple[int, int]] = {}

        if self.lock_mode == "smart" and state_graph:
            lambda_eff = compute_effective_exchange_rate(
                self.inventory_modules, self.inventory_keys, expected_rolls=max(1.0, dp_res["rolls"])
            )
            smart_memo: Dict[Tuple[int, int], Tuple[float, float]] = {}

            def _solve_smart_billing(k: int, perm_cnt: int) -> Tuple[float, float]:
                if ((k >> 4) & 31) == 0 or k not in state_graph:
                    return 0.0, 0.0
                sid = (k, perm_cnt)
                if sid in smart_memo:
                    return smart_memo[sid]
                non_stay_norm, p_stay, c_mod_i = state_graph[k]
                cur_locks = min(2, _POPCNT3[k >> 9])
                exp_stay = 1.0 / max(1e-6, 1.0 - p_stay)
                r_rem = memo[k]["rolls"] if k in memo else exp_stay
                add_perm_fee = 0
                new_perm_cnt = perm_cnt
                key_per_roll = 0.0
                for pos in range(perm_cnt + 1, cur_locks + 1):
                    k_rate = float(CUSTOM_LOCK_KEY_COST[pos])
                    f_mod = int(CUSTOM_MODULE_PERM_LOCK_COST[pos])
                    if r_rem * k_rate > f_mod * lambda_eff:
                        add_perm_fee += f_mod
                        new_perm_cnt = pos
                    else:
                        key_per_roll += k_rate
                smart_perm_fees[sid] = (add_perm_fee, new_perm_cnt)
                tot_m = float(add_perm_fee) + exp_stay * float(c_mod_i)
                tot_k = exp_stay * key_per_roll
                for nk, cp in non_stay_norm:
                    cm, ck = _solve_smart_billing(nk, new_perm_cnt)
                    tot_m += cp * cm
                    tot_k += cp * ck
                smart_memo[sid] = (tot_m, tot_k)
                return tot_m, tot_k

            roll_mods_out, roll_keys_out = _solve_smart_billing(init_key, init_lock_count)

        return {
            "expected_rolls": dp_res["rolls"],
            "first_step_hit_prob": dp_res["hit_prob"],
            "first_lock_hold_rolls": dp_res["hold_rolls"],
            "roll_modules_total": roll_mods_out,
            "roll_keys_extra": roll_keys_out,
            "init_key": init_key,
            "init_lock_count": init_lock_count,
            "smart_perm_fees": smart_perm_fees,
            "state_graph": state_graph,
            "is_empty": False,
        }

    def _eval_stage1_dual_pmf(
        self,
        graph_info: Dict[str, Any],
        terminal_pmf2: List[float],
        cap: int,
    ) -> Tuple[List[float], List[float]]:
        """Evaluate Stage-1 completion PMF and Stage-1->Stage-2 graduation PMF in a single DAG pass."""
        term_vec1 = [0.0] * (cap + 1)
        term_vec1[0] = 1.0
        term_vec2 = [0.0] * (cap + 1)
        lo2 = cap + 1
        hi2 = -1
        if terminal_pmf2:
            lim = min(cap + 1, len(terminal_pmf2))
            for idx in range(lim):
                v = terminal_pmf2[idx]
                term_vec2[idx] = v
                if v > 1e-15:
                    if idx < lo2:
                        lo2 = idx
                    hi2 = idx
        if graph_info.get("is_empty"):
            return term_vec1, term_vec2

        state_graph = graph_info["state_graph"]
        smart_perm_fees = graph_info.get("smart_perm_fees") or {}
        init_lock_cnt = int(graph_info.get("init_lock_count", 0))
        p_fb_default = max(0.01, min(1.0, float(graph_info.get("first_step_hit_prob", 0.1))))
        pmf_memo: Dict[Tuple[int, int], Tuple[List[float], int, int, List[float], int, int]] = {}

        def _shift_vec(vec: List[float], lo: int, hi: int, shift_i: int) -> Tuple[List[float], int, int]:
            if shift_i <= 0 or lo > hi:
                return vec, lo, hi
            out = [0.0] * (cap + 1)
            n_lo, n_hi = cap + 1, -1
            end = min(hi, cap - shift_i)
            for m in range(lo, end + 1):
                v = vec[m]
                if v > 0.0:
                    nm = m + shift_i
                    out[nm] = v
                    if nm < n_lo:
                        n_lo = nm
                    if nm > n_hi:
                        n_hi = nm
            return out, n_lo, n_hi

        def _dag_dual(key: int, perm_cnt: int) -> Tuple[List[float], int, int, List[float], int, int]:
            if ((key >> 4) & 31) == 0:
                return term_vec1, 0, 0, term_vec2, lo2, hi2
            memo_k = (key, perm_cnt)
            cached = pmf_memo.get(memo_k)
            if cached is not None:
                return cached
            node = state_graph.get(key)
            if node is None:
                lc = min(2, _POPCNT3[key >> 9])
                c_fb = int(REROLL_MODULE_COST.get(lc, 1))
                arr1, l1, h1 = _advance_recurrence_sparse(term_vec1, 0, 0, c_fb, p_fb_default, 1.0 - p_fb_default, cap)
                arr2, l2, h2 = _advance_recurrence_sparse(term_vec2, lo2, hi2, c_fb, p_fb_default, 1.0 - p_fb_default, cap)
                entry = (arr1, l1, h1, arr2, l2, h2)
                pmf_memo[memo_k] = entry
                return entry

            non_stay_norm, p_stay, c_mod_i = node
            if not non_stay_norm:
                entry = (term_vec1, 0, 0, term_vec2, lo2, hi2)
                pmf_memo[memo_k] = entry
                return entry

            add_perm_fee, next_perm_cnt = smart_perm_fees.get(memo_k, (0, perm_cnt))

            child1 = [0.0] * (cap + 1)
            child2 = [0.0] * (cap + 1)
            c_lo1, c_hi1 = cap + 1, -1
            c_lo2, c_hi2 = cap + 1, -1
            for nk, w_c in non_stay_norm:
                s1, l1, h1, s2, l2, h2 = _dag_dual(nk, next_perm_cnt)
                if l1 <= h1:
                    end1 = cap if h1 > cap else h1
                    if l1 < c_lo1:
                        c_lo1 = l1
                    if end1 > c_hi1:
                        c_hi1 = end1
                    for m in range(l1, end1 + 1):
                        v1 = s1[m]
                        if v1 > 0.0:
                            child1[m] += w_c * v1
                if l2 <= h2:
                    end2 = cap if h2 > cap else h2
                    if l2 < c_lo2:
                        c_lo2 = l2
                    if end2 > c_hi2:
                        c_hi2 = end2
                    for m in range(l2, end2 + 1):
                        v2 = s2[m]
                        if v2 > 0.0:
                            child2[m] += w_c * v2

            p_adv_eff = max(1e-6, 1.0 - p_stay)
            arr1, al1, ah1 = _advance_recurrence_sparse(child1, c_lo1, c_hi1, c_mod_i, p_adv_eff, p_stay, cap)
            arr2, al2, ah2 = _advance_recurrence_sparse(child2, c_lo2, c_hi2, c_mod_i, p_adv_eff, p_stay, cap)
            if add_perm_fee > 0:
                arr1, al1, ah1 = _shift_vec(arr1, al1, ah1, add_perm_fee)
                arr2, al2, ah2 = _shift_vec(arr2, al2, ah2, add_perm_fee)
            entry = (arr1, al1, ah1, arr2, al2, ah2)
            pmf_memo[memo_k] = entry
            return entry

        arr1, _, _, arr2, _, _ = _dag_dual(graph_info["init_key"], init_lock_cnt)
        return arr1, arr2

    def _eval_stage1_pmf(
        self,
        graph_info: Dict[str, Any],
        terminal_pmf: List[float],
        cap: int,
    ) -> List[float]:
        """Evaluate exact discrete module-cost PMF across the Stage 1 DAG with arbitrary terminal PMF."""
        _, pmf = self._eval_stage1_dual_pmf(graph_info, terminal_pmf, cap)
        return pmf
