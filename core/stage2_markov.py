"""
Stage-2 Reset-Attributes Sequential-Lock Markov Chain & Post-Stage-1 Mixture Solver.
"""

import math
from typing import Any, Dict, List, Optional, Set, Tuple

from .constants import (
    CUSTOM_LOCK_KEY_COST,
    CUSTOM_MODULE_PERM_LOCK_COST,
    PMF_CAP,
    REROLL_MODULE_COST,
    TIER_WEIGHTS,
    compute_effective_exchange_rate,
    geometric_quantile_rolls,
)
from .mechanics import GearState, get_conditional_tier_probs


def _build_stage2_tier_tables() -> Tuple[Tuple[float, ...], Tuple[float, ...]]:
    survival = [0.0] * 16
    avg_retry = [1.0] * 16
    for t in range(1, 16):
        survival[t] = sum(TIER_WEIGHTS[t - 1 :])
        if t <= 1:
            avg_retry[t] = 1.0
            continue
        fail_weights = [TIER_WEIGHTS[k - 1] for k in range(1, t)]
        sum_fw = sum(fail_weights)
        if sum_fw <= 0.0:
            avg_retry[t] = 1.0
        else:
            p_retry = 0.0
            for t_idx, fw in enumerate(fail_weights, start=1):
                c_probs = get_conditional_tier_probs(exclude_tier=t_idx)
                p_retry += (fw / sum_fw) * sum(c_probs[t - 1 :])
            avg_retry[t] = max(0.01, min(1.0, p_retry))
    return tuple(survival), tuple(avg_retry)


_TIER_SURVIVAL_PROB, _AVG_RETRY_PROB = _build_stage2_tier_tables()


def _solve_stage2_plan_pmf(plan: Dict[str, Any], cap: int) -> Tuple[List[float], int]:
    n_unmet = plan["n_unmet"]
    if n_unmet == 0:
        out = [0.0] * (cap + 1)
        out[0] = 1.0
        return out, 0

    trans_cache = plan["trans_cache"]
    init_children = plan["init_children"]
    c_mod_0 = plan["c_mod_0"]
    smart_perm_fees = plan.get("smart_perm_fees") or {}
    base_locks = int(plan.get("base_locks", 0))
    zero_vec = [0.0] * (cap + 1)
    zero_vec[0] = 1.0

    def _shift_arr(arr_in: List[float], hi_in: int, shift_i: int) -> Tuple[List[float], int]:
        if shift_i <= 0 or hi_in < 0:
            return arr_in, hi_in
        out_a = [0.0] * (cap + 1)
        end = min(hi_in, cap - shift_i)
        n_hi = -1
        for m in range(end + 1):
            v = arr_in[m]
            if v > 0.0:
                nm = m + shift_i
                out_a[nm] = v
                if nm > n_hi:
                    n_hi = nm
        return out_a, n_hi

    pmf_retry: Dict[Tuple[int, int], Tuple[List[float], int]] = {}

    def _solve_mask_pmf(mask: int, perm_cnt: int) -> Tuple[List[float], int]:
        if mask == 0:
            return zero_vec, 0
        mk = (mask, perm_cnt)
        if mk in pmf_retry:
            return pmf_retry[mk]
        add_perm_fee, next_perm_cnt = smart_perm_fees.get(mk, (0, perm_cnt))
        c_mod_i, p_stay, _, children_list = trans_cache[mask]
        sum_child_p = sum(tp for _, tp in children_list)
        child_pmf = [0.0] * (cap + 1)
        child_hi = -1
        if sum_child_p > 0.0:
            for n_mask, tp in children_list:
                w_c = tp / sum_child_p
                src, src_hi = _solve_mask_pmf(n_mask, next_perm_cnt)
                if src_hi < 0:
                    continue
                end_m = cap if src_hi > cap else src_hi
                if end_m > child_hi:
                    child_hi = end_m
                for m in range(end_m + 1):
                    v = src[m]
                    if v > 0.0:
                        child_pmf[m] += w_c * v

        arr = [0.0] * (cap + 1)
        if child_hi < 0 or c_mod_i > cap:
            pmf_retry[mk] = (arr, -1)
            return arr, -1

        p_adv_eff = max(1e-6, 1.0 - p_stay)
        main_end = min(cap, child_hi + c_mod_i)
        hi = -1
        for m in range(c_mod_i, main_end + 1):
            val = p_adv_eff * child_pmf[m - c_mod_i] + p_stay * arr[m - c_mod_i]
            arr[m] = val
            if val > 1e-15:
                hi = m
        if p_stay > 0.0 and main_end < cap:
            zero_run = 0
            for m in range(main_end + 1, cap + 1):
                val = p_stay * arr[m - c_mod_i]
                if val <= 1e-15:
                    zero_run += 1
                    if zero_run >= c_mod_i:
                        break
                else:
                    zero_run = 0
                    arr[m] = val
                    hi = m
        if add_perm_fee > 0:
            arr, hi = _shift_arr(arr, hi, add_perm_fee)
        pmf_retry[mk] = (arr, hi)
        return arr, hi

    s2_pmf = [0.0] * (cap + 1)
    s2_hi = -1
    if c_mod_0 <= cap:
        for n_mask, tp in init_children:
            src, src_hi = _solve_mask_pmf(n_mask, base_locks)
            if src_hi < 0:
                continue
            end_m = min(cap, src_hi + c_mod_0)
            for m in range(c_mod_0, end_m + 1):
                v = src[m - c_mod_0]
                if v > 0.0:
                    s2_pmf[m] += tp * v
                    if m > s2_hi:
                        s2_hi = m
    return s2_pmf, s2_hi


