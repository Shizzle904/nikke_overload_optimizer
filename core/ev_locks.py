"""
EV Break-Even Smart Hybrid Lock Assignment and Single-Gear Cost Evaluation (v2: Full Legal Subset Search).
"""

from collections import OrderedDict
import math
from typing import Any, Dict, List, Optional, Set, Tuple

from .constants import (
    ATTRIBUTE_SHORT_CN,
    CUSTOM_LOCK_KEY_COST,
    CUSTOM_MODULE_PERM_LOCK_COST,
    PMF_BINS,
    PMF_CAP,
    REROLL_MODULE_COST,
    TIER_WEIGHTS,
    compute_effective_exchange_rate,
    geometric_quantile_rolls,
    pmf_cdf_at,
    pmf_quantile,
    summarize_pmf_distribution,
)
from .mechanics import GearState
from .prob_math import convolve_sparse_pmfs
from .stage1_dag import compute_prob_hitting_any_target


_GEAR_ACTION_LRU: "OrderedDict[Any, Dict[str, Any]]" = OrderedDict()
_GEAR_ACTION_LRU_MAX = 128
# Target lines at/above this tier trigger the "high-tier discard" notice (and optional protection)
HIGH_TIER_PROTECT = 13


def _lock_entry(
    lock_type: str, existing_perm: bool, pos: int, perm_fee: int,
    key_roll: int, n_hold: float, lambda_eff: float, gamma_flex: float, reason: str,
) -> Dict[str, Any]:
    return {
        "lock_type": lock_type, "existing_perm": existing_perm, "lock_pos": pos,
        "perm_module_fee": perm_fee, "key_per_roll": key_roll, "n_hold": round(n_hold, 2),
        "lambda_eff": lambda_eff, "gamma_flex": gamma_flex, "reason": reason,
    }


