"""
Global 4-Piece Target Allocation, Aggregate-Sum Deficit Conversion, and Floor-Safety Analysis.
"""

from typing import Any, Dict, List, Optional, Set, Tuple

from .constants import (
    ATTRIBUTE_NAMES_CN,
    ATTRIBUTE_PRIORITIES,
    ATTRIBUTE_SHORT_CN,
    ATTRIBUTE_WEIGHTS,
    PIECES,
    PIECE_NAMES_CN,
    TIER_VALUES,
    min_tier_for_value,
)


MAX_GLOBAL_ALLOC_CANDIDATES = 48


class TargetAllocatorMixin:
    """Global stats aggregation, target allocation across 4 pieces, and dynamic deficit conversion."""

    def _count_piece_secondary(self, gear: Any, min_tier: int = 1) -> int:
        return sum(
            1 for l in gear.lines
            if l.attribute and l.attribute in self.secondary_attrs and l.attribute not in self.target_counts and l.tier >= min_tier
        )

    def get_global_stats(self) -> Dict[str, Any]:
        """Calculate current satisfied line counts, percentage sums, and global target sum deficits."""
        counts: Dict[str, int] = {k: 0 for k in self.target_counts}
        sums: Dict[str, float] = {k: 0.0 for k in self.target_counts}
        for gear in self.gear_set.values():
            for line in gear.lines:
                if line.attribute and line.attribute in self.target_counts:
                    if line.tier >= self.min_tiers.get(line.attribute, 11):
                        counts[line.attribute] += 1
                    sums[line.attribute] += line.value

        target_sums, sum_deficits, count_deficits, satisfied_by_sum = {}, {}, {}, {}
        for attr, req_cnt in self.target_counts.items():
            t_val = TIER_VALUES.get(attr, [0.0] * 15)[self.min_tiers.get(attr, 11) - 1]
            t_sum = round(req_cnt * t_val, 2)
            target_sums[attr] = t_sum
            curr_sum = round(sums.get(attr, 0.0), 2)
            is_sat = curr_sum >= t_sum - 1e-4
            satisfied_by_sum[attr] = is_sat
            sum_deficits[attr] = max(0.0, round(t_sum - curr_sum, 2)) if not is_sat else 0.0
            count_deficits[attr] = 0 if is_sat else max(0, req_cnt - counts.get(attr, 0))

        is_primary_satisfied = all(satisfied_by_sum.values()) if satisfied_by_sum else True
        sec_counts: Dict[str, int] = {k: 0 for k in self.secondary_attrs}
        present_sec_counts: Dict[str, int] = {k: 0 for k in self.secondary_attrs}
        total_sec_count, present_sec_count, sec_items = 0, 0, []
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
                        sec_items.append({
                            "piece": piece_name, "piece_name": PIECE_NAMES_CN.get(piece_name, piece_name),
                            "slot": s_idx + 1, "attr": line.attribute,
                            "attr_short": ATTRIBUTE_SHORT_CN.get(line.attribute, line.attribute),
                            "tier": line.tier, "met": is_met,
                        })

        sec_slots_remaining = max(0, self.secondary_capacity - present_sec_count) if self.is_secondary_enabled else 0
        sec_upgrade_needed = max(0, min(self.secondary_capacity, present_sec_count) - total_sec_count) if self.is_secondary_enabled else 0
        sec_satisfied = (total_sec_count >= self.secondary_capacity) if self.is_secondary_enabled else True
        is_all_satisfied = (is_primary_satisfied and sec_satisfied) if self.target_counts else False

        return {
            "current_counts": counts, "target_counts": self.target_counts, "target_tiers": self.min_tiers,
            "target_sums": target_sums, "total_sums": {k: round(v, 2) for k, v in sums.items()},
            "sum_deficits": sum_deficits, "deficits": count_deficits,
            "satisfied_by_sum": satisfied_by_sum, "is_primary_satisfied": is_primary_satisfied,
            "secondary_attrs": self.secondary_attrs, "secondary_min_tier": self.secondary_min_tier,
            "is_secondary_enabled": self.is_secondary_enabled, "secondary_capacity": self.secondary_capacity,
            "secondary_counts": sec_counts, "total_secondary_count": total_sec_count,
            "present_secondary_counts": present_sec_counts, "present_secondary_count": present_sec_count,
            "secondary_items": sec_items, "secondary_slots_remaining": sec_slots_remaining,
            "secondary_upgrade_needed": sec_upgrade_needed, "secondary_satisfied": sec_satisfied,
            "is_all_satisfied": is_all_satisfied,
        }

    def _get_attr_urgencies(self, global_stats: Dict[str, Any]) -> Dict[str, float]:
        """Compute urgency weights per primary target attribute based on global satisfaction."""
        satisfied_by_sum = global_stats.get("satisfied_by_sum", {})
        return {
            attr: (0.85 if satisfied_by_sum.get(attr, False) else (1.15 if ATTRIBUTE_WEIGHTS.get(attr, 12) == 10 else 1.05))
            for attr in self.target_counts
        }

    def allocate_targets_to_pieces(self, global_stats: Optional[Dict[str, Any]] = None) -> Dict[str, Dict[str, int]]:
        """Allocate required target lines across the 4 pieces with non-12 capacity gating."""
        if global_stats is None:
            global_stats = self.get_global_stats()
        satisfied_by_sum = global_stats.get("satisfied_by_sum", {})
        is_primary_satisfied = global_stats.get("is_primary_satisfied", False)

        piece_targets: Dict[str, Dict[str, int]] = {p: {} for p in PIECES}
        total_primary = min(12, sum(self.target_counts.values()))

        for p in PIECES:
            for line in self.gear_set[p].lines:
                if line.attribute and line.attribute in self.target_counts and len(piece_targets[p]) < 3:
                    piece_targets[p][line.attribute] = self.min_tiers.get(line.attribute, 11)

        if self.is_secondary_enabled:
            for p in PIECES:
                for line in self.gear_set[p].lines:
                    if line.attribute and line.attribute in self.secondary_attrs and line.tier >= self.secondary_min_tier:
                        if len(piece_targets[p]) < 3 and line.attribute not in piece_targets[p]:
                            piece_targets[p][line.attribute] = self.secondary_min_tier

        remaining_needed = {
            attr: 0 if satisfied_by_sum.get(attr, False) else max(0, count - sum(1 for p in PIECES if attr in piece_targets[p]))
            for attr, count in self.target_counts.items()
        }

        piece_capacity: Dict[str, int] = {}
        for p in PIECES:
            claimed = len(piece_targets[p])
            piece_capacity[p] = max(claimed, 2) if total_primary <= 8 else (claimed if (total_primary < 12 and claimed >= 2) else 3)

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

        def _eviction_key(p_key: str, ex_attr: str):
            matching = [(idx, l) for idx, l in enumerate(self.gear_set[p_key].lines) if l.attribute == ex_attr]
            return (
                1 if any(l.lock_type == "module" for _, l in matching) else 0,
                1 if matching else 0,
                max((idx for idx, _ in matching), default=-1),
                max((l.tier for _, l in matching), default=0),
                ATTRIBUTE_PRIORITIES.get(ex_attr, 10),
                PIECES.index(p_key),
                ex_attr,
            )

        for attr, count in remaining_needed.items():
            min_t = self.min_tiers.get(attr, 11)
            for _ in range(count):
                candidates = [
                    ((len(piece_targets[p]), sum(1 for l in self.gear_set[p].lines if l.attribute and l.attribute in self.target_counts), PIECES.index(p)), p)
                    for p in PIECES if attr not in piece_targets[p] and len(piece_targets[p]) < piece_capacity[p]
                ]
                if candidates:
                    candidates.sort(key=lambda item: item[0])
                    piece_targets[candidates[0][1]][attr] = min_t
                    continue

                fallback = [p for p in PIECES if attr not in piece_targets[p] and len(piece_targets[p]) < 3]
                if fallback:
                    fallback.sort(key=lambda p: len(piece_targets[p]))
                    piece_targets[fallback[0]][attr] = min_t
                    continue

                tier1 = [
                    (_eviction_key(p, ex_attr), p, ex_attr)
                    for p in PIECES if attr not in piece_targets[p]
                    for ex_attr in list(piece_targets[p].keys())
                    if ex_attr in self.target_counts and sum(1 for q in PIECES if ex_attr in piece_targets[q]) > self.target_counts[ex_attr]
                ]
                if tier1:
                    tier1.sort(key=lambda item: item[0])
                    _, ev_p, ev_attr = tier1[0]
                    del piece_targets[ev_p][ev_attr]
                    piece_targets[ev_p][attr] = min_t
                    continue

                tier2 = []
                for p in PIECES:
                    if attr in piece_targets[p]:
                        continue
                    s3 = self.gear_set[p].lines[2] if len(self.gear_set[p].lines) > 2 else None
                    for sec_attr in list(piece_targets[p].keys()):
                        if sec_attr not in self.secondary_attrs or sec_attr in self.target_counts:
                            continue
                        is_prot = bool(s3 is not None and s3.attribute == sec_attr and (s3.lock_type == "module" or s3.tier >= self.secondary_min_tier))
                        if not is_prot:
                            tier2.append((_eviction_key(p, sec_attr), p, sec_attr))
                if tier2:
                    tier2.sort(key=lambda item: item[0])
                    _, ev_p, ev_sec = tier2[0]
                    del piece_targets[ev_p][ev_sec]
                    piece_targets[ev_p][attr] = min_t
                    continue

                tier3 = [
                    ((_eviction_key(p, move_attr), len(piece_targets[q]), PIECES.index(q)), p, move_attr, q)
                    for p in PIECES if attr not in piece_targets[p]
                    for move_attr in list(piece_targets[p].keys()) if move_attr in self.target_counts
                    for q in PIECES if len(piece_targets[q]) < 3 and move_attr not in piece_targets[q]
                ]
                if tier3:
                    tier3.sort(key=lambda item: item[0])
                    _, sw_p, move_attr, sw_q = tier3[0]
                    piece_targets[sw_q][move_attr] = piece_targets[sw_p].pop(move_attr)
                    piece_targets[sw_p][attr] = min_t
                    continue

                tier4 = [
                    (_eviction_key(p, sec_attr), p, sec_attr)
                    for p in PIECES if attr not in piece_targets[p]
                    for sec_attr in list(piece_targets[p].keys())
                    if sec_attr in self.secondary_attrs and sec_attr not in self.target_counts
                ]
                if tier4:
                    tier4.sort(key=lambda item: item[0])
                    _, ev_p, ev_sec = tier4[0]
                    del piece_targets[ev_p][ev_sec]
                    piece_targets[ev_p][attr] = min_t

        # Prune over-claimed primary attributes ONLY when > target_cnt pieces are pushed to
        # 3-target incomplete grinds (preserving 2-target existing lines such as boots ele).
        for attr, target_cnt in self.target_counts.items():
            three_line_owners = [
                p for p in PIECES
                if attr in piece_targets[p] and len(piece_targets[p]) >= 3
            ]
            while len(three_line_owners) > target_cnt:
                prune_candidates = [
                    (_eviction_key(p, attr), p)
                    for p in three_line_owners
                    if not set(piece_targets[p].keys()).issubset(
                        {l.attribute for l in self.gear_set[p].lines if l.attribute}
                    )
                ]
                if not prune_candidates:
                    break
                prune_candidates.sort(key=lambda item: item[0])
                _, worst_p = prune_candidates[0]
                del piece_targets[worst_p][attr]
                three_line_owners.remove(worst_p)

        if is_primary_satisfied and self.is_secondary_enabled:
            rem_sec = max(0, self.secondary_capacity - global_stats.get("total_secondary_count", 0))
            for p in PIECES:
                if rem_sec <= 0:
                    break
                if len(piece_targets[p]) < 3:
                    for sec_attr in self.secondary_attrs:
                        if sec_attr not in piece_targets[p] and len(piece_targets[p]) < 3:
                            piece_targets[p][sec_attr] = self.secondary_min_tier
                            rem_sec -= 1
                            break

        return piece_targets

    def compute_effective_piece_targets(
        self,
        piece_targets: Dict[str, Dict[str, int]],
        global_stats: Dict[str, Any],
    ) -> Tuple[Dict[str, Dict[str, int]], Dict[str, List[Dict[str, Any]]], Dict[str, int]]:
        """Compute dynamic remaining percentage & minimum Tier per piece given global target_sums."""
        effective_tiers: Dict[str, Dict[str, int]] = {p: {} for p in PIECES}
        target_details: Dict[str, List[Dict[str, Any]]] = {p: [] for p in PIECES}
        secondary_needed_by_piece: Dict[str, int] = {p: 0 for p in PIECES}

        total_sums = global_stats.get("total_sums", {})
        target_sums = global_stats.get("target_sums", {})
        satisfied_by_sum = global_stats.get("satisfied_by_sum", {})
        is_primary_satisfied = global_stats.get("is_primary_satisfied", False)
        rem_sec_global = max(0, self.secondary_capacity - global_stats.get("total_secondary_count", 0)) if self.is_secondary_enabled else 0

        for p in PIECES:
            gear = self.gear_set[p]
            pri_targets_on_p: Dict[str, int] = {}
            sec_assigned_on_p: List[str] = []

            for attr, base_t in piece_targets[p].items():
                if attr in self.secondary_attrs and attr not in self.target_counts:
                    sec_assigned_on_p.append(attr)
                    continue

                t_sum, glob_sum = target_sums.get(attr, 0.0), total_sums.get(attr, 0.0)
                base_val = TIER_VALUES.get(attr, [0.0] * 15)[base_t - 1]
                matching = [l for l in gear.lines if l.attribute == attr]
                curr_val = round(sum(l.value for l in matching), 2)
                curr_tier = max((l.tier for l in matching), default=0)

                if satisfied_by_sum.get(attr, False):
                    if matching:
                        exact_rem_needed = max(0.0, round(t_sum - round(glob_sum - curr_val, 2), 2))
                        eff_val_needed = round(min(base_val, exact_rem_needed), 2)
                        eff_t = min_tier_for_value(attr, eff_val_needed) if eff_val_needed > 1e-4 else 1
                    else:
                        eff_t = base_t
                    eff_val, status = 0.0, "satisfied"
                else:
                    exact_rem = max(0.0, round(t_sum - round(glob_sum - curr_val, 2), 2))
                    eff_val = round(min(base_val, exact_rem), 2)
                    eff_t = min_tier_for_value(attr, eff_val) if eff_val > 0 else 1
                    status = ("satisfied" if (curr_tier >= eff_t or curr_val >= eff_val - 1e-4) else "upgrade") if matching else "missing"

                pri_targets_on_p[attr] = eff_t
                effective_tiers[p][attr] = eff_t
                target_details[p].append({
                    "attr": attr, "attr_short": ATTRIBUTE_SHORT_CN.get(attr, attr), "attr_name": ATTRIBUTE_NAMES_CN.get(attr, attr),
                    "min_tier": eff_t, "base_min_tier": base_t, "min_value": eff_val, "base_min_value": base_val,
                    "current_tier": curr_tier, "current_value": curr_val, "status": status,
                    "is_secondary": False, "is_reduced_by_sum": (eff_t < base_t and eff_val > 0),
                })

            if self.is_secondary_enabled:
                present_sec_met = self._count_piece_secondary(gear, self.secondary_min_tier)
                present_sec_any = self._count_piece_secondary(gear, 1)
                need_sec_cnt = 0
                if is_primary_satisfied and rem_sec_global > 0 and len(pri_targets_on_p) < 3:
                    room = 3 - len(pri_targets_on_p)
                    max_sec_on_piece = min(room, len(self.secondary_attrs))
                    if present_sec_any > present_sec_met:
                        need_sec_cnt = min(max_sec_on_piece, present_sec_any)
                    else:
                        need_sec_cnt = min(max_sec_on_piece, max(len(sec_assigned_on_p), present_sec_met + 1))
                elif (
                    not is_primary_satisfied and len(pri_targets_on_p) <= 2
                    and any(
                        l.attribute and l.attribute in self.secondary_attrs
                        and l.attribute not in self.target_counts and l.tier >= self.secondary_min_tier
                        for l in gear.lines
                    )
                ):
                    # D.12a: protect met secondary on ANY slot (1/2/3), aligned with allocate_targets_to_pieces claiming any-slot secondaries
                    need_sec_cnt = 1

                secondary_needed_by_piece[p] = need_sec_cnt
                if need_sec_cnt > 0:
                    sec_names = "/".join(ATTRIBUTE_SHORT_CN.get(a, a) for a in self.secondary_attrs[:3])
                    matching_sec = [l for l in gear.lines if l.attribute in self.secondary_attrs and l.attribute not in self.target_counts]
                    best_sec = max(matching_sec, key=lambda x: x.tier, default=None)
                    # D.12b: min_value follows the held best secondary's attribute (fallback to first secondary attr when none held)
                    sec_min_v = TIER_VALUES.get(best_sec.attribute if best_sec else self.secondary_attrs[0], [0.0] * 15)[self.secondary_min_tier - 1]
                    sec_status = "satisfied" if present_sec_met >= need_sec_cnt else ("upgrade" if present_sec_any >= need_sec_cnt else "missing")
                    target_details[p].append({
                        "attr": "secondary_pool", "attr_short": f"副({sec_names})", "attr_name": f"副词条池 ({sec_names})",
                        "min_tier": self.secondary_min_tier, "base_min_tier": self.secondary_min_tier,
                        "min_value": sec_min_v, "base_min_value": sec_min_v,
                        "current_tier": best_sec.tier if best_sec else 0, "current_value": best_sec.value if best_sec else 0.0,
                        "status": sec_status, "is_secondary": True, "is_reduced_by_sum": False,
                    })

        if self.is_secondary_enabled and is_primary_satisfied and rem_sec_global > 0:
            sec_candidates, already_met_map, delta_map = [], {}, {}
            for p in PIECES:
                gear = self.gear_set[p]
                room_p = max(0, 3 - len(effective_tiers[p]))
                present_met_p = self._count_piece_secondary(gear, self.secondary_min_tier)
                present_any_p = self._count_piece_secondary(gear, 1)
                already_met = min(room_p, present_met_p)
                already_met_map[p] = already_met
                delta = max(0, secondary_needed_by_piece[p] - already_met)
                delta_map[p] = delta
                if delta > 0:
                    has_unmet = 1 if present_any_p > present_met_p else 0
                    has_assigned = 1 if any(a in self.secondary_attrs and a not in self.target_counts for a in piece_targets.get(p, {})) else 0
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
                            target_details[p] = [d for d in target_details[p] if not d.get("is_secondary")]

        return effective_tiers, target_details, secondary_needed_by_piece

    def compute_floor_safe_attrs(
        self, piece_targets: Dict[str, Dict[str, int]], global_stats: Dict[str, Any]
    ) -> Dict[str, Set[str]]:
        """Identify primary attributes per piece whose global target stays satisfied even at Tier 1."""
        total_sums = global_stats.get("total_sums", {})
        target_sums = global_stats.get("target_sums", {})
        satisfied_by_sum = global_stats.get("satisfied_by_sum", {})
        floor_safe: Dict[str, Set[str]] = {p: set() for p in PIECES}

        for p in PIECES:
            gear = self.gear_set[p]
            for attr in piece_targets.get(p, {}):
                if (attr in self.secondary_attrs and attr not in self.target_counts) or not satisfied_by_sum.get(attr, False):
                    continue
                curr_val = round(sum(l.value for l in gear.lines if l.attribute == attr), 2)
                other_sum = round(total_sums.get(attr, 0.0) - curr_val, 2)
                floor_val = TIER_VALUES.get(attr, [0.0] * 15)[0]
                if other_sum + floor_val >= target_sums.get(attr, 0.0) - 1e-4:
                    floor_safe[p].add(attr)
        return floor_safe

    def compute_floor_required_tiers(
        self, piece_targets: Dict[str, Dict[str, int]], global_stats: Dict[str, Any]
    ) -> Dict[str, Dict[str, int]]:
        """Compute minimum retention tier per primary attribute on each piece so global sum stays satisfied if unlocked."""
        total_sums = global_stats.get("total_sums", {})
        target_sums = global_stats.get("target_sums", {})
        satisfied_by_sum = global_stats.get("satisfied_by_sum", {})
        floor_req: Dict[str, Dict[str, int]] = {p: {} for p in PIECES}

        for p in PIECES:
            gear = self.gear_set[p]
            for attr in piece_targets.get(p, {}):
                if (attr in self.secondary_attrs and attr not in self.target_counts) or not satisfied_by_sum.get(attr, False):
                    continue
                curr_val = round(sum(l.value for l in gear.lines if l.attribute == attr), 2)
                other_sum = round(total_sums.get(attr, 0.0) - curr_val, 2)
                exact_needed = max(0.0, round(target_sums.get(attr, 0.0) - other_sum, 2))
                req_t = min_tier_for_value(attr, exact_needed) if exact_needed > 1e-4 else 1
                floor_req[p][attr] = req_t
        return floor_req

    def _project_global_stats_for_allocation(
        self,
        piece_targets: Dict[str, Dict[str, int]],
        global_stats: Dict[str, Any],
        baseline_targets: Optional[Dict[str, Dict[str, int]]] = None,
    ) -> Dict[str, Any]:
        """
        Project global attribute sums & deficits symmetrically for baseline and candidate allocations.
        Subtracts line.value for primary attributes on a piece when unassigned AND either:
        - relocated off a donor piece relative to baseline_targets, or
        - the piece is assigned 3 primary targets (pigeonhole impossibility on 3-slot gear).
        """
        proj_total_sums = dict(global_stats.get("total_sums", {}))
        target_sums = dict(global_stats.get("target_sums", {}))
        changed = False

        for p in PIECES:
            gear = self.gear_set[p]
            cand_pri = {a for a in piece_targets.get(p, {}) if a in self.target_counts}
            base_pri = {a for a in (baseline_targets.get(p, {}) if baseline_targets is not None else {}) if a in self.target_counts}
            present_attrs_p = {l.attribute for l in gear.lines if l.attribute}
            will_change_effects = not cand_pri.issubset(present_attrs_p)
            is_three_pri = len(cand_pri) >= 3
            for slot_idx, line in enumerate(gear.lines):
                attr = line.attribute
                if not attr or attr not in self.target_counts:
                    continue
                if attr not in cand_pri:
                    is_relocated = baseline_targets is not None and attr in base_pri
                    if is_relocated or is_three_pri:
                        proj_total_sums[attr] = round(max(0.0, proj_total_sums.get(attr, 0.0) - line.value), 2)
                        changed = True
                elif will_change_effects and slot_idx == 0 and line.lock_type != "module" and line.tier < 12:
                    proj_total_sums[attr] = round(max(0.0, proj_total_sums.get(attr, 0.0) - line.value), 2)
                    changed = True

        if not changed:
            return global_stats

        proj_satisfied_by_sum: Dict[str, bool] = {}
        proj_sum_deficits: Dict[str, float] = {}
        for attr, t_sum in target_sums.items():
            curr = round(proj_total_sums.get(attr, 0.0), 2)
            is_sat = curr >= t_sum - 1e-4
            proj_satisfied_by_sum[attr] = is_sat
            proj_sum_deficits[attr] = max(0.0, round(t_sum - curr, 2)) if not is_sat else 0.0

        proj = dict(global_stats)
        proj["total_sums"] = proj_total_sums
        proj["satisfied_by_sum"] = proj_satisfied_by_sum
        proj["sum_deficits"] = proj_sum_deficits
        proj["is_primary_satisfied"] = all(proj_satisfied_by_sum.values()) if proj_satisfied_by_sum else True
        return proj

    @staticmethod
    def _allocation_primary_sig(piece_targets: Dict[str, Dict[str, int]], target_counts: Dict[str, int]) -> str:
        return "|".join(
            f"{p}:{','.join(sorted(a for a in piece_targets.get(p, {}) if a in target_counts))}"
            for p in PIECES
        )

    def _generate_global_allocation_candidates(
        self,
        baseline_targets: Dict[str, Dict[str, int]],
        global_stats: Dict[str, Any],
        baseline_satisfied_pieces: Set[str],
    ) -> List[Dict[str, Dict[str, int]]]:
        """
        Generate up to MAX_GLOBAL_ALLOC_CANDIDATES legal cross-piece target allocations
        by reassigning primary targets whose required global count is < 4 while keeping
        already-graduated pieces intact.
        """
        if global_stats.get("is_primary_satisfied"):
            return []

        movable_attrs = [a for a, c in self.target_counts.items() if 1 <= c < 4]
        if not movable_attrs:
            return []

        baseline_sig = self._allocation_primary_sig(baseline_targets, self.target_counts)
        fixed_pri: Dict[str, Set[str]] = {
            p: {a for a in baseline_targets.get(p, {}) if a in self.target_counts and self.target_counts[a] >= 4}
            for p in PIECES
        }
        baseline_sec: Dict[str, Dict[str, int]] = {
            p: {
                a: t for a, t in baseline_targets.get(p, {}).items()
                if a in self.secondary_attrs and a not in self.target_counts
            }
            for p in PIECES
        }

        attr_subset_options: Dict[str, List[Tuple[str, ...]]] = {}
        for attr in movable_attrs:
            req_c = self.target_counts[attr]
            baseline_owners = {p for p in PIECES if attr in baseline_targets.get(p, {})}
            pinned = [
                p for p in PIECES
                if attr in baseline_targets.get(p, {}) and (
                    p in baseline_satisfied_pieces
                    or any(
                        l.attribute == attr and l.tier >= 12
                        for l in self.gear_set[p].lines
                    )
                )
            ]
            if len(pinned) >= req_c:
                attr_subset_options[attr] = [tuple(pinned)]
                continue

            pinned_set = set(pinned)
            need_extra = req_c - len(pinned)
            free_pool = [p for p in PIECES if p not in pinned_set]

            raw_subsets: List[Tuple[Tuple[int, ...], Tuple[str, ...]]] = []

            def _comb(start: int, cur: List[str]) -> None:
                if len(cur) == need_extra:
                    chosen = tuple(p for p in PIECES if p in pinned_set or p in cur)
                    overlap = sum(1 for p in chosen if p in baseline_owners)
                    phys_has = sum(
                        1 for p in chosen
                        if any(l.attribute == attr for l in self.gear_set[p].lines)
                    )
                    open_slot_score = sum(
                        (2 if not self.gear_set[p].lines[1].attribute else 0)
                        + (1 if not self.gear_set[p].lines[2].attribute else 0)
                        for p in chosen
                    )
                    idx_tuple = tuple(PIECES.index(p) for p in chosen)
                    raw_subsets.append(((-overlap, -phys_has, -open_slot_score, idx_tuple), chosen))
                    return
                for i in range(start, len(free_pool)):
                    cur.append(free_pool[i])
                    _comb(i + 1, cur)
                    cur.pop()

            _comb(0, [])
            raw_subsets.sort(key=lambda item: item[0])
            attr_subset_options[attr] = [chosen for _, chosen in raw_subsets]

        movable_attrs.sort(key=lambda a: (len(attr_subset_options[a]), PIECES.index(next(iter(attr_subset_options[a][0]), "head")), a))

        seen_sigs: Set[str] = {baseline_sig}
        candidates: List[Dict[str, Dict[str, int]]] = []
        loads = {p: len(fixed_pri[p]) for p in PIECES}
        assigned_sets = {p: set(fixed_pri[p]) for p in PIECES}

        def _backtrack(idx: int) -> None:
            if len(candidates) >= MAX_GLOBAL_ALLOC_CANDIDATES:
                return
            if idx == len(movable_attrs):
                sig = "|".join(f"{p}:{','.join(sorted(assigned_sets[p]))}" for p in PIECES)
                if sig in seen_sigs:
                    return
                seen_sigs.add(sig)
                alloc: Dict[str, Dict[str, int]] = {}
                for p in PIECES:
                    p_dict = {a: self.min_tiers.get(a, 11) for a in sorted(assigned_sets[p])}
                    if self.is_secondary_enabled and len(p_dict) < 3:
                        for sec_a, sec_t in baseline_sec[p].items():
                            if sec_a not in p_dict and len(p_dict) < 3:
                                p_dict[sec_a] = sec_t
                    alloc[p] = p_dict
                candidates.append(alloc)
                return

            attr = movable_attrs[idx]
            for subset in attr_subset_options[attr]:
                if len(candidates) >= MAX_GLOBAL_ALLOC_CANDIDATES:
                    return
                if any(loads[p] >= 3 for p in subset):
                    continue
                for p in subset:
                    loads[p] += 1
                    assigned_sets[p].add(attr)
                _backtrack(idx + 1)
                for p in subset:
                    assigned_sets[p].remove(attr)
                    loads[p] -= 1

        _backtrack(0)
        return candidates