class Stage2MarkovMixin:
    """Stage-2 Reset Attributes Markov chain expectations, discrete PMFs, and mixtures."""

    @staticmethod
    def _average_retry_prob_for_tier(min_t: int) -> float:
        """Exact conditional retry success probability averaged over tiers 1..min_t-1."""
        if min_t <= 1:
            return 1.0
        if min_t > 15:
            return _AVG_RETRY_PROB[15]
        return _AVG_RETRY_PROB[int(min_t)]

    def _solve_stage2_from_unmet_specs(
        self,
        unmet_specs: List[Tuple[float, float]],
        base_locks: int,
        compute_pmf: bool = True,
        max_cost: Optional[int] = None,
        return_plan: bool = False,
    ) -> Dict[str, Any]:
        """
        Exact sequential-lock Markov chain & discrete PMF over unmet target slots (len <= 3 -> <= 8 states).
        Each entry in `unmet_specs` is `(p_init, p_retry)`.
        """
        n_unmet = len(unmet_specs)
        if n_unmet == 0:
            cap = int(max_cost) if max_cost is not None else 0
            out: Dict[str, Any] = {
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
            if return_plan:
                out["_pmf_plan"] = {"n_unmet": 0}
            return out

        base_locks = min(2, max(0, int(base_locks)))

        def _extra_lock_key_cost(num_l: int) -> float:
            if self.lock_mode == "module" or num_l <= base_locks:
                return 0.0
            return sum(
                float(CUSTOM_LOCK_KEY_COST[lk_pos])
                for lk_pos in range(base_locks + 1, min(2, num_l) + 1)
            )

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
                    p_s = unmet_specs[bits[bi]][1]
                    if h_mask & (1 << bi):
                        trans_p *= p_s
                        next_mask &= ~(1 << bits[bi])
                    else:
                        trans_p *= 1.0 - p_s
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
                    trans_p *= 1.0 - p_init
            if trans_p > 0.0:
                init_children.append((next_mask, trans_p))
            if next_mask > 0:
                exp_r += trans_p * v_retry_rolls[next_mask]
                exp_m += trans_p * v_retry_mods[next_mask]
                exp_extra_k += trans_p * v_retry_extra_keys[next_mask]

        prod_miss_0 = 1.0
        prod_miss_r = 1.0
        for p_i, p_r in unmet_specs:
            prod_miss_0 *= 1.0 - p_i
            prod_miss_r *= 1.0 - p_r
        p0_any = max(1e-6, min(1.0, 1.0 - prod_miss_0))
        pr_any = max(1e-6, min(1.0, 1.0 - prod_miss_r))
        next_hit_rolls = 1.0 + (1.0 - p0_any) / pr_any
        next_hit_mods = next_hit_rolls * c_mod_0
        next_hit_p50_mods = geometric_quantile_rolls(p0_any, pr_any, 0.50) * c_mod_0_i
        next_hit_p90_mods = geometric_quantile_rolls(p0_any, pr_any, 0.90) * c_mod_0_i
        next_hit_p95_mods = geometric_quantile_rolls(p0_any, pr_any, 0.95) * c_mod_0_i

        smart_perm_fees: Dict[Tuple[int, int], Tuple[int, int]] = {}
        if self.lock_mode == "smart" and n_unmet >= 1:
            lambda_eff = compute_effective_exchange_rate(
                self.inventory_modules, self.inventory_keys, expected_rolls=max(1.0, exp_r)
            )
            s2_smart_memo: Dict[Tuple[int, int], Tuple[float, float]] = {}

            def _solve_s2_smart(mask: int, perm_cnt: int) -> Tuple[float, float]:
                if mask == 0:
                    return 0.0, 0.0
                sid = (mask, perm_cnt)
                if sid in s2_smart_memo:
                    return s2_smart_memo[sid]
                c_mod_i, p_stay_m, denom_m, children_list = trans_cache[mask]
                bits_rem = bin(mask).count("1")
                cur_locks = min(2, base_locks + (n_unmet - bits_rem))
                r_rem = v_retry_rolls[mask]
                add_perm = 0
                new_perm = perm_cnt
                k_roll = 0.0
                for pos in range(perm_cnt + 1, cur_locks + 1):
                    k_rate = float(CUSTOM_LOCK_KEY_COST[pos])
                    f_mod = int(CUSTOM_MODULE_PERM_LOCK_COST[pos])
                    if r_rem * k_rate > f_mod * lambda_eff:
                        add_perm += f_mod
                        new_perm = pos
                    else:
                        k_roll += k_rate
                smart_perm_fees[sid] = (add_perm, new_perm)
                sm = 0.0
                sk = 0.0
                for nm, tp_c in children_list:
                    cm, ck = _solve_s2_smart(nm, new_perm)
                    sm += tp_c * cm
                    sk += tp_c * ck
                res_s = (float(add_perm) + (float(c_mod_i) + sm) / denom_m, (k_roll + sk) / denom_m)
                s2_smart_memo[sid] = res_s
                return res_s

            exp_m = float(c_mod_0_i)
            exp_extra_k = float(c_extra_key_0)
            for nm0, tp0 in init_children:
                if nm0 > 0:
                    cm0, ck0 = _solve_s2_smart(nm0, base_locks)
                    exp_m += tp0 * cm0
                    exp_extra_k += tp0 * ck0

        plan = {
            "n_unmet": n_unmet,
            "c_mod_0": c_mod_0_i,
            "base_locks": base_locks,
            "smart_perm_fees": smart_perm_fees,
            "trans_cache": trans_cache,
            "init_children": init_children,
        }
        s2_pmf: List[float] = []
        if compute_pmf:
            cap_min = int(PMF_CAP.get("min", 240))
            cap_max = int(PMF_CAP.get("max", 3000))
            cap_mult = float(PMF_CAP.get("mult", 3.6))
            cap_pad = int(PMF_CAP.get("pad", 80))
            cap = (
                int(max_cost)
                if max_cost is not None
                else min(cap_max, max(cap_min, int(math.ceil(cap_mult * exp_m + cap_pad))))
            )
            s2_pmf, _ = _solve_stage2_plan_pmf(plan, cap)

        res: Dict[str, Any] = {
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
        if return_plan:
            res["_pmf_plan"] = plan
        return res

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
        """
        unmet_specs: List[Tuple[float, float]] = []
        for idx, line in enumerate(gear.lines):
            if idx in fixed_locks or not line.attribute:
                continue
            attr = line.attribute
            if attr in self.target_attrs:
                min_t = self.target_attrs[attr]
                eff_req_t = max(min_t, self.floor_required_tiers.get(attr, 1))
            elif self.secondary_needed > 0 and attr in self.secondary_pool:
                min_t = self.secondary_min_tier
                eff_req_t = min_t
            else:
                continue
            # Joint Markov: include both unmet slots and unlocked satisfied slots (eff_req_t >= 2)
            # that will roll concurrently during reset_attributes under the 2026.09 no-repeat rule.
            if line.tier < min_t or eff_req_t >= 2:
                req_t = min_t if line.tier < min_t else eff_req_t
                cond_init = get_conditional_tier_probs(exclude_tier=line.tier)
                p_init = max(0.01, min(1.0, sum(cond_init[req_t - 1 :])))
                p_retry = self._average_retry_prob_for_tier(req_t)
                unmet_specs.append((p_init, p_retry))

        base_locks = min(2, len(fixed_locks))
        return self._solve_stage2_from_unmet_specs(
            unmet_specs, base_locks, compute_pmf=compute_pmf, max_cost=max_cost
        )

    def _prepare_stage2_mixture(
        self,
        gear: GearState,
        lock_indices: Set[int],
    ) -> Dict[str, Any]:
        """
        Compute exact Stage-2 expectations across grouped canonical Stage-1 outcome states,
        retaining compact Markov transition plans so PMF evaluation at any `cap` needs no re-solve.
        """
        locked_attrs = {gear.lines[i].attribute for i in lock_indices if gear.lines[i].attribute}
        needed_primary = [k for k in self.target_keys if k not in locked_attrs]

        fixed_met_locks = 0
        fixed_perm_met = 0
        locked_sec_count = 0
        certain_unmet_specs: List[Tuple[float, float]] = []
        uncertain_items: List[Tuple[float, float, float, bool]] = []

        for i in lock_indices:
            line = gear.lines[i]
            attr = line.attribute
            if not attr:
                continue
            is_perm = line.lock_type == "module"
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
                    certain_unmet_specs.append((p_init, self._average_retry_prob_for_tier(min_t)))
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
                    certain_unmet_specs.append((p_init, self._average_retry_prob_for_tier(sec_t)))

        for attr in needed_primary:
            min_t = self.target_attrs[attr]
            needs_lk = (attr not in self.floor_safe_attrs) or (min_t >= 12)
            if min_t <= 1:
                if needs_lk:
                    fixed_met_locks += 1
            else:
                surv = _TIER_SURVIVAL_PROB[min_t] if min_t <= 15 else 0.0
                fail_prob = max(0.0, min(1.0, 1.0 - surv))
                p_retry = self._average_retry_prob_for_tier(min_t)
                uncertain_items.append((fail_prob, p_retry, p_retry, needs_lk))

        rem_sec = max(0, self.secondary_needed - locked_sec_count)
        for _ in range(rem_sec):
            sec_t = self.secondary_min_tier
            if sec_t > 1:
                surv_s = _TIER_SURVIVAL_PROB[sec_t] if sec_t <= 15 else 0.0
                fail_prob = max(0.0, min(1.0, 1.0 - surv_s))
                p_retry = self._average_retry_prob_for_tier(sec_t)
                uncertain_items.append((fail_prob, p_retry, p_retry, True))

        if len(uncertain_items) > 3:
            uncertain_items = uncertain_items[:3]

        n_unc = len(uncertain_items)
        grouped: Dict[Tuple[int, Tuple[Tuple[float, float], ...]], float] = {}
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
                    prob_u *= 1.0 - fp
                    if needs_lk:
                        met_locks_u += 1
            if prob_u <= 1e-12:
                continue
            base_locks_u = min(2, met_locks_u)
            canon_key = (base_locks_u, tuple(sorted(unmet_specs_u)))
            grouped[canon_key] = grouped.get(canon_key, 0.0) + prob_u

        exp_s2_rolls = 0.0
        exp_s2_mods = 0.0
        exp_s2_keys = 0.0
        plan_weights: List[Tuple[float, Dict[str, Any]]] = []

        for (base_locks_u, specs_tuple), prob_g in grouped.items():
            res_u = self._solve_stage2_from_unmet_specs(
                list(specs_tuple),
                base_locks_u,
                compute_pmf=False,
                return_plan=True,
            )
            exp_s2_rolls += prob_g * res_u["expected_rolls"]
            exp_s2_mods += prob_g * res_u["expected_modules_rolls"]

            if self.lock_mode == "module" or res_u["expected_rolls"] <= 0.0:
                keys_u = 0.0
            else:
                base_k_cost = sum(
                    float(CUSTOM_LOCK_KEY_COST[pos])
                    for pos in range(fixed_perm_met + 1, base_locks_u + 1)
                )
                if self.lock_mode == "key" or res_u["expected_rolls"] <= 3.0:
                    keys_u = base_k_cost * res_u["expected_rolls"] + res_u["extra_keys_rolls"]
                else:
                    keys_u = res_u["extra_keys_rolls"]
            exp_s2_keys += prob_g * keys_u
            plan_weights.append((prob_g, res_u["_pmf_plan"]))

        return {
            "expected_rolls": exp_s2_rolls,
            "expected_modules": exp_s2_mods,
            "expected_keys": exp_s2_keys,
            "plan_weights": plan_weights,
        }

    @staticmethod
    def _eval_stage2_mixture_pmf(s2_meta: Dict[str, Any], max_cost: int) -> List[float]:
        """Evaluate mixed discrete PMF at `max_cost` from pre-solved Stage-2 mixture plans."""
        cap = max(0, int(max_cost))
        mix_pmf = [0.0] * (cap + 1)
        for prob_g, plan_g in s2_meta["plan_weights"]:
            pmf_g, hi_g = _solve_stage2_plan_pmf(plan_g, cap)
            if hi_g < 0:
                continue
            end_m = cap if hi_g > cap else hi_g
            for m in range(end_m + 1):
                v = pmf_g[m]
                if v > 0.0:
                    mix_pmf[m] += prob_g * v
        return mix_pmf

    def _compute_post_stage1_stage2_mixture(
        self,
        gear: GearState,
        lock_indices: Set[int],
        compute_pmf: bool = False,
        max_cost: Optional[int] = None,
    ) -> Dict[str, Any]:
        """
        Exact sequential-lock Markov mixture for the Stage 2 burden remaining
        immediately after Stage 1 (Change Effects) hits all target attributes.
        """
        meta = self._prepare_stage2_mixture(gear, lock_indices)
        mix_pmf: List[float] = []
        if compute_pmf:
            cap = int(max_cost) if max_cost is not None else 0
            mix_pmf = self._eval_stage2_mixture_pmf(meta, cap)

        return {
            "expected_rolls": meta["expected_rolls"],
            "expected_modules": meta["expected_modules"],
            "expected_keys": meta["expected_keys"],
            "pmf": mix_pmf,
        }