class EVLocksMixin:
    """EV Break-Even hybrid lock resolution, cost budget assembly, and full-subset action selection."""

    def resolve_slot_lock_types(
        self,
        gear: GearState,
        ordered_lock_indices: List[int],
        action_type: str,
        stage1_rolls: float = 0.0,
        stage2_rolls: float = 0.0,
    ) -> Dict[int, Dict[str, Any]]:
        """3-tier EV Break-Even Smart Hybrid Lock assignment for up to 2 lock slots."""
        lambda_eff = compute_effective_exchange_rate(
            self.inventory_modules, self.inventory_keys, expected_rolls=stage1_rolls + stage2_rolls,
        )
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
            min_t = self.target_attrs[attr] if is_pri else (self.secondary_min_tier if attr in self.secondary_pool else 11)
            slot_met = bool(attr and (is_pri or attr in self.secondary_pool) and line.tier >= min_t)
            is_blue_black = line.tier >= 12

            if line.lock_type == "module":
                resolved[slot_idx] = _lock_entry("module", True, pos, 0, 0, 0.0, lambda_eff, 1.0, "已有永久锁 (0新增成本)")
            elif self.lock_mode == "key":
                resolved[slot_idx] = _lock_entry("key", False, pos, 0, k_per_roll, stage1_rolls + stage2_rolls, lambda_eff, 1.0, f"纯钥匙模式: {k_per_roll} 钥匙/抽")
            elif self.lock_mode == "module":
                if action_type == "reset_attributes" and not slot_met:
                    resolved[slot_idx] = _lock_entry("key", False, pos, 0, k_per_roll, stage2_rolls, lambda_eff, 99.0, "未达标数值禁永锁 -> 钥匙暂保")
                else:
                    resolved[slot_idx] = _lock_entry("module", False, pos, f_mod, 0, stage1_rolls + stage2_rolls, lambda_eff, 1.0, f"纯模块模式: 首付 {f_mod} 石")
            elif action_type == "reset_attributes" and not slot_met:
                resolved[slot_idx] = _lock_entry("key", False, pos, 0, k_per_roll, stage2_rolls, lambda_eff, 99.0, f"洗数值未达T{min_t}护栏 -> 钥匙暂保")
            else:
                if action_type == "reset_attributes":
                    n_hold = stage2_rolls
                elif slot_met or is_blue_black:
                    n_hold = stage1_rolls + stage2_rolls
                else:
                    n_hold = stage1_rolls

                if not is_pri:
                    gamma_flex = 2.00
                elif slot_idx == 2 or is_blue_black:
                    gamma_flex = 1.00
                elif slot_idx == 1:
                    gamma_flex = 1.35
                else:
                    gamma_flex = float("inf") if self.strategy_mode == "ceiling" else 1.60

                key_total_ev = n_hold * k_per_roll
                mod_equiv_thresh = f_mod * lambda_eff * gamma_flex
                if key_total_ev > mod_equiv_thresh:
                    chosen_type, perm_fee, key_roll = "module", f_mod, 0
                    reason = f"预期锁持{n_hold:.1f}抽, 钥匙EV≈{key_total_ev:.0f} > {mod_equiv_thresh:.0f}门槛 -> 省钥匙"
                else:
                    chosen_type, perm_fee, key_roll = "key", 0, k_per_roll
                    reason = f"预期锁持{n_hold:.1f}抽 (≤盈亏线), 仅{k_per_roll}钥/抽免首付{f_mod}石"
                g_out = gamma_flex if gamma_flex != float("inf") else 999.0
                resolved[slot_idx] = _lock_entry(chosen_type, False, pos, perm_fee, key_roll, n_hold, lambda_eff, g_out, reason)
        return resolved

    @staticmethod
    def _empty_cost_budget(status: str = "satisfied") -> Dict[str, Any]:
        """Return a zeroed-out cost budget structure for satisfied gear."""
        return {
            "status": status,
            "short_term": {"kind": "satisfied", "label": "已达标", "expected_modules": 0.0, "p50_modules": 0, "p90_modules": 0, "p95_modules": 0, "expected_keys": 0, "distribution": None},
            "graduation": {"label": "已毕业", "expected_modules": 0.0, "p50_modules": 0, "p90_modules": 0, "p95_modules": 0, "expected_keys": 0, "same_as_short_term": True, "distribution": None},
            "next_step": {"expected_modules": 0.0, "p90_modules": 0},
            "meta": {"stage1_modules": 0.0, "stage2_modules": 0.0, "cost_per_roll": 1, "key_cost_per_roll": 0, "perm_fee": 0},
        }

    def _satisfied_cost_result(self) -> Dict[str, Any]:
        """Return zero-cost evaluation payload when all piece targets are met."""
        return {
            "stage1_modules": 0.0, "stage1_keys": 0, "stage2_modules": 0.0, "stage2_keys": 0,
            "expected_modules": 0.0, "expected_keys": 0,
            "formula_modules": "0.0 + 0.0 = 0.0", "formula_keys": "0 + 0 = 0",
            "next_milestone_modules": 0.0, "key_cost_per_roll": 0, "perm_module_lock_cost": 0,
            "lock_details": {}, "cost_budget": self._empty_cost_budget("satisfied"),
            "exact_cdf_prob": 1.0, "_grad_pmf": [1.0], "_grad_shift": 0,
        }

    def _assemble_cost_result(
        self, x_mod: float, x_key: int, y_mod: float, y_key: int, next_milestone: float,
        key_per_roll_0: int, perm_fee: int, lock_map: Dict[int, Dict[str, Any]],
        cost_budget: Dict[str, Any], grad_pmf: List[float], shift: int,
    ) -> Dict[str, Any]:
        z_mod, z_key = round(x_mod + y_mod, 1), x_key + y_key
        exact_cdf = pmf_cdf_at(grad_pmf, self.inventory_modules, shift) if self.inventory_modules is not None else 1.0
        return {
            "stage1_modules": x_mod, "stage1_keys": x_key, "stage2_modules": y_mod, "stage2_keys": y_key,
            "expected_modules": z_mod, "expected_keys": z_key,
            "formula_modules": f"{x_mod:.1f} + {y_mod:.1f} = {z_mod:.1f}",
            "formula_keys": f"{x_key} + {y_key} = {z_key}",
            "next_milestone_modules": next_milestone, "key_cost_per_roll": key_per_roll_0,
            "perm_module_lock_cost": perm_fee, "lock_details": lock_map,
            "cost_budget": cost_budget, "exact_cdf_prob": exact_cdf,
            "_grad_pmf": grad_pmf, "_grad_shift": shift,
        }

    def evaluate_lock_candidate_cost(
        self,
        gear: GearState,
        lock_indices: Set[int],
        action_type: str,
        resolved_locks: Optional[Dict[int, Dict[str, Any]]] = None,
        skip_pmf: bool = False,
    ) -> Dict[str, Any]:
        """Compute two-stage analytical expectation, exact PMF quantiles, and EV lock billing."""
        if self.is_target_satisfied(gear):
            return self._satisfied_cost_result()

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

        if action_type == "reset_attributes":
            s2_data = self._compute_stage2_markov(gear, lock_indices, compute_pmf=(not skip_pmf))
            s2_rolls = s2_data["expected_rolls"]
            if s2_rolls <= 0:
                return self._satisfied_cost_result()

            lock_map = resolved_locks or self.resolve_slot_lock_types(gear, ordered_locks, "reset_attributes", stage1_rolls=0.0, stage2_rolls=s2_rolls)
            perm_fee = sum(info["perm_module_fee"] for info in lock_map.values())
            key_per_roll_0 = sum(info["key_per_roll"] for info in lock_map.values())

            x_mod, x_key = 0.0, 0
            y_mod = round(perm_fee + s2_data["expected_modules_rolls"], 1)
            y_key = int(round(s2_rolls * key_per_roll_0 + s2_data["extra_keys_rolls"]))
            z_mod, z_key = round(x_mod + y_mod, 1), x_key + y_key
            shift = int(perm_fee)
            if skip_pmf:
                proxy_p90 = int(round(z_mod * 2.0))
                fast_budget = {
                    "status": "stage2",
                    "short_term": {"expected_modules": y_mod, "p50_modules": int(round(y_mod)), "p90_modules": proxy_p90, "p95_modules": proxy_p90, "expected_keys": y_key, "distribution": None},
                    "graduation": {"expected_modules": z_mod, "p50_modules": int(round(z_mod)), "p90_modules": proxy_p90, "p95_modules": proxy_p90, "expected_keys": z_key, "same_as_short_term": True, "distribution": None},
                    "next_step": {"expected_modules": y_mod, "p90_modules": proxy_p90},
                    "meta": {"stage1_modules": x_mod, "stage2_modules": y_mod, "cost_per_roll": module_cost_per_roll, "key_cost_per_roll": key_per_roll_0, "perm_fee": perm_fee},
                }
                return self._assemble_cost_result(x_mod, x_key, y_mod, y_key, y_mod, key_per_roll_0, perm_fee, lock_map, fast_budget, [1.0], shift)
            grad_pmf = s2_data["pmf"]
            grad_p50 = pmf_quantile(grad_pmf, 0.50, shift=shift, step_hint=module_cost_per_roll)
            grad_p90 = max(grad_p50, pmf_quantile(grad_pmf, 0.90, shift=shift, step_hint=module_cost_per_roll))
            grad_p95 = max(grad_p90, pmf_quantile(grad_pmf, 0.95, shift=shift, step_hint=module_cost_per_roll))

            if s2_data["n_unmet"] <= 1:
                st_exp_mods, st_p50, st_p90, st_p95, st_exp_keys, same_as_short = y_mod, grad_p50, grad_p90, grad_p95, y_key, True
            else:
                st_exp_mods = round(perm_fee + s2_data["next_hit_modules"], 1)
                st_p50 = min(grad_p50, shift + int(s2_data["next_hit_p50_modules"]))
                st_p90 = min(grad_p90, max(st_p50, shift + int(s2_data["next_hit_p90_modules"])))
                st_p95 = min(grad_p95, max(st_p90, shift + int(s2_data["next_hit_p95_modules"])))
                st_exp_keys = int(round(s2_data["next_hit_rolls"] * key_per_roll_0))
                same_as_short = False

            grad_dist = summarize_pmf_distribution(grad_pmf, shift=shift, expected_modules=z_mod, num_bins=PMF_BINS, inventory_modules=self.inventory_modules)
            cost_budget = {
                "status": "stage2",
                "short_term": {"kind": "next_tier_hit", "label": "下1条达标", "expected_modules": st_exp_mods, "p50_modules": st_p50, "p90_modules": st_p90, "p95_modules": st_p95, "expected_keys": st_exp_keys, "distribution": grad_dist if same_as_short else None},
                "graduation": {"label": "本件毕业", "expected_modules": z_mod, "p50_modules": grad_p50, "p90_modules": grad_p90, "p95_modules": grad_p95, "expected_keys": z_key, "same_as_short_term": same_as_short, "distribution": grad_dist},
                "next_step": {"expected_modules": st_exp_mods, "p90_modules": st_p90},
                "meta": {"stage1_modules": x_mod, "stage2_modules": y_mod, "cost_per_roll": module_cost_per_roll, "key_cost_per_roll": key_per_roll_0, "perm_fee": perm_fee},
            }
            return self._assemble_cost_result(x_mod, x_key, y_mod, y_key, y_mod, key_per_roll_0, perm_fee, lock_map, cost_budget, grad_pmf, shift)

        locked_attrs = {gear.lines[i].attribute for i in lock_indices if gear.lines[i].attribute}
        needed_primary = set(self.target_keys) - locked_attrs
        unlocked_slots = [i for i in range(3) if i not in lock_indices] or []

        s1_graph = self._solve_stage1_dp_graph(gear, lock_indices)
        stage1_rolls = s1_graph["expected_rolls"]
        s2_meta = self._prepare_stage2_mixture(gear, lock_indices)
        total_s2_rolls, stage2_reset_modules, stage2_reset_keys = (
            s2_meta["expected_rolls"],
            s2_meta["expected_modules"],
            s2_meta["expected_keys"],
        )

        lock_map = resolved_locks or self.resolve_slot_lock_types(gear, ordered_locks, "change_effects", stage1_rolls=stage1_rolls, stage2_rolls=total_s2_rolls)
        perm_fee = sum(info["perm_module_fee"] for info in lock_map.values())
        key_per_roll_0 = sum(info["key_per_roll"] for info in lock_map.values())

        x_mod_raw = perm_fee + s1_graph["roll_modules_total"]
        x_key_raw = (stage1_rolls * key_per_roll_0) + s1_graph["roll_keys_extra"]
        if skip_pmf:
            x_mod, x_key = round(x_mod_raw, 1), int(round(x_key_raw))
            y_mod, y_key = round(stage2_reset_modules, 1), int(round(stage2_reset_keys))
            z_mod, z_key = round(x_mod + y_mod, 1), x_key + y_key
            shift = int(perm_fee)
            proxy_p90 = int(round(z_mod * 2.0))
            fast_budget = {
                "status": "stage1",
                "short_term": {"expected_modules": x_mod, "p50_modules": int(round(x_mod)), "p90_modules": int(round(x_mod * 2.0)), "p95_modules": int(round(x_mod * 2.0)), "expected_keys": x_key, "distribution": None},
                "graduation": {"expected_modules": z_mod, "p50_modules": int(round(z_mod)), "p90_modules": proxy_p90, "p95_modules": proxy_p90, "expected_keys": z_key, "same_as_short_term": (y_mod <= 0.0 and z_mod == x_mod), "distribution": None},
                "next_step": {"expected_modules": x_mod, "p90_modules": proxy_p90},
                "meta": {"stage1_modules": x_mod, "stage2_modules": y_mod, "cost_per_roll": module_cost_per_roll, "key_cost_per_roll": key_per_roll_0, "perm_fee": perm_fee},
            }
            return self._assemble_cost_result(x_mod, x_key, y_mod, y_key, x_mod, key_per_roll_0, perm_fee, lock_map, fast_budget, [1.0], shift)
        exp_total_roll_mods = s1_graph["roll_modules_total"] + stage2_reset_modules
        cap = min(int(PMF_CAP.get("max", 3000)), max(int(PMF_CAP.get("min", 240)), int(math.ceil(float(PMF_CAP.get("mult", 3.6)) * exp_total_roll_mods + int(PMF_CAP.get("pad", 80))))))
        s2_pmf = self._eval_stage2_mixture_pmf(s2_meta, cap)
        s1_pmf, grad_pmf = self._eval_stage1_dual_pmf(s1_graph, s2_pmf, cap)

        roi_slots = ([s for s in unlocked_slots if s > 0] or unlocked_slots) if (num_locks == 0 and self.strategy_mode == "ceiling") else unlocked_slots
        needed_for_roi = set(needed_primary)
        if not needed_for_roi and self.secondary_needed > 0:
            needed_for_roi.update(set(self.secondary_pool) - locked_attrs)
        p_next_roi = max(0.01, compute_prob_hitting_any_target(needed_for_roi, roi_slots, locked_attrs))
        next_milestone_mods = round(perm_fee + (1.0 / p_next_roi) * module_cost_per_roll, 1)

        x_mod, x_key = round(x_mod_raw, 1), int(round(x_key_raw))
        y_mod, y_key = round(stage2_reset_modules, 1), int(round(stage2_reset_keys))
        z_mod, z_key = round(x_mod + y_mod, 1), x_key + y_key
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

        st_dist = summarize_pmf_distribution(s1_pmf, shift=shift, expected_modules=x_mod, num_bins=PMF_BINS, inventory_modules=self.inventory_modules)
        grad_dist = summarize_pmf_distribution(grad_pmf, shift=shift, expected_modules=z_mod, num_bins=PMF_BINS, inventory_modules=self.inventory_modules)
        cost_budget = {
            "status": "stage1",
            "short_term": {"kind": "stage1_complete", "label": "词条成型", "expected_modules": x_mod, "p50_modules": s1_p50, "p90_modules": s1_p90, "p95_modules": s1_p95, "expected_keys": x_key, "distribution": st_dist},
            "graduation": {"label": "本件毕业", "expected_modules": z_mod, "p50_modules": grad_p50, "p90_modules": grad_p90, "p95_modules": grad_p95, "expected_keys": z_key, "same_as_short_term": (y_mod <= 0.0 and z_mod == x_mod), "distribution": grad_dist},
            "next_step": {"expected_modules": next_step_exp_mods, "p90_modules": next_step_p90},
            "meta": {"stage1_modules": x_mod, "stage2_modules": y_mod, "cost_per_roll": module_cost_per_roll, "key_cost_per_roll": key_per_roll_0, "perm_fee": perm_fee},
        }
        return self._assemble_cost_result(x_mod, x_key, y_mod, y_key, next_milestone_mods, key_per_roll_0, perm_fee, lock_map, cost_budget, grad_pmf, shift)

    def _solver_cache_key(self, gear: GearState) -> Tuple[Any, ...]:
        gear_sig = tuple((l.attribute, int(l.tier), str(l.lock_type)) for l in gear.lines)
        return (
            gear_sig,
            tuple(self.target_attrs.items()),
            self.lock_mode,
            self.strategy_mode,
            tuple(self.secondary_pool),
            self.secondary_needed,
            self.secondary_min_tier,
            tuple(sorted(self.attr_urgencies.items())),
            tuple(sorted(self.floor_safe_attrs)),
            tuple(sorted(self.floor_required_tiers.items())),
            self.inventory_modules,
            self.inventory_keys,
            bool(self.protect_high_tier),
        )

    def get_best_action_for_gear(self, gear: GearState, skip_pmf: bool = False) -> Dict[str, Any]:
        """Evaluate legal actions and full lock subsets for a single gear piece (LRU cached)."""
        cache_key = self._solver_cache_key(gear)
        cached = _GEAR_ACTION_LRU.get(cache_key)
        if cached is not None:
            _GEAR_ACTION_LRU.move_to_end(cache_key)
            return dict(cached)

        if self.is_target_satisfied(gear):
            result: Dict[str, Any] = {
                "is_satisfied": True, "stage1_modules": 0.0, "stage1_keys": 0,
                "stage2_modules": 0.0, "stage2_keys": 0, "expected_modules": 0.0, "expected_keys": 0,
                "formula_modules": "0.0 + 0.0 = 0.0", "formula_keys": "0 + 0 = 0",
                "next_milestone_modules": 0.0, "recommended_action": "none",
                "lock_indices": [], "lock_types": {}, "lock_details": {},
                "cost_per_roll": 0, "key_cost_per_roll": 0, "perm_module_lock_cost": 0,
                "cost_budget": self._empty_cost_budget("satisfied"), "exact_cdf_prob": 1.0,
                "allow_unlock_perm": [],
                "rationale": "该部位已达成目标要求，无需继续洗练。",
            }
        else:
            act = "reset_attributes" if self.are_attributes_present(gear) else "change_effects"
            high_tier_discard: Optional[Dict[str, Any]] = None
            locks_set = set(self._rank_keeper_lines(gear, act))
            allow_unlock_perm: List[int] = []
            mandatory_unlock_perm: Set[int] = set()

            def _is_assigned_target(line: Any) -> bool:
                attr = line.attribute
                return bool(
                    attr
                    and (
                        attr in self.target_attrs
                        or (self.secondary_needed > 0 and attr in self.secondary_pool)
                    )
                )

            if act == "change_effects":
                all_perm_indices = [idx for idx, l in enumerate(gear.lines) if l.lock_type == "module"]
                max_nontarget_locks = max(0, 3 - (len(self.target_keys) + self.secondary_needed))

                # Full legal lock-subset enumeration over all target/secondary/perm-locked slots (at most 7 subsets)
                candidate_slots = [
                    idx for idx, l in enumerate(gear.lines)
                    if l.attribute and (_is_assigned_target(l) or l.lock_type == "module")
                ]
                # In ceiling mode, protect against locking non-perm Slot-1 white (< T12)
                if self.strategy_mode == "ceiling":
                    candidate_slots = [
                        idx for idx in candidate_slots
                        if not (idx == 0 and gear.lines[idx].lock_type != "module" and gear.lines[idx].tier < 12)
                    ]

                legal_subsets: List[Set[int]] = []
                n_c = len(candidate_slots)
                for m in range(1 << n_c):
                    sub = {candidate_slots[b] for b in range(n_c) if (m >> b) & 1}
                    if len(sub) > 2:
                        continue
                    nt_cnt = sum(1 for idx in sub if not _is_assigned_target(gear.lines[idx]))
                    if nt_cnt > max_nontarget_locks:
                        continue
                    legal_subsets.append(sub)
                if not legal_subsets:
                    legal_subsets = [set()]

                # Evaluate all legal subsets with unified effective cost (modules + keys/lambda_eff + perm-unlock hysteresis)
                lambda_eff = compute_effective_exchange_rate(self.inventory_modules, self.inventory_keys, expected_rolls=20.0)
                high_idx = sorted(
                    idx for idx in candidate_slots
                    if _is_assigned_target(gear.lines[idx]) and gear.lines[idx].tier >= HIGH_TIER_PROTECT
                )
                best_choice = None
                best_keep_choice = None
                max_kept_high = max((len(set(high_idx) & sub) for sub in legal_subsets), default=0)
                for sub in legal_subsets:
                    cand_cost = self.evaluate_lock_candidate_cost(gear, sub, "change_effects", skip_pmf=skip_pmf)
                    dropped_perm_cnt = sum(1 for idx in all_perm_indices if idx not in sub)
                    # Small hysteresis (1.5 mods per dropped perm-lock) to avoid churning existing module locks for negligible gains
                    eff_score = cand_cost["expected_modules"] + (cand_cost["expected_keys"] / max(1.0, lambda_eff)) + 1.5 * dropped_perm_cnt
                    rank_key = (
                        round(eff_score, 4),
                        cand_cost["expected_modules"],
                        cand_cost["cost_budget"]["graduation"]["p90_modules"],
                        dropped_perm_cnt,
                        len(sub),
                        tuple(sorted(sub)),
                    )
                    if best_choice is None or rank_key < best_choice[0]:
                        best_choice = (rank_key, sub, cand_cost)
                    if high_idx and len(set(high_idx) & sub) == max_kept_high:
                        if best_keep_choice is None or rank_key < best_keep_choice[0]:
                            best_keep_choice = (rank_key, sub, cand_cost)

                free_choice = best_choice
                dropped_high = [idx for idx in high_idx if idx not in free_choice[1]]
                protected = bool(self.protect_high_tier and dropped_high and best_keep_choice is not None)
                if protected:
                    best_choice = best_keep_choice
                if dropped_high and best_keep_choice is not None and best_keep_choice[1] != free_choice[1]:
                    keep_cost = best_keep_choice[2]
                    free_cost = free_choice[2]
                    high_tier_discard = {
                        "active": True,
                        "protected": protected,
                        "slots": [
                            {
                                "slot": idx, "attr": gear.lines[idx].attribute,
                                "attr_short": ATTRIBUTE_SHORT_CN.get(gear.lines[idx].attribute, gear.lines[idx].attribute),
                                "tier": int(gear.lines[idx].tier),
                            }
                            for idx in dropped_high
                        ],
                        "free_locks": sorted(free_choice[1]),
                        "keep_locks": sorted(best_keep_choice[1]),
                        "free_expected_modules": free_cost["expected_modules"],
                        "keep_expected_modules": keep_cost["expected_modules"],
                        "saving_modules": round(keep_cost["expected_modules"] - free_cost["expected_modules"], 1),
                    }

                _, locks_set, cost_data = best_choice
                allow_unlock_perm = sorted(idx for idx in all_perm_indices if idx not in locks_set)
            else:
                cost_data = self.evaluate_lock_candidate_cost(gear, locks_set, act, skip_pmf=skip_pmf)
                if len(locks_set) >= 1:
                    orig_locks_r = set(locks_set)
                    droppable = {
                        idx for idx in orig_locks_r
                        if gear.lines[idx].lock_type != "module" and gear.lines[idx].tier < 11
                    }
                    if droppable:
                        orig_list_r = sorted(orig_locks_r)
                        cand_by_key_r: Dict[Tuple[int, ...], Set[int]] = {}
                        for mask in range((1 << len(orig_list_r)) - 1):
                            sub = {orig_list_r[bit] for bit in range(len(orig_list_r)) if (mask >> bit) & 1}
                            if all(d in droppable for d in orig_locks_r if d not in sub):
                                cand_by_key_r[tuple(sorted(sub))] = sub

                        best_choice_r = None
                        base_p90_r = cost_data["cost_budget"]["graduation"]["p90_modules"]
                        for key_tuple in sorted(cand_by_key_r.keys(), key=lambda t: (len(t), t)):
                            cand_set = cand_by_key_r[key_tuple]
                            cand_cost = self.evaluate_lock_candidate_cost(gear, cand_set, "reset_attributes", skip_pmf=skip_pmf)
                            cand_p90_r = cand_cost["cost_budget"]["graduation"]["p90_modules"]
                            if (
                                cand_cost["expected_modules"] + 1.5 < cost_data["expected_modules"]
                                and cand_p90_r <= base_p90_r
                            ):
                                rank_key = (
                                    cand_cost["expected_modules"],
                                    cand_p90_r,
                                    len(cand_set),
                                    key_tuple,
                                )
                                if best_choice_r is None or rank_key < best_choice_r[0]:
                                    best_choice_r = (rank_key, cand_set, cand_cost)

                        if best_choice_r is not None:
                            _, locks_set, cost_data = best_choice_r

            lock_details = cost_data.get("lock_details", {})
            result = {
                "is_satisfied": False,
                "stage1_modules": cost_data["stage1_modules"], "stage1_keys": cost_data["stage1_keys"],
                "stage2_modules": cost_data["stage2_modules"], "stage2_keys": cost_data["stage2_keys"],
                "expected_modules": cost_data["expected_modules"], "expected_keys": cost_data["expected_keys"],
                "formula_modules": cost_data["formula_modules"], "formula_keys": cost_data["formula_keys"],
                "next_milestone_modules": cost_data["next_milestone_modules"],
                "recommended_action": act, "lock_indices": sorted(list(locks_set)),
                "lock_types": {int(idx): info["lock_type"] for idx, info in lock_details.items()},
                "lock_details": lock_details,
                "allow_unlock_perm": allow_unlock_perm,
                "cost_per_roll": REROLL_MODULE_COST.get(min(len(locks_set), 2), 1),
                "key_cost_per_roll": cost_data["key_cost_per_roll"],
                "perm_module_lock_cost": cost_data["perm_module_lock_cost"],
                "cost_budget": cost_data["cost_budget"],
                "exact_cdf_prob": cost_data["exact_cdf_prob"],
                "_grad_pmf": cost_data.get("_grad_pmf"),
                "_grad_shift": cost_data.get("_grad_shift", 0),
                "high_tier_discard": high_tier_discard,
            }
            if act == "reset_attributes" and not skip_pmf:
                result["s2_policy_hints"] = self.build_s2_policy_hints(gear, set(locks_set))

        if not skip_pmf:
            _GEAR_ACTION_LRU[cache_key] = result
            if len(_GEAR_ACTION_LRU) > _GEAR_ACTION_LRU_MAX:
                _GEAR_ACTION_LRU.popitem(last=False)
        return dict(result)
