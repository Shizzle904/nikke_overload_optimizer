"""
Global 4-Piece Overload Gear Optimizer.
Orchestrates target decomposition across Head, Torso, Arms, and Legs,
and computes the globally optimal next-best action, locking advice,
cost expectations, and If-Then decision trees.
"""

from typing import Dict, List, Any, Optional, Tuple, Set
from .constants import (
    PIECES,
    PIECE_NAMES_CN,
    ATTRIBUTE_NAMES_CN,
    ATTRIBUTE_SHORT_CN,
    TIER_VALUES,
    REROLL_MODULE_COST,
    CUSTOM_LOCK_KEY_COST,
    CUSTOM_MODULE_PERM_LOCK_COST,
    ATTRIBUTE_PRIORITIES,
    SLOT_POSITION_VALUES,
    get_tier_color_type
)
from .mechanics import GearState, LineState
from .mdp_solver import SingleGearDPSolver

class OverloadOptimizer:
    def __init__(
        self,
        gear_set: Dict[str, GearState],
        target_counts: Dict[str, int],
        min_tiers: Optional[Dict[str, int]] = None,
        lock_mode: str = "key",  # "key" or "module"
        strategy_mode: str = "speed",  # "speed" (速成达标) or "ceiling" (极限上限)
        secondary_attrs: Optional[List[str]] = None,
        secondary_min_tier: int = 11
    ):
        """
        gear_set: Dict mapping 'head', 'torso', 'arms', 'legs' to GearState
        target_counts: Dict mapping attribute_key to required count (1 to 4)
                       e.g. {'elemental_damage': 4, 'atk': 4, 'max_ammo': 3}
        min_tiers: Dict mapping attribute_key to required minimum tier (1 to 15, default 11)
        lock_mode: "key" (一次性钥匙锁) or "module" (模块永久锁)
        strategy_mode: "speed" (理论最快达成) or "ceiling" (极限上限·越后越优)
        secondary_attrs: Optional list of acceptable secondary attributes (e.g. ['crit_damage', 'crit_rate'])
        secondary_min_tier: Minimum tier required for secondary attributes (default 11)
        """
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

        self.min_tiers = min_tiers or {}
        for k in self.target_counts:
            if k not in self.min_tiers:
                self.min_tiers[k] = 11  # Default to T11

        self.lock_mode = lock_mode
        self.strategy_mode = strategy_mode

        # Secondary attributes configuration: only active when total primary targets < 12
        total_primary = sum(self.target_counts.values())
        cleaned_sec = [a for a in (secondary_attrs or []) if a in ATTRIBUTE_NAMES_CN and a not in self.target_counts]
        self.secondary_attrs: List[str] = cleaned_sec
        self.secondary_min_tier: int = secondary_min_tier
        self.is_secondary_enabled: bool = (total_primary < 12 and len(self.secondary_attrs) > 0)
        self.secondary_capacity: int = max(0, 12 - total_primary) if self.is_secondary_enabled else 0

    def get_global_stats(self) -> Dict[str, Any]:
        """
        Calculates current satisfied line counts, total percentage sums,
        and aggregate target sum requirements across all 4 pieces.
        Graduation condition: total_sums[attr] >= target_sums[attr] (aggregate threshold).
        Also monitors secondary attribute counts if enabled.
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
            is_sat = (curr_sum >= t_sum - 1e-4)
            satisfied_by_sum[attr] = is_sat

            s_def = max(0.0, round(t_sum - curr_sum, 2)) if not is_sat else 0.0
            sum_deficits[attr] = s_def

            curr_cnt = counts.get(attr, 0)
            if is_sat:
                count_deficits[attr] = 0
            else:
                count_deficits[attr] = max(0, req_cnt - curr_cnt)

        is_primary_satisfied = all(satisfied_by_sum.values()) if satisfied_by_sum else True

        # Secondary attribute statistics
        sec_counts: Dict[str, int] = {k: 0 for k in self.secondary_attrs}
        total_sec_count = 0
        if self.is_secondary_enabled:
            for piece_name, gear in self.gear_set.items():
                for line in gear.lines:
                    if line.attribute and line.attribute in self.secondary_attrs:
                        if line.tier >= self.secondary_min_tier:
                            sec_counts[line.attribute] = sec_counts.get(line.attribute, 0) + 1
                            total_sec_count += 1

        sec_satisfied = (total_sec_count >= self.secondary_capacity) if self.is_secondary_enabled else True
        is_all_satisfied = is_primary_satisfied and sec_satisfied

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
            "secondary_satisfied": sec_satisfied,
            "is_all_satisfied": is_all_satisfied
        }

    def allocate_targets_to_pieces(self) -> Dict[str, Dict[str, int]]:
        """
        Allocates required target lines across the 4 pieces.
        Since each piece can hold at most 1 of each attribute type:
        1. Existing target attributes on RARE slots (Slot 3: 30%, Slot 2: 50%)
           are given highest binding priority to prevent washing them away.
        2. In non-12-line setups (total_targets < 12), pieces that already achieved
           2 solid target lines are capped at 2 targets (graduated),
           preventing unnecessary 3-slot fishing while unfinished pieces exist.
        3. If secondary attributes are enabled and piece has capacity, existing secondary
           attributes on rare slots are bound to protect them from being washed away.
        4. If primary targets are all satisfied and secondary capacity remains,
           assigns secondary filler targets to guide rolling open slots.
        """
        global_stats = self.get_global_stats()
        satisfied_by_sum = global_stats.get("satisfied_by_sum", {})
        is_primary_satisfied = global_stats.get("is_primary_satisfied", False)

        piece_targets: Dict[str, Dict[str, int]] = {p: {} for p in PIECES}
        total_primary = min(12, sum(self.target_counts.values()))

        # Step 1: Retain all existing primary target attributes present on pieces
        for p in PIECES:
            gear = self.gear_set[p]
            for line in gear.lines:
                if line.attribute and line.attribute in self.target_counts:
                    min_t = self.min_tiers.get(line.attribute, 11)
                    if len(piece_targets[p]) < 3:
                        piece_targets[p][line.attribute] = min_t

        # Step 1.5: Retain existing secondary attributes on rare slots if secondary is enabled
        if self.is_secondary_enabled:
            for p in PIECES:
                gear = self.gear_set[p]
                for idx, line in enumerate(gear.lines):
                    if line.attribute and line.attribute in self.secondary_attrs and line.tier >= self.secondary_min_tier:
                        # Prioritize protecting Slot 3 (30%) and Slot 2 (50%)
                        if len(piece_targets[p]) < 3 and line.attribute not in piece_targets[p]:
                            piece_targets[p][line.attribute] = self.secondary_min_tier

        # Step 2: Calculate remaining needed deficits for primary targets
        remaining_needed = {}
        for attr, count in self.target_counts.items():
            if satisfied_by_sum.get(attr, False):
                remaining_needed[attr] = 0
            else:
                present = sum(1 for p in PIECES if attr in piece_targets[p])
                remaining_needed[attr] = max(0, count - present)

        # Step 3: Determine piece capacities (guarded against infinite while loop)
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
        for attr, count in remaining_needed.items():
            min_t = self.min_tiers.get(attr, 11)
            for _ in range(count):
                candidates = []
                for p in PIECES:
                    if attr in piece_targets[p] or len(piece_targets[p]) >= piece_capacity[p]:
                        continue
                    load = len(piece_targets[p])
                    present_cnt = sum(1 for l in self.gear_set[p].lines if l.attribute and l.attribute in self.target_counts)
                    sort_key = (load, present_cnt)
                    candidates.append((sort_key, p))

                if candidates:
                    candidates.sort()
                    best_p = candidates[0][1]
                    piece_targets[best_p][attr] = min_t
                else:
                    fallback = [p for p in PIECES if attr not in piece_targets[p] and len(piece_targets[p]) < 3]
                    if fallback:
                        fallback.sort(key=lambda p: len(piece_targets[p]))
                        piece_targets[fallback[0]][attr] = min_t

        # Step 5: Secondary Filling Phase (when primary targets are all satisfied)
        if is_primary_satisfied and self.is_secondary_enabled:
            # Pieces that have fewer than 3 targets can take secondary attributes
            for p in PIECES:
                if len(piece_targets[p]) < 3:
                    for sec_attr in self.secondary_attrs:
                        if sec_attr not in piece_targets[p] and len(piece_targets[p]) < 3:
                            piece_targets[p][sec_attr] = self.secondary_min_tier

        return piece_targets

    def compute_ceiling_analysis(self) -> Dict[str, Any]:
        """
        Evaluates the long-term god-tier potential (Ceiling) of all 4 pieces.
        Evaluates slot positioning: Slot 3 (30%) > Slot 2 (50%) > Slot 1 (100%).
        Identifies slot inversions (e.g. mediocre T11 Elemental in Slot 1 while Slot 3 is empty).
        """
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
                    slot_insights.append({
                        "slot": s_idx,
                        "slot_name": s_name,
                        "text": desc,
                        "status": "empty"
                    })
                    continue

                prio = ATTRIBUTE_PRIORITIES.get(line.attribute, 10)
                tier_mult = 1.0 + (line.tier - 11) * 0.15  # T11=1.0, T15=1.6
                line_score = s_mult * prio * max(0.5, tier_mult)
                score += line_score

                attr_short = ATTRIBUTE_SHORT_CN.get(line.attribute, line.attribute)

                if s_idx == 2:
                    if prio >= 60:
                        slot_insights.append({
                            "slot": s_idx,
                            "slot_name": s_name,
                            "text": f"{s_name} ({s_chance}): {attr_short} T{line.tier} 🏆 极品后置 (必锁)",
                            "status": "god_tier"
                        })
                    else:
                        slot_insights.append({
                            "slot": s_idx,
                            "slot_name": s_name,
                            "text": f"{s_name} ({s_chance}): {attr_short} T{line.tier}",
                            "status": "good"
                        })
                elif s_idx == 1:
                    if prio >= 60:
                        slot_insights.append({
                            "slot": s_idx,
                            "slot_name": s_name,
                            "text": f"{s_name} ({s_chance}): {attr_short} T{line.tier} 💎 优良可用",
                            "status": "good"
                        })
                    else:
                        slot_insights.append({
                            "slot": s_idx,
                            "slot_name": s_name,
                            "text": f"{s_name} ({s_chance}): {attr_short} T{line.tier}",
                            "status": "normal"
                        })
                else:  # s_idx == 0
                    if prio >= 60 and line.tier < 12:
                        has_inversion_warning = True
                        slot_insights.append({
                            "slot": s_idx,
                            "slot_name": s_name,
                            "text": f"{s_name} ({s_chance}): {attr_short} T{line.tier} ⚠️ 白字勿锁 (防前置倒挂)",
                            "status": "inversion"
                        })
                    elif line.tier >= 12:
                        slot_insights.append({
                            "slot": s_idx,
                            "slot_name": s_name,
                            "text": f"{s_name} ({s_chance}): {attr_short} T{line.tier} 🌟 蓝黑极品",
                            "status": "god_tier"
                        })
                    else:
                        slot_insights.append({
                            "slot": s_idx,
                            "slot_name": s_name,
                            "text": f"{s_name} ({s_chance}): {attr_short} T{line.tier}",
                            "status": "normal"
                        })

            # Overall piece grade
            if score >= 350:
                grade = "SSS (天选毕业)"
            elif score >= 220:
                grade = "S (极品后置)"
            elif score >= 120:
                grade = "A (良好架构)"
            elif has_inversion_warning:
                grade = "B (前置倒挂警告)"
            else:
                grade = "C (待开胚子)"

            analysis[p] = {
                "piece": p,
                "piece_name": PIECE_NAMES_CN[p],
                "ceiling_score": round(score, 1),
                "grade": grade,
                "has_inversion_warning": has_inversion_warning,
                "insights": slot_insights
            }
            total_ceiling_score += score

        return {
            "total_score": round(total_ceiling_score, 1),
            "pieces": analysis
        }

    def compute_next_best_action(self) -> Dict[str, Any]:
        """
        Finds the single best piece to roll, which action to perform,
        which lines to lock/unlock, expected costs, and rationale.
        Adapts dynamically to self.strategy_mode ("speed" vs "ceiling").
        """
        global_stats = self.get_global_stats()
        ceiling_analysis = self.compute_ceiling_analysis()

        if global_stats["is_all_satisfied"]:
            return {
                "status": "completed",
                "recommended_piece": None,
                "recommended_piece_name": "全部位已达标",
                "action_type": "none",
                "action_name": "已完成全部目标",
                "locks": [],
                "unlocks": [],
                "cost_per_roll": 0,
                "stage1_modules": 0.0,
                "stage1_keys": 0,
                "stage2_modules": 0.0,
                "stage2_keys": 0,
                "expected_modules": 0.0,
                "expected_keys": 0,
                "formula_modules": "0 + 0 = 0",
                "formula_keys": "0 + 0 = 0",
                "strategy_mode": self.strategy_mode,
                "rationale": "恭喜！您设定的所有装备词条目标均已全部达成，无需继续消耗模块与钥匙。",
                "decision_tree": [],
                "global_stats": global_stats,
                "ceiling_analysis": ceiling_analysis,
                "pieces_analysis": {}
            }

        piece_targets = self.allocate_targets_to_pieces()
        pieces_analysis: Dict[str, Any] = {}

        # Evaluate each piece independently under its assigned target
        for p in PIECES:
            gear = self.gear_set[p]
            targets_for_p = piece_targets[p]
            solver = SingleGearDPSolver(
                targets_for_p,
                lock_mode=self.lock_mode,
                strategy_mode=self.strategy_mode
            )
            plan = solver.get_best_action_for_gear(gear)
            
            # Marginal gain: how many new target lines this piece can deliver
            curr_sat = solver.count_satisfied_targets(gear)
            target_sat = len(targets_for_p)
            needed_gain = max(0, target_sat - curr_sat)

            # Compute weighted value gain for this piece under aggregate thresholds
            piece_val_gain = 0.0
            piece_weighted_val_gain = 0.0
            for t_attr, min_t in targets_for_p.items():
                t_val = TIER_VALUES.get(t_attr, [0.0] * 15)[min_t - 1]
                curr_attr_val = sum(l.value for l in gear.lines if l.attribute == t_attr)
                glob_def = global_stats["sum_deficits"].get(t_attr, 0.0)
                if glob_def > 0:
                    val_gap = min(glob_def, max(0.0, t_val - curr_attr_val))
                    attr_w = ATTRIBUTE_PRIORITIES.get(t_attr, 50) / 100.0
                    piece_val_gain += val_gap
                    piece_weighted_val_gain += val_gap * attr_w

            if needed_gain == 0 and piece_weighted_val_gain > 0.1:
                needed_gain = 1  # Still needs value upgrade via reset_attributes!

            eff_cost = plan["stage1_modules"] if plan["recommended_action"] == "change_effects" else plan["stage2_modules"]
            # Weighted ROI: weighted percentage gain per module cost in ceiling mode, line count gain in speed mode
            if self.strategy_mode == "ceiling" and piece_weighted_val_gain > 0:
                roi = piece_weighted_val_gain / max(0.5, eff_cost)
            elif needed_gain > 0:
                roi = needed_gain / max(0.5, eff_cost)
            else:
                roi = 0.0
            
            pieces_analysis[p] = {
                "piece": p,
                "piece_name": PIECE_NAMES_CN[p],
                "assigned_targets": targets_for_p,
                "currently_satisfied": curr_sat,
                "needed_gain": needed_gain,
                "piece_val_gain": round(piece_val_gain, 2),
                "piece_weighted_val_gain": round(piece_weighted_val_gain, 2),
                "plan": plan,
                "roi": roi
            }

        # Check if any piece still has fewer than 2 satisfied target attributes
        pieces_with_sub2_satisfied = [
            p for p in PIECES
            if pieces_analysis[p]["currently_satisfied"] < min(2, len(pieces_analysis[p]["assigned_targets"]))
        ]

        # Select best piece:
        # Prioritize piece with needed_gain > 0, highest marginal ROI, lowest variance
        best_p = None
        best_score = -9999.0

        for p in PIECES:
            analysis = pieces_analysis[p]
            if analysis["needed_gain"] == 0:
                continue
            
            plan = analysis["plan"]
            gear = self.gear_set[p]
            cost_per_roll = max(1, plan["cost_per_roll"])

            present_target_count = sum(1 for l in gear.lines if l.attribute and l.attribute in self.target_counts)
            is_blank_piece = (present_target_count == 0)
            blank_pieces_exist = any(
                sum(1 for l in self.gear_set[other_p].lines if l.attribute and l.attribute in self.target_counts) == 0
                for other_p in PIECES if other_p != p
            )

            # Check if this action would wash away a valid target attribute without locking it
            washes_away_target = False
            washes_away_satisfied_attr = False
            washes_away_secondary_attr = False
            if plan["recommended_action"] == "change_effects":
                for l_idx, line in enumerate(gear.lines):
                    if line.attribute and line.attribute in self.target_counts:
                        if l_idx not in plan["lock_indices"]:
                            washes_away_target = True
                            curr_tot = global_stats["total_sums"].get(line.attribute, 0.0)
                            t_tot = global_stats["target_sums"].get(line.attribute, 0.0)
                            if curr_tot >= t_tot - 1e-4:
                                washes_away_satisfied_attr = True
                    elif line.attribute and self.is_secondary_enabled and line.attribute in self.secondary_attrs:
                        if line.tier >= self.secondary_min_tier and l_idx not in plan["lock_indices"]:
                            washes_away_secondary_attr = True

            needed_primary_on_p = sum(1 for a in analysis["assigned_targets"] if a in self.target_counts and not any(l.attribute == a for l in gear.lines))

            if self.strategy_mode == "speed":
                # SPEED MODE: strictly minimal expected modules and keys
                score = analysis["roi"] * 100.0

                # 2-LOCK FISHING GATE:
                is_two_lock_fishing = (
                    plan["recommended_action"] == "change_effects" and
                    len(plan["lock_indices"]) == 2 and
                    2 not in plan["lock_indices"]  # slot 3 is the only open slot
                )
                if is_two_lock_fishing and len(pieces_with_sub2_satisfied) > 0:
                    score -= 500.0  # Disqualify 2-lock fishing while other pieces have open slot 1/2!

                # Favor Reset Attributes when all attributes are present (zero risk of ruining stats)
                if plan["recommended_action"] == "reset_attributes":
                    score += 35.0

                # Slot 2 & Slot 3 rare attribute protection and 0-lock handling:
                if 1 in plan["lock_indices"]:
                    score += 35.0
                elif 2 in plan["lock_indices"]:
                    score += 50.0

                # 1-lock slot 3 secondary preservation bonus
                if 2 in plan["lock_indices"] and self.is_secondary_enabled:
                    if gear.lines[2].attribute in self.secondary_attrs:
                        score += 35.0

                # Anti-crowding inversion: do not lock slot 2 secondary to force primary into 3-slot
                if (1 in plan["lock_indices"] and
                    gear.lines[1].attribute in self.secondary_attrs and
                    2 not in plan["lock_indices"] and
                    needed_primary_on_p > 0):
                    score -= 250.0

                # Favor blank pieces (0 target attributes present): washing blank pieces has 0 risk
                if is_blank_piece:
                    score += 80.0
                elif plan["recommended_action"] == "change_effects" and len(plan["lock_indices"]) == 0:
                    score += 10.0

            else:
                # CEILING MODE: Position-Optimal (Slot 3 > Slot 2 > Slot 1) and Attribute Priority (优越 >> 攻击 > 装弹)
                score = analysis["roi"] * 50.0

                # Prioritize locking high priority stats on rare slots
                if 2 in plan["lock_indices"]:
                    score += 80.0  # Big reward for locking Slot 3
                if 1 in plan["lock_indices"]:
                    score += 45.0  # Reward for locking Slot 2

                # Penalize locking Slot 1 if Slot 3 is empty
                if 0 in plan["lock_indices"] and 2 not in plan["lock_indices"]:
                    score -= 60.0

                # Check piece's target attributes deficit for top priority stats (elemental_damage)
                if "elemental_damage" in analysis["assigned_targets"] and not any(l.attribute == "elemental_damage" for l in gear.lines):
                    score += 40.0  # Urgently need elemental damage on this piece!
                elif "atk" in analysis["assigned_targets"] and not any(l.attribute == "atk" for l in gear.lines):
                    score += 20.0

                # Blank piece priority in ceiling mode as well
                if is_blank_piece:
                    score += 60.0

                # Disqualify 2-lock fishing on slot 3 while other pieces have open slot 1/2
                is_two_lock_fishing = (
                    plan["recommended_action"] == "change_effects" and
                    len(plan["lock_indices"]) == 2 and
                    2 not in plan["lock_indices"]
                )
                if is_two_lock_fishing and len(pieces_with_sub2_satisfied) > 0:
                    score -= 600.0

                if plan["recommended_action"] == "reset_attributes":
                    score += 40.0

            # Universal safety penalties:
            # 1. Never wash away an attribute that has already achieved graduation globally
            if washes_away_satisfied_attr:
                score -= 1000.0

            # 2. Never wash away an existing target attribute when a completely blank piece exists
            if washes_away_target and blank_pieces_exist:
                score -= 500.0

            # 3. Protect existing valuable secondary attributes from being washed away if blank pieces exist
            if washes_away_secondary_attr and blank_pieces_exist:
                score -= 300.0

            if score > best_score:
                best_score = score
                best_p = p

        if not best_p:
            # Fallback to first unsatisfied piece
            for p in PIECES:
                if pieces_analysis[p]["needed_gain"] > 0:
                    best_p = p
                    break

        best_analysis = pieces_analysis[best_p]
        best_plan = best_analysis["plan"]
        chosen_gear = self.gear_set[best_p]

        # Calculate exact lock & unlock recommendations
        recommended_locks = list(best_plan["lock_indices"])
        # Ensure any existing permanent module locks are kept in recommended_locks
        for idx, line in enumerate(chosen_gear.lines):
            if line.lock_type == "module" and idx not in recommended_locks:
                recommended_locks.append(idx)
        recommended_locks.sort()

        recommended_unlocks = []
        for idx, line in enumerate(chosen_gear.lines):
            if idx not in recommended_locks and line.is_locked:
                # Permanent module locks (🔷) must NEVER be recommended to unlock!
                if line.lock_type != "module":
                    recommended_unlocks.append(idx)

        # Action display details
        action_name = "【变更效果】(Change Effects)" if best_plan["recommended_action"] == "change_effects" else "【重新设置数值】(Reset Attributes)"
        cost_per_roll = best_plan["cost_per_roll"]

        # Calculate alternative costs for both modes
        num_locks = len(recommended_locks)
        key_cost_per_roll = 0
        if num_locks == 1:
            key_cost_per_roll = CUSTOM_LOCK_KEY_COST[1]
        elif num_locks >= 2:
            key_cost_per_roll = CUSTOM_LOCK_KEY_COST[1] + CUSTOM_LOCK_KEY_COST[2]

        module_perm_fee = 0
        if num_locks == 1:
            module_perm_fee = CUSTOM_MODULE_PERM_LOCK_COST[1]
        elif num_locks >= 2:
            module_perm_fee = CUSTOM_MODULE_PERM_LOCK_COST[1] + CUSTOM_MODULE_PERM_LOCK_COST[2]

        # Generate concise, high-signal rationale
        target_names_str = "、".join([ATTRIBUTE_SHORT_CN.get(k, k) for k in best_analysis["assigned_targets"].keys()])
        mode_title = "🚀 **速成达标**" if self.strategy_mode == "speed" else "👑 **极限上限**"
        rationale_lines = [
            f"{mode_title}：【{PIECE_NAMES_CN[best_p]}】承载目标 [{target_names_str}]。"
        ]

        if global_stats.get("is_primary_satisfied", False) and not global_stats.get("is_all_satisfied", False):
            rationale_lines.append(
                f"✨ **副词条补充阶段**：全部主词条已达成！当前正在为【{PIECE_NAMES_CN[best_p]}】补充圈选副词条以冲刺 12 词条满配。"
            )


        if best_plan["recommended_action"] == "reset_attributes":
            rationale_lines.append(
                f"✨ **策略建议**：词条种类已集齐，直接【重新设置数值】冲高阶（新机制不重阶，无洗掉词条风险）。"
            )
        else:
            if num_locks > 0:
                locked_names = [f"第{i+1}栏 ({ATTRIBUTE_SHORT_CN.get(chosen_gear.lines[i].attribute, '')} T{chosen_gear.lines[i].tier})" for i in recommended_locks]
                rationale_lines.append(
                    f"🔒 **锁定方案**：锁定 {', '.join(locked_names)}，洗剩余栏位成本最低。"
                )
                if 1 in recommended_locks and 0 not in recommended_locks:
                    slot2_attr = ATTRIBUTE_SHORT_CN.get(chosen_gear.lines[1].attribute, '')
                    slot2_t = chosen_gear.lines[1].tier
                    rationale_lines.append(
                        f"💎 **保留2槽锁洗1槽**：第 2 栏【{slot2_attr} T{slot2_t}】出现率仅 50% 极其珍贵，果断锁定保护！利用 1 槽 100% 天然必出特性，以 2 模块/抽超低成本定向洗出 1 槽目标词条。"
                    )
            else:
                rationale_lines.append(
                    f"⚡ **洗练建议**：保持 **0 锁直接洗**（每次 1 模块），优先出 2/3 槽目标词条。"
                )

                # Explaining Slot 1 consensus lock rule if Slot 1 has target attribute < 12
                if (chosen_gear.lines[0].attribute in best_analysis["assigned_targets"] and
                    chosen_gear.lines[0].tier < 12):
                    slot1_attr_name = ATTRIBUTE_SHORT_CN.get(chosen_gear.lines[0].attribute, '')
                    slot1_tier = chosen_gear.lines[0].tier
                    rationale_lines.append(
                        f"💡 **1 槽暂不锁**：当前 1 槽【{slot1_attr_name} T{slot1_tier}】为白字。1 槽天然必出，白字不值得锁；留 0 锁抽后槽，并保留未来冲击 T12+ 蓝黑极品空间。"
                    )

        # Cost breakdown explanation: x + y = z
        if self.lock_mode == "key" and best_plan["expected_keys"] > 0:
            rationale_lines.append(
                f"📊 **花费拆解**：洗词条阶段 **~{best_plan['stage1_modules']} 颗石头** ({best_plan['stage1_keys']} 把钥匙) + 单独洗数值阶段 **~{best_plan['stage2_modules']} 颗石头** ({best_plan['stage2_keys']} 把钥匙) = 总计 **~{best_plan['expected_modules']} 颗石头** ({best_plan['expected_keys']} 把钥匙)。"
            )
        else:
            rationale_lines.append(
                f"📊 **花费拆解**：洗词条阶段 **~{best_plan['stage1_modules']} 颗石头** + 单独洗数值阶段 **~{best_plan['stage2_modules']} 颗石头** = 总计 **~{best_plan['expected_modules']} 颗石头**。"
            )

        # Aggregate progress indicator in rationale
        progress_items = []
        for attr, t_sum in global_stats["target_sums"].items():
            c_sum = global_stats["total_sums"].get(attr, 0.0)
            attr_name = ATTRIBUTE_SHORT_CN.get(attr, attr)
            if c_sum >= t_sum - 1e-4:
                progress_items.append(f"{attr_name} {c_sum:.2f}% (≥{t_sum:.2f}% ✓达标)")
            else:
                progress_items.append(f"{attr_name} {c_sum:.2f}%/{t_sum:.2f}% (缺{t_sum - c_sum:.2f}%)")
        if progress_items:
            rationale_lines.append(f"🎯 **综合数值进度**：{'，'.join(progress_items)}。")

        # Strategic advice specific to Ceiling Mode
        if self.strategy_mode == "ceiling":
            rationale_lines.append(
                f"👑 **上限导向**：核心词条后置（2/3 槽锁死），1 槽保留 100% 必出特性用于后续冲极品黑字。"
            )

        # Build If-Then Decision Tree for next roll outcome
        decision_tree = self._build_decision_tree(best_p, chosen_gear, best_plan, best_analysis["assigned_targets"])

        return {
            "status": "ready",
            "recommended_piece": best_p,
            "recommended_piece_name": PIECE_NAMES_CN[best_p],
            "action_type": best_plan["recommended_action"],
            "action_name": action_name,
            "locks": recommended_locks,
            "unlocks": recommended_unlocks,
            "cost_per_roll": cost_per_roll,
            "key_cost_per_roll": key_cost_per_roll,
            "perm_module_lock_cost": module_perm_fee,
            "stage1_modules": best_plan["stage1_modules"],
            "stage1_keys": best_plan["stage1_keys"],
            "stage2_modules": best_plan["stage2_modules"],
            "stage2_keys": best_plan["stage2_keys"],
            "expected_modules": best_plan["expected_modules"],
            "expected_keys": best_plan["expected_keys"],
            "formula_modules": best_plan["formula_modules"],
            "formula_keys": best_plan["formula_keys"],
            "lock_mode": self.lock_mode,
            "strategy_mode": self.strategy_mode,
            "rationale": "\n\n".join(rationale_lines),
            "decision_tree": decision_tree,
            "global_stats": global_stats,
            "ceiling_analysis": ceiling_analysis,
            "pieces_analysis": pieces_analysis
        }


    def _build_decision_tree(
        self,
        piece: str,
        gear: GearState,
        plan: Dict[str, Any],
        assigned_targets: Dict[str, int]
    ) -> List[Dict[str, str]]:
        """Generates pragmatic If-Then branches for player's immediate next roll."""
        tree = []
        target_keys = list(assigned_targets.keys())

        if plan["recommended_action"] == "reset_attributes":
            tree.append({
                "condition": "若数值阶级跃迁至期望标准 (T12+ 蓝黑字)",
                "action": "果断【应用新数值】，该部位正式达标。",
                "type": "success"
            })
            tree.append({
                "condition": "若新数值未达标",
                "action": "选择【维持原数值】，继续重设数值。",
                "type": "retry"
            })
        else:
            # Change effects branches
            missing_attrs = [
                a for a in target_keys
                if not any(l.attribute == a for l in gear.lines)
            ]
            if missing_attrs:
                sample_attr_name = ATTRIBUTE_SHORT_CN.get(missing_attrs[0], missing_attrs[0])
                tree.append({
                    "condition": f"若下一抽洗出目标词条【{sample_attr_name}】",
                    "action": "选择【应用新效果】并转锁，继续洗其余空位。",
                    "type": "success"
                })

            tree.append({
                "condition": "若出现其他目标词条（如攻击/装弹等）",
                "action": "保留并根据全局 4 件套缺口评估是否转洗其他部位。",
                "type": "pivot"
            })

            tree.append({
                "condition": "若全为无效词条或空槽",
                "action": "选择【维持原效果】，继续洗练。",
                "type": "retry"
            })

        return tree
