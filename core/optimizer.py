"""
Global 4-Piece Overload Gear Optimizer.
v3 Upgrade:
- Smart EV Hybrid Lock default (compatible with explicit "key" and "module" modes)
- Target-Aware Potential Score evaluation across all 4 gear pieces
- Dynamic aggregate-sum remaining % & tier calculation (compute_effective_piece_targets)
- Global 4-piece remaining cost aggregation & compact 3-row dynamic If-Then branches
"""

from typing import Dict, List, Any, Optional, Tuple, Set
from .constants import (
    PIECES,
    PIECE_NAMES_CN,
    ATTRIBUTE_NAMES_CN,
    ATTRIBUTE_SHORT_CN,
    ATTRIBUTE_WEIGHTS,
    TIER_VALUES,
    REROLL_MODULE_COST,
    CUSTOM_LOCK_KEY_COST,
    CUSTOM_MODULE_PERM_LOCK_COST,
    ATTRIBUTE_PRIORITIES,
    SLOT_POSITION_VALUES,
    REAR_DUAL_SYNERGY_BONUS,
    min_tier_for_value,
    compute_slot_potential_score,
    get_potential_grade,
)
from .mechanics import GearState, LineState
from .mdp_solver import SingleGearDPSolver


class OverloadOptimizer:
    def __init__(
        self,
        gear_set: Dict[str, GearState],
        target_counts: Dict[str, int],
        min_tiers: Optional[Dict[str, int]] = None,
        lock_mode: str = "smart",  # "smart" (EV混锁), "key" (纯钥匙), "module" (纯模块)
        strategy_mode: str = "speed",  # "speed" (速成达标) or "ceiling" (极限上限)
        secondary_attrs: Optional[List[str]] = None,
        secondary_min_tier: int = 11,
        inventory_modules: Optional[int] = None,
        inventory_keys: Optional[int] = None,
    ):
        self.gear_set = {p: gear_set.get(p, GearState()) for p in PIECES}

        # Primary targets error-tolerance: sum cannot exceed physical 12 slots
        raw_target_counts = {k: v for k, v in target_counts.items() if v > 0}
        total_requested = sum(raw_target_counts.values())
        if total_requested > 12:
            clamped_counts: Dict[str, int] = {}
            allocated = 0
            for k, v in raw_target_counts.items():
                avail = max(0, min(v, 12 - allocated))
                if avail > 0:
                    clamped_counts[k] = avail
                    allocated += avail
                if allocated >= 12:
                    break
            self.target_counts = clamped_counts
        else:
            self.target_counts = raw_target_counts

        self.min_tiers = dict(min_tiers or {})
        for k in self.target_counts:
            if k not in self.min_tiers:
                self.min_tiers[k] = 11  # Default to T11

        self.lock_mode = lock_mode if lock_mode in ("smart", "key", "module") else "smart"
        self.strategy_mode = strategy_mode
        self.inventory_modules = inventory_modules
        self.inventory_keys = inventory_keys

        # Secondary attributes configuration: active when total primary targets < 12
        total_primary = sum(self.target_counts.values())
        cleaned_sec = [
            a
            for a in (secondary_attrs or [])
            if a in ATTRIBUTE_NAMES_CN and a not in self.target_counts
        ]
        self.secondary_attrs: List[str] = cleaned_sec
        self.secondary_min_tier: int = max(1, min(15, int(secondary_min_tier)))
        self.is_secondary_enabled: bool = (
            total_primary < 12 and len(self.secondary_attrs) > 0
        )
        self.secondary_capacity: int = (
            max(0, 12 - total_primary) if self.is_secondary_enabled else 0
        )

    def get_global_stats(self) -> Dict[str, Any]:
        """
        Calculates current satisfied line counts, total percentage sums,
        and aggregate target sum requirements across all 4 pieces.
        """
        counts: Dict[str, int] = {k: 0 for k in self.target_counts}
        sums: Dict[str, float] = {k: 0.0 for k in self.target_counts}

        for piece_name, gear in self.gear_set.items():
            for line in gear.lines:
                if line.attribute and line.attribute in self.target_counts:
                    min_t = self.min_tiers.get(line.attribute, 11)
                    if line.tier >= min_t:
                        counts[line.attribute] += 1
                    sums[line.attribute] += line.value

        target_sums: Dict[str, float] = {}
        sum_deficits: Dict[str, float] = {}
        count_deficits: Dict[str, int] = {}
        satisfied_by_sum: Dict[str, bool] = {}

        for attr, req_cnt in self.target_counts.items():
            min_t = self.min_tiers.get(attr, 11)
            t_val = TIER_VALUES.get(attr, [0.0] * 15)[min_t - 1]
            t_sum = round(req_cnt * t_val, 2)
            target_sums[attr] = t_sum

            curr_sum = round(sums.get(attr, 0.0), 2)
            is_sat = curr_sum >= t_sum - 1e-4
            satisfied_by_sum[attr] = is_sat

            s_def = max(0.0, round(t_sum - curr_sum, 2)) if not is_sat else 0.0
            sum_deficits[attr] = s_def

            curr_cnt = counts.get(attr, 0)
            count_deficits[attr] = 0 if is_sat else max(0, req_cnt - curr_cnt)

        is_primary_satisfied = (
            all(satisfied_by_sum.values()) if satisfied_by_sum else True
        )

        # Secondary attribute statistics (counting met vs present at any tier)
        sec_counts: Dict[str, int] = {k: 0 for k in self.secondary_attrs}
        present_sec_counts: Dict[str, int] = {k: 0 for k in self.secondary_attrs}
        total_sec_count = 0
        present_sec_count = 0
        sec_items: List[Dict[str, Any]] = []
        if self.is_secondary_enabled:
            for piece_name, gear in self.gear_set.items():
                for s_idx, line in enumerate(gear.lines):
                    if line.attribute and line.attribute in self.secondary_attrs and line.attribute not in self.target_counts:
                        present_sec_counts[line.attribute] = present_sec_counts.get(line.attribute, 0) + 1
                        present_sec_count += 1
                        is_met = line.tier >= self.secondary_min_tier
                        if is_met:
                            sec_counts[line.attribute] = sec_counts.get(line.attribute, 0) + 1
                            total_sec_count += 1
                        sec_items.append(
                            {
                                "piece": piece_name,
                                "piece_name": PIECE_NAMES_CN.get(piece_name, piece_name),
                                "slot": s_idx + 1,
                                "attr": line.attribute,
                                "attr_short": ATTRIBUTE_SHORT_CN.get(line.attribute, line.attribute),
                                "tier": line.tier,
                                "met": is_met,
                            }
                        )

        sec_slots_remaining = (
            max(0, self.secondary_capacity - present_sec_count)
            if self.is_secondary_enabled
            else 0
        )
        sec_upgrade_needed = (
            max(0, min(self.secondary_capacity, present_sec_count) - total_sec_count)
            if self.is_secondary_enabled
            else 0
        )
        sec_satisfied = (
            total_sec_count >= self.secondary_capacity
            if self.is_secondary_enabled
            else True
        )
        is_all_satisfied = (
            is_primary_satisfied and sec_satisfied
            if self.target_counts
            else False
        )

        return {
            "current_counts": counts,
            "target_counts": self.target_counts,
            "target_tiers": self.min_tiers,
            "target_sums": target_sums,
            "total_sums": {k: round(v, 2) for k, v in sums.items()},
            "sum_deficits": sum_deficits,
            "deficits": count_deficits,
            "satisfied_by_sum": satisfied_by_sum,
            "is_primary_satisfied": is_primary_satisfied,
            "secondary_attrs": self.secondary_attrs,
            "secondary_min_tier": self.secondary_min_tier,
            "is_secondary_enabled": self.is_secondary_enabled,
            "secondary_capacity": self.secondary_capacity,
            "secondary_counts": sec_counts,
            "total_secondary_count": total_sec_count,
            "present_secondary_counts": present_sec_counts,
            "present_secondary_count": present_sec_count,
            "secondary_items": sec_items,
            "secondary_slots_remaining": sec_slots_remaining,
            "secondary_upgrade_needed": sec_upgrade_needed,
            "secondary_satisfied": sec_satisfied,
            "is_all_satisfied": is_all_satisfied,
        }

    def _get_attr_urgencies(self, global_stats: Dict[str, Any]) -> Dict[str, float]:
        urgencies: Dict[str, float] = {}
        satisfied_by_sum = global_stats.get("satisfied_by_sum", {})
        for attr in self.target_counts:
            if satisfied_by_sum.get(attr, False):
                urgencies[attr] = 0.85
            elif ATTRIBUTE_WEIGHTS.get(attr, 12) == 10:
                urgencies[attr] = 1.15
            else:
                urgencies[attr] = 1.05
        return urgencies

    def compute_piece_potentials(
        self, global_stats: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Computes Target-Aware Potential Score (S_piece & grade SSS/S/A/B/C) for all 4 gear pieces
        along with per-slot score breakdowns for UI comparison and tooltips.
        """
        stats = global_stats or self.get_global_stats()
        urgencies = self._get_attr_urgencies(stats)
        primary_list = list(self.target_counts.keys())
        sec_list = self.secondary_attrs if self.is_secondary_enabled else []

        potentials: Dict[str, Any] = {}
        for p in PIECES:
            gear = self.gear_set[p]
            total_s = 0.0
            slot_details: List[Dict[str, Any]] = []
            has_inversion = False
            pri_on_s2 = False
            pri_on_s3 = False

            for idx, line in enumerate(gear.lines):
                attr = line.attribute
                if attr in self.min_tiers:
                    min_t = self.min_tiers[attr]
                elif attr in sec_list:
                    min_t = self.secondary_min_tier
                else:
                    min_t = 11
                urg = urgencies.get(attr, 1.0) if attr else 1.0

                pot = compute_slot_potential_score(
                    slot_idx=idx,
                    attr_key=attr,
                    tier=line.tier,
                    primary_targets=primary_list,
                    secondary_pool=sec_list,
                    min_tier=min_t,
                    urgency=urg,
                )
                total_s += pot["score"]
                if pot["inversion_penalty"]:
                    has_inversion = True
                if idx == 1 and pot["is_primary"]:
                    pri_on_s2 = True
                if idx == 2 and pot["is_primary"]:
                    pri_on_s3 = True

                chance_str = ["100%", "50%", "30%"][idx]
                attr_short = ATTRIBUTE_SHORT_CN.get(attr, attr or "空槽")
                if not attr:
                    line_text = f"{idx+1}槽({chance_str}): 空 0分"
                elif pot["inversion_penalty"]:
                    line_text = f"{idx+1}槽({chance_str}) {attr_short} T{line.tier}: {pot['score']:.0f}分 ⚠️倒挂×0.35"
                elif pot["score"] > 0:
                    line_text = f"{idx+1}槽({chance_str}) {attr_short} T{line.tier}: {pot['score']:.0f}分"
                else:
                    line_text = f"{idx+1}槽({chance_str}) {attr_short} T{line.tier}: 0分 (非目标)"

                slot_details.append(
                    {
                        "slot": idx,
                        "attr": attr,
                        "attr_short": attr_short,
                        "tier": line.tier,
                        "score": round(pot["score"], 1),
                        "is_primary": pot["is_primary"],
                        "is_secondary": pot["is_secondary"],
                        "inversion_penalty": pot["inversion_penalty"],
                        "text": line_text,
                    }
                )

            rear_bonus = REAR_DUAL_SYNERGY_BONUS if (pri_on_s2 and pri_on_s3) else 0.0
            final_score = int(round(total_s + rear_bonus))
            grade, grade_class = get_potential_grade(final_score)

            potentials[p] = {
                "piece": p,
                "piece_name": PIECE_NAMES_CN[p],
                "score": final_score,
                "grade": grade,
                "grade_class": grade_class,
                "rear_bonus": rear_bonus,
                "has_inversion": has_inversion,
                "slots": slot_details,
            }

        return potentials

    def allocate_targets_to_pieces(self) -> Dict[str, Dict[str, int]]:
        """
        Allocates required target lines across the 4 pieces:
        - Preserves existing primary target lines on all pieces
        - Preserves existing secondary attributes on rare slots when enabled
        - Respects non-12 capacity gating so 2-line finished pieces aren't dragged into 3-slot fishing
        """
        global_stats = self.get_global_stats()
        satisfied_by_sum = global_stats.get("satisfied_by_sum", {})
        is_primary_satisfied = global_stats.get("is_primary_satisfied", False)

        piece_targets: Dict[str, Dict[str, int]] = {p: {} for p in PIECES}
        total_primary = min(12, sum(self.target_counts.values()))

        # Step 1: Retain existing primary target attributes present on pieces
        for p in PIECES:
            gear = self.gear_set[p]
            for line in gear.lines:
                if line.attribute and line.attribute in self.target_counts:
                    min_t = self.min_tiers.get(line.attribute, 11)
                    if len(piece_targets[p]) < 3:
                        piece_targets[p][line.attribute] = min_t

        # Step 1.5: Retain existing secondary attributes when secondary is enabled
        if self.is_secondary_enabled:
            for p in PIECES:
                gear = self.gear_set[p]
                for idx, line in enumerate(gear.lines):
                    if (
                        line.attribute
                        and line.attribute in self.secondary_attrs
                        and line.tier >= self.secondary_min_tier
                    ):
                        if len(piece_targets[p]) < 3 and line.attribute not in piece_targets[p]:
                            piece_targets[p][line.attribute] = self.secondary_min_tier

        # Step 2: Calculate remaining needed deficits for primary targets
        remaining_needed: Dict[str, int] = {}
        for attr, count in self.target_counts.items():
            if satisfied_by_sum.get(attr, False):
                remaining_needed[attr] = 0
            else:
                present = sum(1 for p in PIECES if attr in piece_targets[p])
                remaining_needed[attr] = max(0, count - present)

        # Step 3: Piece capacity bounds
        piece_capacity: Dict[str, int] = {}
        for p in PIECES:
            claimed = len(piece_targets[p])
            if total_primary <= 8:
                piece_capacity[p] = max(claimed, 2)
            elif total_primary < 12 and claimed >= 2:
                piece_capacity[p] = claimed
            else:
                piece_capacity[p] = 3

        loop_guard = 12
        while sum(piece_capacity.values()) < total_primary and loop_guard > 0:
            loop_guard -= 1
            changed = False
            for p in PIECES:
                if piece_capacity[p] < 3:
                    piece_capacity[p] += 1
                    changed = True
                    if sum(piece_capacity.values()) >= total_primary:
                        break
            if not changed:
                break

        # Step 4: Distribute remaining primary deficits
        def _eviction_key(p_key: str, ex_attr: str):
            gear = self.gear_set[p_key]
            matching = [
                (idx, l)
                for idx, l in enumerate(gear.lines)
                if l.attribute == ex_attr
            ]
            is_mod_locked = 1 if any(l.lock_type == "module" for _, l in matching) else 0
            is_present = 1 if matching else 0
            max_slot_idx = max((idx for idx, _ in matching), default=-1)
            max_tier = max((l.tier for _, l in matching), default=0)
            prio = ATTRIBUTE_PRIORITIES.get(ex_attr, 10)
            return (
                is_mod_locked,
                is_present,
                max_slot_idx,
                max_tier,
                prio,
                PIECES.index(p_key),
                ex_attr,
            )

        for attr, count in remaining_needed.items():
            min_t = self.min_tiers.get(attr, 11)
            for _ in range(count):
                candidates = []
                for p in PIECES:
                    if attr in piece_targets[p] or len(piece_targets[p]) >= piece_capacity[p]:
                        continue
                    load = len(piece_targets[p])
                    present_cnt = sum(
                        1
                        for l in self.gear_set[p].lines
                        if l.attribute and l.attribute in self.target_counts
                    )
                    sort_key = (load, present_cnt)
                    candidates.append((sort_key, p))

                if candidates:
                    candidates.sort()
                    best_p = candidates[0][1]
                    piece_targets[best_p][attr] = min_t
                    continue

                fallback = [
                    p
                    for p in PIECES
                    if attr not in piece_targets[p] and len(piece_targets[p]) < 3
                ]
                if fallback:
                    fallback.sort(key=lambda p: len(piece_targets[p]))
                    piece_targets[fallback[0]][attr] = min_t
                    continue

                # Tier 1: Evict surplus primary attribute claimed beyond its global quota
                tier1 = []
                for p in PIECES:
                    if attr in piece_targets[p]:
                        continue
                    for ex_attr in list(piece_targets[p].keys()):
                        if ex_attr not in self.target_counts:
                            continue
                        claimed_cnt = sum(1 for q in PIECES if ex_attr in piece_targets[q])
                        if claimed_cnt > self.target_counts[ex_attr]:
                            tier1.append((_eviction_key(p, ex_attr), p, ex_attr))
                if tier1:
                    tier1.sort(key=lambda item: item[0])
                    _, ev_p, ev_attr = tier1[0]
                    del piece_targets[ev_p][ev_attr]
                    piece_targets[ev_p][attr] = min_t
                    continue

                # Tier 2: Evict non-protected secondary claim to make room for primary target
                tier2 = []
                for p in PIECES:
                    if attr in piece_targets[p]:
                        continue
                    gear = self.gear_set[p]
                    s3 = gear.lines[2] if len(gear.lines) > 2 else None
                    for sec_attr in list(piece_targets[p].keys()):
                        if sec_attr not in self.secondary_attrs or sec_attr in self.target_counts:
                            continue
                        is_protected_s3 = bool(
                            s3 is not None
                            and s3.attribute == sec_attr
                            and (s3.lock_type == "module" or s3.tier >= self.secondary_min_tier)
                        )
                        if not is_protected_s3:
                            tier2.append((_eviction_key(p, sec_attr), p, sec_attr))
                if tier2:
                    tier2.sort(key=lambda item: item[0])
                    _, ev_p, ev_sec = tier2[0]
                    del piece_targets[ev_p][ev_sec]
                    piece_targets[ev_p][attr] = min_t
                    continue

                # Tier 3: 1-step augmenting swap moving another primary target onto a <3 piece
                tier3 = []
                for p in PIECES:
                    if attr in piece_targets[p]:
                        continue
                    for move_attr in list(piece_targets[p].keys()):
                        if move_attr not in self.target_counts:
                            continue
                        for q in PIECES:
                            if len(piece_targets[q]) < 3 and move_attr not in piece_targets[q]:
                                tier3.append(
                                    (
                                        (_eviction_key(p, move_attr), len(piece_targets[q]), PIECES.index(q)),
                                        p,
                                        move_attr,
                                        q,
                                    )
                                )
                if tier3:
                    tier3.sort(key=lambda item: item[0])
                    _, sw_p, move_attr, sw_q = tier3[0]
                    piece_targets[sw_q][move_attr] = piece_targets[sw_p].pop(move_attr)
                    piece_targets[sw_p][attr] = min_t
                    continue

                # Tier 4: Last-resort eviction of any secondary claim (e.g. 12-primary targets)
                tier4 = []
                for p in PIECES:
                    if attr in piece_targets[p]:
                        continue
                    for sec_attr in list(piece_targets[p].keys()):
                        if sec_attr in self.secondary_attrs and sec_attr not in self.target_counts:
                            tier4.append((_eviction_key(p, sec_attr), p, sec_attr))
                if tier4:
                    tier4.sort(key=lambda item: item[0])
                    _, ev_p, ev_sec = tier4[0]
                    del piece_targets[ev_p][ev_sec]
                    piece_targets[ev_p][attr] = min_t

        # Step 5: Secondary filling phase (when primary targets are all satisfied)
        if is_primary_satisfied and self.is_secondary_enabled:
            remaining_sec = max(
                0,
                self.secondary_capacity - global_stats.get("total_secondary_count", 0),
            )
            if remaining_sec > 0:
                for p in PIECES:
                    if remaining_sec <= 0:
                        break
                    if len(piece_targets[p]) < 3:
                        for sec_attr in self.secondary_attrs:
                            if sec_attr not in piece_targets[p] and len(piece_targets[p]) < 3:
                                piece_targets[p][sec_attr] = self.secondary_min_tier
                                remaining_sec -= 1
                                break

        return piece_targets

    def compute_effective_piece_targets(
        self,
        piece_targets: Dict[str, Dict[str, int]],
        global_stats: Dict[str, Any],
    ) -> Tuple[Dict[str, Dict[str, int]], Dict[str, List[Dict[str, Any]]], Dict[str, int]]:
        """
        Dynamic Aggregate-Sum Remaining Deficit Conversion:
        Computes the ACTUAL remaining percentage & minimum Tier required on each piece
        given what the OTHER 3 pieces already contribute toward global target_sums.
        E.g. If global target sum is 70.68% and other pieces hold 60.68%, the remaining
        piece only needs >= 10.00% (T2+) instead of T11 (23.56%).
        If an attribute's global sum is already satisfied, caps effective tier so we never
        waste resources resetting values for an already-completed sum.
        Returns: (effective_tiers_by_piece, target_details_by_piece, secondary_needed_by_piece)
        """
        effective_tiers: Dict[str, Dict[str, int]] = {p: {} for p in PIECES}
        target_details: Dict[str, List[Dict[str, Any]]] = {p: [] for p in PIECES}
        secondary_needed_by_piece: Dict[str, int] = {p: 0 for p in PIECES}

        total_sums = global_stats.get("total_sums", {})
        target_sums = global_stats.get("target_sums", {})
        satisfied_by_sum = global_stats.get("satisfied_by_sum", {})
        is_primary_satisfied = global_stats.get("is_primary_satisfied", False)
        rem_sec_global = (
            max(0, self.secondary_capacity - global_stats.get("total_secondary_count", 0))
            if self.is_secondary_enabled
            else 0
        )

        # Count pieces that need primary attributes still satisfied vs present
        for p in PIECES:
            gear = self.gear_set[p]
            raw_targets = piece_targets[p]
            pri_targets_on_p: Dict[str, int] = {}
            sec_assigned_on_p: List[str] = []

            for attr, base_t in raw_targets.items():
                is_sec = attr in self.secondary_attrs and attr not in self.target_counts
                if is_sec:
                    sec_assigned_on_p.append(attr)
                    continue

                t_sum = target_sums.get(attr, 0.0)
                glob_sum = total_sums.get(attr, 0.0)
                base_val = TIER_VALUES.get(attr, [0.0] * 15)[base_t - 1]
                matching_lines = [l for l in gear.lines if l.attribute == attr]
                curr_val = round(sum(l.value for l in matching_lines), 2)
                curr_tier = max((l.tier for l in matching_lines), default=0)

                if satisfied_by_sum.get(attr, False):
                    eff_t = 1 if matching_lines else base_t
                    eff_val = 0.0
                    status = "satisfied"
                else:
                    other_sum = round(glob_sum - curr_val, 2)
                    exact_rem_needed = max(0.0, round(t_sum - other_sum, 2))
                    # Clamp to user's configured baseline unless aggregate deficit was reduced by surplus on other pieces
                    eff_val = round(min(base_val, exact_rem_needed), 2)
                    eff_t = min_tier_for_value(attr, eff_val) if eff_val > 0 else 1
                    if matching_lines:
                        status = "satisfied" if curr_tier >= eff_t or curr_val >= eff_val - 1e-4 else "upgrade"
                    else:
                        status = "missing"

                pri_targets_on_p[attr] = eff_t
                effective_tiers[p][attr] = eff_t
                target_details[p].append(
                    {
                        "attr": attr,
                        "attr_short": ATTRIBUTE_SHORT_CN.get(attr, attr),
                        "attr_name": ATTRIBUTE_NAMES_CN.get(attr, attr),
                        "min_tier": eff_t,
                        "base_min_tier": base_t,
                        "min_value": eff_val,
                        "base_min_value": base_val,
                        "current_tier": curr_tier,
                        "current_value": curr_val,
                        "status": status,
                        "is_secondary": False,
                        "is_reduced_by_sum": (eff_t < base_t and eff_val > 0),
                    }
                )

            # Secondary OR-pool count needed on piece p
            if self.is_secondary_enabled:
                # Present secondary hits on this piece that are NOT primary targets
                present_sec_met = sum(
                    1
                    for l in gear.lines
                    if l.attribute
                    and l.attribute in self.secondary_attrs
                    and l.attribute not in self.target_counts
                    and l.tier >= self.secondary_min_tier
                )
                present_sec_any = sum(
                    1
                    for l in gear.lines
                    if l.attribute
                    and l.attribute in self.secondary_attrs
                    and l.attribute not in self.target_counts
                )
                need_sec_cnt = 0
                if is_primary_satisfied and rem_sec_global > 0 and len(pri_targets_on_p) < 3:
                    room = 3 - len(pri_targets_on_p)
                    # If an unmet secondary attribute exists on p, upgrade it; else roll 1 open slot
                    if present_sec_any > present_sec_met:
                        need_sec_cnt = min(room, present_sec_any)
                    elif len(sec_assigned_on_p) > 0:
                        need_sec_cnt = min(room, max(1, present_sec_met))
                    else:
                        need_sec_cnt = min(room, present_sec_met + 1)
                elif (
                    not is_primary_satisfied
                    and len(pri_targets_on_p) <= 2
                    and gear.lines[2].attribute
                    and gear.lines[2].attribute in self.secondary_attrs
                    and gear.lines[2].attribute not in self.target_counts
                    and gear.lines[2].tier >= self.secondary_min_tier
                ):
                    # Preserve rare Slot 3 secondary roll instead of discarding it during primary rolling
                    need_sec_cnt = 1

                secondary_needed_by_piece[p] = need_sec_cnt
                if need_sec_cnt > 0:
                    sec_names = "/".join(
                        ATTRIBUTE_SHORT_CN.get(a, a) for a in self.secondary_attrs[:3]
                    )
                    sec_min_v = TIER_VALUES.get(
                        self.secondary_attrs[0], [0.0] * 15
                    )[self.secondary_min_tier - 1]
                    matching_sec = [
                        l
                        for l in gear.lines
                        if l.attribute in self.secondary_attrs
                        and l.attribute not in self.target_counts
                    ]
                    best_sec = max(matching_sec, key=lambda x: x.tier, default=None)
                    if best_sec and best_sec.tier >= self.secondary_min_tier:
                        sec_status = "satisfied"
                    elif best_sec:
                        sec_status = "upgrade"
                    else:
                        sec_status = "missing"
                    target_details[p].append(
                        {
                            "attr": "secondary_pool",
                            "attr_short": f"副({sec_names})",
                            "attr_name": f"副词条池 ({sec_names})",
                            "min_tier": self.secondary_min_tier,
                            "base_min_tier": self.secondary_min_tier,
                            "min_value": sec_min_v,
                            "base_min_value": sec_min_v,
                            "current_tier": best_sec.tier if best_sec else 0,
                            "current_value": best_sec.value if best_sec else 0.0,
                            "status": sec_status,
                            "is_secondary": True,
                            "is_reduced_by_sum": False,
                        }
                    )

        if self.is_secondary_enabled and is_primary_satisfied and rem_sec_global > 0:
            sec_candidates = []
            already_met_map = {}
            delta_map = {}
            for p in PIECES:
                gear = self.gear_set[p]
                room_p = max(0, 3 - len(effective_tiers[p]))
                present_met_p = sum(
                    1
                    for l in gear.lines
                    if l.attribute
                    and l.attribute in self.secondary_attrs
                    and l.attribute not in self.target_counts
                    and l.tier >= self.secondary_min_tier
                )
                present_any_p = sum(
                    1
                    for l in gear.lines
                    if l.attribute
                    and l.attribute in self.secondary_attrs
                    and l.attribute not in self.target_counts
                )
                already_met = min(room_p, present_met_p)
                already_met_map[p] = already_met
                delta = max(0, secondary_needed_by_piece[p] - already_met)
                delta_map[p] = delta
                if delta > 0:
                    has_unmet = 1 if present_any_p > present_met_p else 0
                    has_assigned = 1 if any(
                        a in self.secondary_attrs and a not in self.target_counts
                        for a in piece_targets.get(p, {})
                    ) else 0
                    sec_candidates.append((has_unmet, has_assigned, room_p, PIECES.index(p), p))

            if sec_candidates:
                sec_candidates.sort(key=lambda item: (-item[0], -item[1], -item[2], item[3]))
                rem_budget = rem_sec_global
                for _, _, _, _, p in sec_candidates:
                    give = min(rem_budget, delta_map[p])
                    rem_budget -= give
                    new_need = already_met_map[p] + give
                    if new_need != secondary_needed_by_piece[p]:
                        secondary_needed_by_piece[p] = new_need
                        if new_need <= 0:
                            target_details[p] = [
                                d for d in target_details[p] if not d.get("is_secondary")
                            ]

        return effective_tiers, target_details, secondary_needed_by_piece

    def compute_floor_safe_attrs(
        self,
        piece_targets: Dict[str, Dict[str, int]],
        global_stats: Dict[str, Any],
    ) -> Dict[str, Set[str]]:
        """
        Identify primary attributes per piece whose aggregate global target remains satisfied
        even if this piece's attribute rolls down to Tier 1 (lowest possible reset value).
        """
        total_sums = global_stats.get("total_sums", {})
        target_sums = global_stats.get("target_sums", {})
        satisfied_by_sum = global_stats.get("satisfied_by_sum", {})
        floor_safe: Dict[str, Set[str]] = {p: set() for p in PIECES}

        for p in PIECES:
            gear = self.gear_set[p]
            raw_targets = piece_targets.get(p, {})
            for attr in raw_targets:
                if attr in self.secondary_attrs and attr not in self.target_counts:
                    continue
                if not satisfied_by_sum.get(attr, False):
                    continue
                t_sum = target_sums.get(attr, 0.0)
                glob_sum = total_sums.get(attr, 0.0)
                curr_val = round(
                    sum(l.value for l in gear.lines if l.attribute == attr), 2
                )
                other_sum = round(glob_sum - curr_val, 2)
                floor_val = TIER_VALUES.get(attr, [0.0] * 15)[0]
                if other_sum + floor_val >= t_sum - 1e-4:
                    floor_safe[p].add(attr)

        return floor_safe

    def compute_ceiling_analysis(self) -> Dict[str, Any]:
        """
        Evaluates the long-term god-tier potential (Ceiling) of all 4 pieces.
        Preserved for backward compatibility and enriched with Target-Aware Potential Score.
        """
        potentials = self.compute_piece_potentials()
        analysis = {}
        total_ceiling_score = 0.0

        for p in PIECES:
            gear = self.gear_set[p]
            score = 0.0
            slot_insights = []
            has_inversion_warning = False

            for s_idx, line in enumerate(gear.lines):
                s_name = f"{s_idx + 1} 槽"
                s_chance = ["100%", "50%", "30%"][s_idx]
                s_mult = SLOT_POSITION_VALUES[s_idx]

                if not line.attribute:
                    desc = f"{s_name} ({s_chance}): 空"
                    if s_idx == 2:
                        desc += " (待开核心后槽)"
                    slot_insights.append(
                        {"slot": s_idx, "slot_name": s_name, "text": desc, "status": "empty"}
                    )
                    continue

                prio = ATTRIBUTE_PRIORITIES.get(line.attribute, 10)
                tier_mult = 1.0 + (line.tier - 11) * 0.15
                line_score = s_mult * prio * max(0.5, tier_mult)
                score += line_score

                attr_short = ATTRIBUTE_SHORT_CN.get(line.attribute, line.attribute)

                if s_idx == 2:
                    if prio >= 60:
                        slot_insights.append(
                            {
                                "slot": s_idx,
                                "slot_name": s_name,
                                "text": f"{s_name} ({s_chance}): {attr_short} T{line.tier} 🏆 极品后置 (必锁)",
                                "status": "god_tier",
                            }
                        )
                    else:
                        slot_insights.append(
                            {
                                "slot": s_idx,
                                "slot_name": s_name,
                                "text": f"{s_name} ({s_chance}): {attr_short} T{line.tier}",
                                "status": "good",
                            }
                        )
                elif s_idx == 1:
                    if prio >= 60:
                        slot_insights.append(
                            {
                                "slot": s_idx,
                                "slot_name": s_name,
                                "text": f"{s_name} ({s_chance}): {attr_short} T{line.tier} 💎 优良可用",
                                "status": "good",
                            }
                        )
                    else:
                        slot_insights.append(
                            {
                                "slot": s_idx,
                                "slot_name": s_name,
                                "text": f"{s_name} ({s_chance}): {attr_short} T{line.tier}",
                                "status": "normal",
                            }
                        )
                else:
                    if prio >= 60 and line.tier < 12:
                        has_inversion_warning = True
                        slot_insights.append(
                            {
                                "slot": s_idx,
                                "slot_name": s_name,
                                "text": f"{s_name} ({s_chance}): {attr_short} T{line.tier} ⚠️ 白字勿锁 (防前置倒挂)",
                                "status": "inversion",
                            }
                        )
                    elif line.tier >= 12:
                        slot_insights.append(
                            {
                                "slot": s_idx,
                                "slot_name": s_name,
                                "text": f"{s_name} ({s_chance}): {attr_short} T{line.tier} 🌟 蓝黑极品",
                                "status": "god_tier",
                            }
                        )
                    else:
                        slot_insights.append(
                            {
                                "slot": s_idx,
                                "slot_name": s_name,
                                "text": f"{s_name} ({s_chance}): {attr_short} T{line.tier}",
                                "status": "normal",
                            }
                        )

            pot_piece = potentials[p]
            analysis[p] = {
                "piece": p,
                "piece_name": PIECE_NAMES_CN[p],
                "ceiling_score": round(score, 1),
                "potential_score": pot_piece["score"],
                "grade": f"{pot_piece['grade']} ({'天选毕业' if pot_piece['grade']=='SSS' else '潜力优良' if pot_piece['grade'] in ('S','A') else '待洗胚子'})",
                "grade_short": pot_piece["grade"],
                "has_inversion_warning": has_inversion_warning or pot_piece["has_inversion"],
                "insights": slot_insights,
            }
            total_ceiling_score += pot_piece["score"]

        return {"total_score": round(total_ceiling_score, 1), "pieces": analysis}

    def _compute_speed_endgame_warning(self, is_all_satisfied: bool = False) -> Dict[str, Any]:
        total_lines = sum(self.target_counts.values())
        if total_lines > 0:
            weighted_sum = sum(
                cnt * self.min_tiers.get(attr, 11)
                for attr, cnt in self.target_counts.items()
            )
            avg_tier = round(weighted_sum / total_lines, 2)
        else:
            avg_tier = 0.0

        active = (
            self.strategy_mode == "speed"
            and total_lines >= 8
            and avg_tier >= 10.0
            and not is_all_satisfied
        )
        reason = (
            f"当前目标共 {total_lines} 条主词条、均阶 T{avg_tier:.1f}（≥8条且≥T10 属高配终局目标）。"
            "【🚀 速成达标】虽可更快凑数，但可能锁住低上限的 1 槽白字或次优后槽，不利于后期提阶毕业；建议切换为【👑 极限上限】。"
            if active
            else ""
        )
        return {
            "active": active,
            "total_primary_lines": total_lines,
            "avg_target_tier": avg_tier,
            "reason": reason,
        }

    @staticmethod
    def _default_piece_budget(status: str = "no_targets") -> Dict[str, Any]:
        is_sat = status == "satisfied"
        st_label = "已达标" if is_sat else "无待洗目标"
        gr_label = "已毕业" if is_sat else "无待洗目标"
        return {
            "status": status,
            "short_term": {
                "kind": "satisfied" if is_sat else "none",
                "label": st_label,
                "expected_modules": 0.0,
                "p50_modules": 0,
                "p90_modules": 0,
                "p95_modules": 0,
                "expected_keys": 0,
                "distribution": None,
            },
            "graduation": {
                "label": gr_label,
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

    def compute_next_best_action(self) -> Dict[str, Any]:
        """
        Finds the globally optimal next piece to roll, exact recommended action,
        smart/key/module per-slot lock recommendations, two-stage & 4-piece costs,
        per-piece exact discrete P50/P90/P95 budgets, and compact dynamic If-Then branches.
        """
        global_stats = self.get_global_stats()
        piece_potentials = self.compute_piece_potentials(global_stats)
        ceiling_analysis = self.compute_ceiling_analysis()

        # Guard: no primary targets configured
        if not self.target_counts:
            return {
                "status": "no_targets",
                "recommended_piece": None,
                "recommended_piece_name": "请先设定目标",
                "action_type": "none",
                "action_name": "未设置主目标词条",
                "locks": [],
                "unlocks": [],
                "recommended_lock_map": {},
                "recommended_lock_details": [],
                "piece_lock_maps": {p: {} for p in PIECES},
                "piece_actions": {p: "none" for p in PIECES},
                "recommended_targets": [],
                "piece_targets_details": {p: [] for p in PIECES},
                "piece_potentials": piece_potentials,
                "piece_cost_budgets": {p: self._default_piece_budget("no_targets") for p in PIECES},
                "speed_endgame_warning": self._compute_speed_endgame_warning(False),
                "cost_per_roll": 0,
                "key_cost_per_roll": 0,
                "perm_module_lock_cost": 0,
                "stage1_modules": 0.0,
                "stage1_keys": 0,
                "stage2_modules": 0.0,
                "stage2_keys": 0,
                "expected_modules": 0.0,
                "expected_keys": 0,
                "short_term_modules": 0.0,
                "short_term_p90_modules": 0,
                "short_term_p95_modules": 0,
                "graduation_p90_modules": 0,
                "graduation_p95_modules": 0,
                "piece_exact_cdf_prob": 1.0,
                "total_remaining_modules": 0.0,
                "total_remaining_keys": 0,
                "formula_modules": "0.0 + 0.0 = 0.0",
                "formula_keys": "0 + 0 = 0",
                "lock_mode": self.lock_mode,
                "strategy_mode": self.strategy_mode,
                "rationale": "请先在【洗练目标】区域选择一个或多个主词条与条数，系统将立即为您推演最优路径。",
                "decision_tree": [],
                "global_stats": global_stats,
                "ceiling_analysis": ceiling_analysis,
                "pieces_analysis": {},
            }

        if global_stats["is_all_satisfied"]:
            return {
                "status": "completed",
                "recommended_piece": None,
                "recommended_piece_name": "全部位已达标",
                "action_type": "none",
                "action_name": "已完成全部目标",
                "locks": [],
                "unlocks": [],
                "recommended_lock_map": {},
                "recommended_lock_details": [],
                "piece_lock_maps": {p: {} for p in PIECES},
                "piece_actions": {p: "none" for p in PIECES},
                "recommended_targets": [],
                "piece_targets_details": {p: [] for p in PIECES},
                "piece_potentials": piece_potentials,
                "piece_cost_budgets": {p: self._default_piece_budget("satisfied") for p in PIECES},
                "speed_endgame_warning": self._compute_speed_endgame_warning(True),
                "cost_per_roll": 0,
                "key_cost_per_roll": 0,
                "perm_module_lock_cost": 0,
                "stage1_modules": 0.0,
                "stage1_keys": 0,
                "stage2_modules": 0.0,
                "stage2_keys": 0,
                "expected_modules": 0.0,
                "expected_keys": 0,
                "short_term_modules": 0.0,
                "short_term_p90_modules": 0,
                "short_term_p95_modules": 0,
                "graduation_p90_modules": 0,
                "graduation_p95_modules": 0,
                "piece_exact_cdf_prob": 1.0,
                "total_remaining_modules": 0.0,
                "total_remaining_keys": 0,
                "formula_modules": "0.0 + 0.0 = 0.0",
                "formula_keys": "0 + 0 = 0",
                "lock_mode": self.lock_mode,
                "strategy_mode": self.strategy_mode,
                "rationale": "恭喜！您设定的所有装备词条目标均已全部达成，无需继续消耗模块与钥匙。",
                "decision_tree": [],
                "global_stats": global_stats,
                "ceiling_analysis": ceiling_analysis,
                "pieces_analysis": {},
            }

        piece_targets = self.allocate_targets_to_pieces()
        eff_targets_map, target_details_map, sec_needed_map = (
            self.compute_effective_piece_targets(piece_targets, global_stats)
        )
        floor_safe_map = self.compute_floor_safe_attrs(piece_targets, global_stats)
        urgencies = self._get_attr_urgencies(global_stats)
        sec_pool = self.secondary_attrs if self.is_secondary_enabled else []

        pieces_analysis: Dict[str, Any] = {}
        piece_cost_budgets: Dict[str, Any] = {}
        piece_lock_maps: Dict[str, Dict[str, str]] = {}
        piece_actions: Dict[str, str] = {}
        total_rem_mods = 0.0
        total_rem_keys = 0

        for p in PIECES:
            gear = self.gear_set[p]
            targets_for_p = eff_targets_map[p]
            sec_needed_p = sec_needed_map[p]

            solver = SingleGearDPSolver(
                targets_for_p,
                lock_mode=self.lock_mode,
                strategy_mode=self.strategy_mode,
                secondary_pool=sec_pool,
                secondary_needed=sec_needed_p,
                secondary_min_tier=self.secondary_min_tier,
                inventory_modules=self.inventory_modules,
                inventory_keys=self.inventory_keys,
                attr_urgencies=urgencies,
                floor_safe_attrs=floor_safe_map[p],
            )
            plan = solver.get_best_action_for_gear(gear)

            curr_sat = solver.count_satisfied_targets(gear)
            target_sat = len(targets_for_p) + sec_needed_p
            needed_gain = max(0, target_sat - curr_sat)

            piece_val_gain = 0.0
            piece_weighted_val_gain = 0.0
            for td in target_details_map[p]:
                if td["is_secondary"]:
                    continue
                t_attr = td["attr"]
                t_val = td["min_value"]
                curr_attr_val = td["current_value"]
                glob_def = global_stats["sum_deficits"].get(t_attr, 0.0)
                if glob_def > 0 and t_val > 0:
                    val_gap = min(glob_def, max(0.0, t_val - curr_attr_val))
                    attr_w = ATTRIBUTE_PRIORITIES.get(t_attr, 50) / 100.0
                    piece_val_gain += val_gap
                    piece_weighted_val_gain += val_gap * attr_w

            if needed_gain == 0 and piece_weighted_val_gain > 0.1 and plan["recommended_action"] != "none":
                needed_gain = 1

            # Use 1-step discovery cost for ROI comparing empty vs partial pieces fairly
            eff_cost = plan.get(
                "next_milestone_modules",
                plan["stage1_modules"]
                if plan["recommended_action"] == "change_effects"
                else plan["stage2_modules"],
            )
            if plan["recommended_action"] == "reset_attributes" and eff_cost <= 0.0:
                roi = 0.0
            elif self.strategy_mode == "ceiling" and piece_weighted_val_gain > 0:
                roi = piece_weighted_val_gain / max(0.5, eff_cost)
            elif needed_gain > 0:
                roi = needed_gain / max(0.5, eff_cost)
            else:
                roi = 0.0

            if needed_gain > 0 and plan["recommended_action"] != "none":
                total_rem_mods += plan["expected_modules"]
                total_rem_keys += plan["expected_keys"]

            plan.pop("_grad_pmf", None)
            plan.pop("_grad_shift", None)

            if target_sat == 0:
                piece_cost_budgets[p] = self._default_piece_budget("no_targets")
            elif plan.get("is_satisfied") or (needed_gain == 0 and plan.get("recommended_action") == "none"):
                piece_cost_budgets[p] = self._default_piece_budget("satisfied")
            else:
                piece_cost_budgets[p] = plan.get("cost_budget") or self._default_piece_budget("satisfied")

            p_action = plan.get("recommended_action", "none")
            piece_actions[p] = p_action
            p_locks = list(plan.get("lock_indices") or [])
            p_lock_types = dict(plan.get("lock_types") or {})
            if p_action == "change_effects":
                for idx, line in enumerate(gear.lines):
                    if line.lock_type == "module":
                        if idx not in p_locks:
                            p_locks.append(idx)
                        p_lock_types[idx] = "module"
            p_locks.sort()
            piece_lock_maps[p] = {
                str(idx): p_lock_types.get(idx, "key") for idx in p_locks
            }
            kept_set = set(p_locks)
            for td in target_details_map[p]:
                if td.get("is_secondary") or td["attr"] == "secondary_pool":
                    is_kept = any(
                        gear.lines[idx].attribute
                        and gear.lines[idx].attribute in self.secondary_attrs
                        and gear.lines[idx].attribute not in self.target_counts
                        for idx in kept_set
                    )
                else:
                    is_kept = any(gear.lines[idx].attribute == td["attr"] for idx in kept_set)
                td["is_unkept"] = bool(
                    p_action == "change_effects"
                    and td["status"] in ("upgrade", "satisfied")
                    and not is_kept
                )

            pieces_analysis[p] = {
                "piece": p,
                "piece_name": PIECE_NAMES_CN[p],
                "assigned_targets": targets_for_p,
                "target_details": target_details_map[p],
                "potential": piece_potentials[p],
                "currently_satisfied": curr_sat,
                "needed_gain": needed_gain,
                "piece_val_gain": round(piece_val_gain, 2),
                "piece_weighted_val_gain": round(piece_weighted_val_gain, 2),
                "plan": plan,
                "roi": roi,
            }

        pieces_with_sub2_satisfied = [
            p
            for p in PIECES
            if pieces_analysis[p]["currently_satisfied"]
            < min(2, len(pieces_analysis[p]["assigned_targets"]))
        ]

        best_p = None
        best_score = -9999.0

        for p in PIECES:
            analysis = pieces_analysis[p]
            if (
                analysis["needed_gain"] == 0
                or analysis["plan"]["recommended_action"] == "none"
                or (
                    analysis["plan"]["recommended_action"] == "reset_attributes"
                    and analysis["plan"]["expected_modules"] <= 0.0
                )
            ):
                continue

            plan = analysis["plan"]
            gear = self.gear_set[p]

            present_target_count = sum(
                1
                for l in gear.lines
                if l.attribute and l.attribute in self.target_counts
            )
            is_blank_piece = present_target_count == 0
            blank_pieces_exist = any(
                sum(
                    1
                    for l in self.gear_set[other_p].lines
                    if l.attribute and l.attribute in self.target_counts
                )
                == 0
                for other_p in PIECES
                if other_p != p
            )

            washes_away_target = False
            washes_away_satisfied_attr = False
            washes_away_secondary_attr = False
            if plan["recommended_action"] == "change_effects":
                for l_idx, line in enumerate(gear.lines):
                    if line.attribute and line.attribute in self.target_counts:
                        if l_idx not in plan["lock_indices"]:
                            washes_away_target = True
                            if global_stats["satisfied_by_sum"].get(line.attribute, False):
                                t_sum = global_stats.get("target_sums", {}).get(line.attribute, 0.0)
                                glob_total = global_stats.get("total_sums", {}).get(line.attribute, 0.0)
                                if (glob_total - line.value) < t_sum - 1e-4:
                                    washes_away_satisfied_attr = True
                    elif (
                        line.attribute
                        and self.is_secondary_enabled
                        and line.attribute in self.secondary_attrs
                    ):
                        if line.tier >= self.secondary_min_tier and l_idx not in plan["lock_indices"]:
                            washes_away_secondary_attr = True

            needed_primary_on_p = sum(
                1
                for a in analysis["assigned_targets"]
                if a in self.target_counts
                and not any(l.attribute == a for l in gear.lines)
            )

            if plan["recommended_action"] == "reset_attributes":
                mode_bonus = 35.0 if self.strategy_mode == "speed" else 40.0
                score = (
                    analysis["roi"] * 100.0
                    + mode_bonus
                    + analysis["piece_val_gain"] * 0.5
                )
            elif self.strategy_mode == "speed":
                score = analysis["roi"] * 100.0

                is_two_lock_fishing = (
                    plan["recommended_action"] == "change_effects"
                    and len(plan["lock_indices"]) == 2
                    and 2 not in plan["lock_indices"]
                )
                if is_two_lock_fishing and len(pieces_with_sub2_satisfied) > 0:
                    score -= 500.0

                if 1 in plan["lock_indices"]:
                    score += 35.0
                elif 2 in plan["lock_indices"]:
                    score += 50.0

                if 2 in plan["lock_indices"] and self.is_secondary_enabled:
                    if gear.lines[2].attribute in self.secondary_attrs:
                        score += 35.0

                if (
                    1 in plan["lock_indices"]
                    and gear.lines[1].attribute in self.secondary_attrs
                    and 2 not in plan["lock_indices"]
                    and needed_primary_on_p > 0
                ):
                    score -= 250.0

                if is_blank_piece:
                    score += 80.0
                elif plan["recommended_action"] == "change_effects" and len(plan["lock_indices"]) == 0:
                    score += 10.0

            else:
                # Ceiling mode
                score = analysis["roi"] * 50.0

                if 2 in plan["lock_indices"]:
                    score += 80.0
                if 1 in plan["lock_indices"]:
                    score += 45.0
                if 0 in plan["lock_indices"] and 2 not in plan["lock_indices"]:
                    score -= 60.0

                if "elemental_damage" in analysis["assigned_targets"] and not any(
                    l.attribute == "elemental_damage" for l in gear.lines
                ):
                    score += 40.0
                elif "atk" in analysis["assigned_targets"] and not any(
                    l.attribute == "atk" for l in gear.lines
                ):
                    score += 20.0

                if is_blank_piece:
                    score += 60.0

                is_two_lock_fishing = (
                    plan["recommended_action"] == "change_effects"
                    and len(plan["lock_indices"]) == 2
                    and 2 not in plan["lock_indices"]
                )
                if is_two_lock_fishing and len(pieces_with_sub2_satisfied) > 0:
                    score -= 600.0

            if washes_away_satisfied_attr:
                score -= 1000.0
            if washes_away_target and blank_pieces_exist:
                score -= 500.0
            if washes_away_secondary_attr and blank_pieces_exist:
                score -= 300.0

            if score > best_score:
                best_score = score
                best_p = p

        if not best_p:
            for p in PIECES:
                if pieces_analysis[p]["needed_gain"] > 0:
                    best_p = p
                    break
            if not best_p:
                best_p = PIECES[0]

        best_analysis = pieces_analysis[best_p]
        best_plan = best_analysis["plan"]
        chosen_gear = self.gear_set[best_p]

        recommended_locks = list(best_plan["lock_indices"])
        lock_types_raw = dict(best_plan.get("lock_types", {}))
        lock_details_raw = dict(best_plan.get("lock_details", {}))

        # Safeguard: in change_effects, keep existing permanent module locks as 'module';
        # in reset_attributes, unmet permanent module locks must be unlocked so their tiers can be rerolled.
        if best_plan["recommended_action"] == "change_effects":
            for idx, line in enumerate(chosen_gear.lines):
                if line.lock_type == "module":
                    if idx not in recommended_locks:
                        recommended_locks.append(idx)
                    lock_types_raw[idx] = "module"
                    if idx not in lock_details_raw:
                        lock_details_raw[idx] = {
                            "lock_type": "module",
                            "existing_perm": True,
                            "lock_pos": len(recommended_locks),
                            "perm_module_fee": 0,
                            "key_per_roll": 0,
                            "n_hold": 0.0,
                            "reason": "已有🔷永久锁 (0新增成本)",
                        }
        recommended_locks.sort()

        recommended_unlocks = [
            idx
            for idx, line in enumerate(chosen_gear.lines)
            if idx not in recommended_locks
            and line.lock_type in ("key", "module", "locked")
            and (
                line.lock_type != "module"
                or best_plan["recommended_action"] == "reset_attributes"
            )
        ]

        # Build clean serializable lock map & lock details list for UI
        recommended_lock_map: Dict[str, str] = {
            str(idx): lock_types_raw.get(idx, "key") for idx in recommended_locks
        }
        recommended_lock_details: List[Dict[str, Any]] = []
        for idx in recommended_locks:
            line = chosen_gear.lines[idx]
            info = lock_details_raw.get(idx, {})
            attr_short = ATTRIBUTE_SHORT_CN.get(line.attribute, line.attribute or "空槽")
            recommended_lock_details.append(
                {
                    "slot": idx,
                    "attr": line.attribute,
                    "attr_short": attr_short,
                    "tier": line.tier,
                    "lock_type": info.get("lock_type", "key"),
                    "existing_perm": info.get("existing_perm", False),
                    "perm_module_fee": info.get("perm_module_fee", 0),
                    "key_per_roll": info.get("key_per_roll", 0),
                    "n_hold": info.get("n_hold", 0.0),
                    "reason": info.get("reason", ""),
                }
            )

        action_name = (
            "【变更效果】(Change Effects)"
            if best_plan["recommended_action"] == "change_effects"
            else "【重新设置数值】(Reset Attributes)"
        )
        cost_per_roll = best_plan["cost_per_roll"]
        key_cost_per_roll = best_plan.get("key_cost_per_roll", 0)
        module_perm_fee = best_plan.get("perm_module_lock_cost", 0)

        # Build concise high-signal rationale (without redundant "承载目标 [...]" duplicate line)
        mode_title = "🚀 **速成达标**" if self.strategy_mode == "speed" else "👑 **极限上限**"
        action_short = "变更效果" if best_plan["recommended_action"] == "change_effects" else "重设数值"
        rationale_lines = [
            f"{mode_title}：当前最推荐洗练【{PIECE_NAMES_CN[best_p]}】执行 **{action_short}**。"
        ]

        if global_stats.get("is_primary_satisfied", False) and not global_stats.get("is_all_satisfied", False):
            rationale_lines.append(
                f"✨ **副词条补充阶段**：主词条总和已全部达成！正在为【{PIECE_NAMES_CN[best_p]}】补充副词条冲刺 12 词条。"
            )

        if best_plan["recommended_action"] == "reset_attributes":
            rationale_lines.append(
                "🎯 **直接洗数值**：该件目标词条已齐，重设数值不重阶且无洗掉词条风险。"
            )
            mod_unlocks = [
                u for u in recommended_unlocks if chosen_gear.lines[u].lock_type == "module"
            ]
            if mod_unlocks:
                unlock_descs = [
                    f"{u+1}槽 {ATTRIBUTE_SHORT_CN.get(chosen_gear.lines[u].attribute, chosen_gear.lines[u].attribute or '')}T{chosen_gear.lines[u].tier}"
                    for u in mod_unlocks
                ]
                rationale_lines.append(
                    "🔓 **需先解除未达标模块锁**："
                    + "、".join(unlock_descs)
                    + " 尚未达标，请先解除锁定后再重设数值。"
                )
            if recommended_lock_details:
                lock_descs = []
                for ld in recommended_lock_details:
                    icon = "🔷模块锁" if ld["lock_type"] == "module" else "🔑钥匙锁"
                    lock_descs.append(f"{ld['slot']+1}槽 {ld['attr_short']}T{ld['tier']} ➔ {icon} ({ld['reason']})")
                rationale_lines.append("🔒 **EV 混锁建议**：" + "；".join(lock_descs) + "。")
        else:
            if recommended_lock_details:
                lock_descs = []
                for ld in recommended_lock_details:
                    icon = "🔷模块锁" if ld["lock_type"] == "module" else "🔑钥匙锁"
                    lock_descs.append(f"{ld['slot']+1}槽 {ld['attr_short']}T{ld['tier']} ➔ {icon} ({ld['reason']})")
                rationale_lines.append("🔒 **智能锁位分配**：" + "；".join(lock_descs) + "。")
            else:
                rationale_lines.append(
                    "⚡ **0 锁直接洗**：仅 1 石/抽，利用 2/3 槽稀缺位置出高价值词条再锁。"
                )
                if (
                    chosen_gear.lines[0].attribute in best_analysis["assigned_targets"]
                    and chosen_gear.lines[0].tier < 12
                ):
                    s1_attr = ATTRIBUTE_SHORT_CN.get(chosen_gear.lines[0].attribute, "")
                    s1_t = chosen_gear.lines[0].tier
                    rationale_lines.append(
                        f"💡 **1 槽白字不锁**：1 槽【{s1_attr} T{s1_t}】100% 必出，白字不值得浪费锁资源。"
                    )

        best_budget = piece_cost_budgets.get(best_p) or self._default_piece_budget("satisfied")
        grad_p90 = best_budget["graduation"]["p90_modules"]
        grad_p95 = best_budget["graduation"]["p95_modules"]
        short_mods = best_budget["short_term"]["expected_modules"]
        short_p90 = best_budget["short_term"]["p90_modules"]
        short_p95 = best_budget["short_term"]["p95_modules"]
        speed_warning = self._compute_speed_endgame_warning(False)

        if speed_warning["active"]:
            rationale_lines.append(f"⚠️ **后期路线风险提醒**：{speed_warning['reason']}")

        # Preserve required breakdown keywords for tests & transparency
        if best_plan["expected_keys"] > 0:
            rationale_lines.append(
                f"📊 **花费拆解**：洗词条阶段 **~{best_plan['stage1_modules']} 颗石头** ({best_plan['stage1_keys']} 把钥匙) + 单独洗数值阶段 **~{best_plan['stage2_modules']} 颗石头** ({best_plan['stage2_keys']} 把钥匙) = 总计 **~{best_plan['expected_modules']} 颗石头** ({best_plan['expected_keys']} 把钥匙)（90% 概率 ≤{grad_p90} 石 / 95% ≤{grad_p95} 石）。"
            )
        else:
            rationale_lines.append(
                f"📊 **花费拆解**：洗词条阶段 **~{best_plan['stage1_modules']} 颗石头** + 单独洗数值阶段 **~{best_plan['stage2_modules']} 颗石头** = 总计 **~{best_plan['expected_modules']} 颗石头**（90% 概率 ≤{grad_p90} 石 / 95% ≤{grad_p95} 石）。"
            )

        decision_tree = self._build_decision_tree(
            best_p,
            chosen_gear,
            best_plan,
            best_analysis["target_details"],
            recommended_locks,
        )

        return {
            "status": "ready",
            "recommended_piece": best_p,
            "recommended_piece_name": PIECE_NAMES_CN[best_p],
            "action_type": best_plan["recommended_action"],
            "action_name": action_name,
            "locks": recommended_locks,
            "unlocks": recommended_unlocks,
            "recommended_lock_map": recommended_lock_map,
            "recommended_lock_details": recommended_lock_details,
            "piece_lock_maps": piece_lock_maps,
            "piece_actions": piece_actions,
            "recommended_targets": best_analysis["target_details"],
            "piece_targets_details": target_details_map,
            "piece_potentials": piece_potentials,
            "piece_cost_budgets": piece_cost_budgets,
            "speed_endgame_warning": speed_warning,
            "cost_per_roll": cost_per_roll,
            "key_cost_per_roll": key_cost_per_roll,
            "perm_module_lock_cost": module_perm_fee,
            "stage1_modules": best_plan["stage1_modules"],
            "stage1_keys": best_plan["stage1_keys"],
            "stage2_modules": best_plan["stage2_modules"],
            "stage2_keys": best_plan["stage2_keys"],
            "expected_modules": best_plan["expected_modules"],
            "expected_keys": best_plan["expected_keys"],
            "short_term_modules": short_mods,
            "short_term_p90_modules": short_p90,
            "short_term_p95_modules": short_p95,
            "graduation_p90_modules": grad_p90,
            "graduation_p95_modules": grad_p95,
            "piece_exact_cdf_prob": best_plan.get("exact_cdf_prob", 1.0),
            "total_remaining_modules": round(total_rem_mods, 1),
            "total_remaining_keys": int(round(total_rem_keys)),
            "formula_modules": best_plan["formula_modules"],
            "formula_keys": best_plan["formula_keys"],
            "lock_mode": self.lock_mode,
            "strategy_mode": self.strategy_mode,
            "rationale": "\n\n".join(rationale_lines),
            "decision_tree": decision_tree,
            "global_stats": global_stats,
            "ceiling_analysis": ceiling_analysis,
            "pieces_analysis": pieces_analysis,
        }

    def _build_decision_tree(
        self,
        piece: str,
        gear: GearState,
        plan: Dict[str, Any],
        target_details: List[Dict[str, Any]],
        recommended_locks: List[int],
    ) -> List[Dict[str, str]]:
        """Generates compact 3-row dynamic If-Then branches referencing dynamic remaining thresholds."""
        tree: List[Dict[str, str]] = []

        if plan["recommended_action"] == "reset_attributes":
            unmet_td = [td for td in target_details if td["status"] != "satisfied"]
            if unmet_td:
                req_strs = [
                    f"{td['attr_short']} ≥{td['min_value']:.1f}% (T{td['min_tier']}+)"
                    if td["is_reduced_by_sum"]
                    else f"{td['attr_short']} T{td['min_tier']}+"
                    for td in unmet_td[:2]
                ]
                cond_hit = f"若洗出 {' / '.join(req_strs)}"
            else:
                cond_hit = "若待提阶词条跃迁至达标线"

            tree.append(
                {
                    "tag": "达标",
                    "condition": cond_hit,
                    "action": "【应用新数值】，达标位转锁/毕业",
                    "type": "success",
                }
            )
            tree.append(
                {
                    "tag": "小涨",
                    "condition": "若主力槽升阶但未满当前线",
                    "action": "应用保底不重阶阶位再续洗",
                    "type": "pivot",
                }
            )
            tree.append(
                {
                    "tag": "未升",
                    "condition": "若总阶降低或无效持平",
                    "action": "【维持原数值】绝不覆盖",
                    "type": "retry",
                }
            )
        else:
            missing_td = [td for td in target_details if td["status"] == "missing"]
            pri_missing = [td for td in missing_td if not td["is_secondary"]]
            open_slot_cnt = 3 - len(recommended_locks)

            if pri_missing:
                m0 = pri_missing[0]
                req_suffix = (
                    f" (需≥{m0['min_value']:.1f}%/T{m0['min_tier']}+)"
                    if m0["is_reduced_by_sum"]
                    else ""
                )
                other_names = "、".join(td["attr_short"] for td in pri_missing[:2])
                if open_slot_cnt <= 1:
                    tree.append(
                        {
                            "tag": "命中",
                            "condition": f"若空位洗出 {other_names}{req_suffix}",
                            "action": "【应用新效果】，视阶决定毕业或微调",
                            "type": "success",
                        }
                    )
                else:
                    tree.append(
                        {
                            "tag": "命中",
                            "condition": f"若 2/3 槽洗出 {other_names}{req_suffix}",
                            "action": "【应用并转锁】稀有后槽，续洗余位",
                            "type": "success",
                        }
                    )
            else:
                tree.append(
                    {
                        "tag": "命中",
                        "condition": "若 2/3 槽出现候选副词条",
                        "action": "【应用并锁后槽】补齐 12 词条",
                        "type": "success",
                    }
                )

            if 0 not in recommended_locks and pri_missing:
                tree.append(
                    {
                        "tag": "1槽",
                        "condition": f"若仅 1 槽出 {pri_missing[0]['attr_short']} 白字 (<T12)",
                        "action": "留待收尾再取或 T12+ 再锁，防锁死 1 槽",
                        "type": "pivot",
                    }
                )
            else:
                tree.append(
                    {
                        "tag": "副池",
                        "condition": "若后槽出现暴击/暴伤等通用强词条",
                        "action": "视本件锁位富余与否决定转洗他件",
                        "type": "pivot",
                    }
                )

            tree.append(
                {
                    "tag": "未中",
                    "condition": "若全为无关杂词条或少于现有有效条数",
                    "action": "【维持原效果】不退步，继续洗",
                    "type": "retry",
                }
            )

        return tree[:3]
