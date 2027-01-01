"""
Global 4-Piece Overload Gear Optimizer.
Composes potential analysis, target allocation, single-gear MDP solving, and decision tree generation.
"""

import math
from typing import Any, Dict, List, Optional, Set, Tuple

from .allocator import TargetAllocatorMixin
from .constants import ASYMMETRIC_BNB_CFG, ATTRIBUTE_NAMES_CN, ATTRIBUTE_PRIORITIES, ATTRIBUTE_SHORT_CN, PIECES, PIECE_NAMES_CN, TIER_VALUES
from .mdp_solver import SingleGearDPSolver
from .mechanics import GearState
from .potential import PotentialAnalysisMixin
from .prob_math import convolve_sparse_pmfs, pmf_cdf_at, pmf_quantile


class OverloadOptimizer(PotentialAnalysisMixin, TargetAllocatorMixin):
    """Global 4-piece NIKKE Overload gear optimizer across Speed and Ceiling strategy modes."""

    def __init__(
        self,
        gear_set: Dict[str, GearState],
        target_counts: Dict[str, int],
        min_tiers: Optional[Dict[str, int]] = None,
        lock_mode: str = "smart",
        strategy_mode: str = "speed",
        secondary_attrs: Optional[List[str]] = None,
        secondary_min_tier: int = 11,
        inventory_modules: Optional[int] = None,
        inventory_keys: Optional[int] = None,
        protect_high_tier: bool = False,
    ):
        self.protect_high_tier = bool(protect_high_tier)
        self.gear_set = {p: gear_set.get(p, GearState()) for p in PIECES}
        raw_target_counts = {k: v for k, v in target_counts.items() if v > 0}
        if sum(raw_target_counts.values()) > 12:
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
            self.min_tiers.setdefault(k, 11)

        self.lock_mode = lock_mode if lock_mode in ("smart", "key", "module") else "smart"
        self.strategy_mode = strategy_mode
        self.inventory_modules = inventory_modules
        self.inventory_keys = inventory_keys

        total_primary = sum(self.target_counts.values())
        self.secondary_attrs: List[str] = [a for a in (secondary_attrs or []) if a in ATTRIBUTE_NAMES_CN and a not in self.target_counts]
        self.secondary_min_tier: int = max(1, min(15, int(secondary_min_tier)))
        self.is_secondary_enabled: bool = total_primary < 12 and len(self.secondary_attrs) > 0
        self.secondary_capacity: int = max(0, 12 - total_primary) if self.is_secondary_enabled else 0

    def _terminal_action_payload(
        self, status: str, piece_potentials: Dict[str, Any],
        global_stats: Dict[str, Any], ceiling_analysis: Dict[str, Any],
    ) -> Dict[str, Any]:
        is_completed = status == "completed"
        budget_status = "satisfied" if is_completed else "no_targets"
        return {
            "status": status, "recommended_piece": None,
            "recommended_piece_name": "全部位已达标" if is_completed else "请先设定目标",
            "action_type": "none", "action_name": "已完成全部目标" if is_completed else "未设置主目标词条",
            "locks": [], "unlocks": [], "recommended_lock_map": {}, "recommended_lock_details": [],
            "piece_lock_maps": {p: {} for p in PIECES}, "piece_actions": {p: "none" for p in PIECES},
            "recommended_targets": [], "piece_targets_details": {p: [] for p in PIECES},
            "piece_potentials": piece_potentials,
            "piece_cost_budgets": {p: self._default_piece_budget(budget_status) for p in PIECES},
            "speed_endgame_warning": self._compute_speed_endgame_warning(is_completed),
            "cost_per_roll": 0, "key_cost_per_roll": 0, "perm_module_lock_cost": 0,
            "stage1_modules": 0.0, "stage1_keys": 0, "stage2_modules": 0.0, "stage2_keys": 0,
            "expected_modules": 0.0, "expected_keys": 0,
            "short_term_modules": 0.0, "short_term_p90_modules": 0, "short_term_p95_modules": 0,
            "graduation_p90_modules": 0, "graduation_p95_modules": 0, "piece_exact_cdf_prob": 1.0,
            "total_remaining_modules": 0.0, "total_remaining_keys": 0,
            "total_remaining_p50_modules": 0, "total_remaining_p90_modules": 0,
            "global_reallocation": {"active": False, "moves": [], "summary": ""},
            "formula_modules": "0.0 + 0.0 = 0.0", "formula_keys": "0 + 0 = 0",
            "lock_mode": self.lock_mode, "strategy_mode": self.strategy_mode,
            "rationale": (
                "恭喜！您设定的所有装备词条目标均已全部达成，无需继续消耗模块与钥匙。"
                if is_completed else "请先在【洗练目标】区域选择一个或多个主词条与条数，系统将立即为您推演最优路径。"
            ),
            "decision_tree": [], "s2_policy_hints": None, "high_tier_discard": None,
            "protect_high_tier": self.protect_high_tier, "global_stats": global_stats,
            "ceiling_analysis": ceiling_analysis, "pieces_analysis": {},
        }

    def _score_piece_candidate(
        self, piece: str, analysis: Dict[str, Any], global_stats: Dict[str, Any],
        pieces_with_sub2_satisfied: List[str],
    ) -> float:
        """Compute exact ranking score for selecting the next piece to roll."""
        plan, gear = analysis["plan"], self.gear_set[piece]
        is_blank_piece = sum(1 for l in gear.lines if l.attribute and l.attribute in self.target_counts) == 0
        blank_pieces_exist = any(
            sum(1 for l in self.gear_set[op].lines if l.attribute and l.attribute in self.target_counts) == 0
            for op in PIECES if op != piece
        )

        washes_away_target = washes_away_satisfied_attr = washes_away_secondary_attr = False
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
                elif line.attribute and self.is_secondary_enabled and line.attribute in self.secondary_attrs:
                    if line.tier >= self.secondary_min_tier and l_idx not in plan["lock_indices"]:
                        washes_away_secondary_attr = True

        needed_primary_on_p = sum(
            1 for a in analysis["assigned_targets"]
            if a in self.target_counts and not any(l.attribute == a for l in gear.lines)
        )

        if plan["recommended_action"] == "reset_attributes":
            mode_bonus = 35.0 if self.strategy_mode == "speed" else 40.0
            score = analysis["roi"] * 100.0 + mode_bonus + analysis["piece_val_gain"] * 0.5
        elif self.strategy_mode == "speed":
            score = analysis["roi"] * 100.0
            is_two_lock_fishing = plan["recommended_action"] == "change_effects" and len(plan["lock_indices"]) == 2 and 2 not in plan["lock_indices"]
            if is_two_lock_fishing and any(op != piece for op in pieces_with_sub2_satisfied):
                score -= 500.0
            if 2 in plan["lock_indices"]:
                score += 50.0
            elif 1 in plan["lock_indices"]:
                score += 35.0
            if 2 in plan["lock_indices"] and self.is_secondary_enabled and gear.lines[2].attribute in self.secondary_attrs:
                score += 35.0
            if 1 in plan["lock_indices"] and gear.lines[1].attribute in self.secondary_attrs and 2 not in plan["lock_indices"] and needed_primary_on_p > 0:
                score -= 250.0
            if is_blank_piece:
                score += 80.0
            elif plan["recommended_action"] == "change_effects" and not plan["lock_indices"]:
                score += 10.0
        else:
            score = analysis["roi"] * 50.0
            if 2 in plan["lock_indices"]:
                score += 80.0
            if 1 in plan["lock_indices"]:
                score += 45.0
            if 0 in plan["lock_indices"] and 2 not in plan["lock_indices"]:
                score -= 60.0
            if "elemental_damage" in analysis["assigned_targets"] and not any(l.attribute == "elemental_damage" for l in gear.lines):
                score += 40.0
            elif "atk" in analysis["assigned_targets"] and not any(l.attribute == "atk" for l in gear.lines):
                score += 20.0
            if is_blank_piece:
                score += 60.0
            is_two_lock_fishing = plan["recommended_action"] == "change_effects" and len(plan["lock_indices"]) == 2 and 2 not in plan["lock_indices"]
            if is_two_lock_fishing and any(op != piece for op in pieces_with_sub2_satisfied):
                score -= 600.0

        if washes_away_satisfied_attr:
            score -= 1000.0
        if washes_away_target and blank_pieces_exist:
            score -= 500.0
        if washes_away_secondary_attr and blank_pieces_exist:
            score -= 300.0
        return score

    def _build_rationale(
        self, best_p: str, chosen_gear: GearState, best_analysis: Dict[str, Any],
        best_plan: Dict[str, Any], global_stats: Dict[str, Any],
        recommended_unlocks: List[int], recommended_lock_details: List[Dict[str, Any]],
        grad_p90: int, grad_p95: int, speed_warning: Dict[str, Any],
        global_reallocation: Optional[Dict[str, Any]] = None,
    ) -> str:
        """Assemble concise rationale lines without residual system emojis."""
        mode_title = "**速成达标**" if self.strategy_mode == "speed" else "**极限上限**"
        action_short = "变更效果" if best_plan["recommended_action"] == "change_effects" else "重设数值"
        lines = [f"{mode_title}：当前最推荐洗练【{PIECE_NAMES_CN[best_p]}】执行 **{action_short}**。"]

        if global_reallocation and global_reallocation.get("active") and global_reallocation.get("summary"):
            lines.append(f"**全局跨件改派**：{global_reallocation['summary']}。")

        if global_stats.get("is_primary_satisfied", False) and not global_stats.get("is_all_satisfied", False):
            lines.append(f"**副词条补充阶段**：主词条总和已全部达成！正在为【{PIECE_NAMES_CN[best_p]}】补充副词条冲刺 12 词条。")

        if best_plan["recommended_action"] == "reset_attributes":
            lines.append("**直接洗数值**：该件目标词条已齐，重设数值不重阶且无洗掉词条风险。")
            mod_unlocks = [u for u in recommended_unlocks if chosen_gear.lines[u].lock_type == "module"]
            if mod_unlocks:
                unlock_descs = [f"{u + 1}槽 {ATTRIBUTE_SHORT_CN.get(chosen_gear.lines[u].attribute, chosen_gear.lines[u].attribute or '')}T{chosen_gear.lines[u].tier}" for u in mod_unlocks]
                lines.append("**需先解除未达标模块锁**：" + "、".join(unlock_descs) + " 尚未达标，请先解除锁定后再重设数值。")
            if recommended_lock_details:
                lock_descs = [f"{ld['slot'] + 1}槽 {ld['attr_short']}T{ld['tier']} -> {'模块锁' if ld['lock_type'] == 'module' else '钥匙锁'} ({ld['reason']})" for ld in recommended_lock_details]
                lines.append("**EV 混锁建议**：" + "；".join(lock_descs) + "。")
            rec_lock_set = {ld["slot"] for ld in recommended_lock_details}
            low_met_unlocked = [
                f"{idx + 1}槽 {ATTRIBUTE_SHORT_CN.get(line.attribute, line.attribute or '')}T{line.tier}"
                for idx, line in enumerate(chosen_gear.lines)
                if idx not in rec_lock_set
                and line.lock_type != "module"
                and line.attribute in best_analysis["assigned_targets"]
                and line.tier >= best_analysis["assigned_targets"][line.attribute]
                and line.tier < 11
            ]
            if low_met_unlocked:
                lines.append(
                    "**低阶已达标槽不锁**："
                    + "、".join(low_met_unlocked)
                    + " 虽已满足当前总和/门槛，但锁住会拉高每抽耗石；不锁顺带重随可显著省石并顺手拉高阶数。"
                )
        else:
            mod_unlocks_ce = [u for u in recommended_unlocks if chosen_gear.lines[u].lock_type == "module"]
            if recommended_lock_details:
                lock_descs = [f"{ld['slot'] + 1}槽 {ld['attr_short']}T{ld['tier']} -> {'模块锁' if ld['lock_type'] == 'module' else '钥匙锁'} ({ld['reason']})" for ld in recommended_lock_details]
                lines.append("**智能锁位分配**：" + "；".join(lock_descs) + "。")
                if mod_unlocks_ce:
                    unlock_descs_ce = [f"{u + 1}槽 {ATTRIBUTE_SHORT_CN.get(chosen_gear.lines[u].attribute, chosen_gear.lines[u].attribute or '')}T{chosen_gear.lines[u].tier}" for u in mod_unlocks_ce]
                    lines.append("**建议先解除多余前/中槽模块锁**：" + "、".join(unlock_descs_ce) + "，仅保留高价值锁定槽以降低 3 槽(30%)卡槽成本与长尾风险。")
            else:
                if mod_unlocks_ce:
                    unlock_descs_ce = [f"{u + 1}槽 {ATTRIBUTE_SHORT_CN.get(chosen_gear.lines[u].attribute, chosen_gear.lines[u].attribute or '')}T{chosen_gear.lines[u].tier}" for u in mod_unlocks_ce]
                    lines.append("**建议解锁前/中槽模块锁改0锁重洗**：" + "、".join(unlock_descs_ce) + " 在 3 词条目标下锁住会严重压低 3 槽(30%)出货率并抬高总耗石，建议先解除模块锁，以 0 锁(1石/抽)优先赌 3 槽出货后再锁。")
                lines.append("**0 锁直接洗**：仅 1 石/抽，利用 2/3 槽稀缺位置出高价值词条再锁。")
                if chosen_gear.lines[0].attribute in best_analysis["assigned_targets"] and chosen_gear.lines[0].tier < 12:
                    s1_attr = ATTRIBUTE_SHORT_CN.get(chosen_gear.lines[0].attribute, "")
                    lines.append(f"**1 槽白字不锁**：1 槽【{s1_attr} T{chosen_gear.lines[0].tier}】100% 必出，白字不值得浪费锁资源。")

        if speed_warning["active"]:
            lines.append(f"**后期路线风险提醒**：{speed_warning['reason']}")
        if best_plan["expected_keys"] > 0:
            lines.append(f"**花费拆解**：洗词条阶段 **~{best_plan['stage1_modules']} 颗石头** ({best_plan['stage1_keys']} 把钥匙) + 单独洗数值阶段 **~{best_plan['stage2_modules']} 颗石头** ({best_plan['stage2_keys']} 把钥匙) = 总计 **~{best_plan['expected_modules']} 颗石头** ({best_plan['expected_keys']} 把钥匙)（90% 概率 ≤{grad_p90} 石 / 95% ≤{grad_p95} 石）。")
        else:
            lines.append(f"**花费拆解**：洗词条阶段 **~{best_plan['stage1_modules']} 颗石头** + 单独洗数值阶段 **~{best_plan['stage2_modules']} 颗石头** = 总计 **~{best_plan['expected_modules']} 颗石头**（90% 概率 ≤{grad_p90} 石 / 95% ≤{grad_p95} 石）。")
        return "\n\n".join(lines)

    def _compute_global_p50_p90(self, global_pmf_pairs: List[Any], total_ev: float) -> Tuple[int, int]:
        if not global_pmf_pairs:
            return 0, 0
        if len(global_pmf_pairs) == 1:
            pmf, shift = global_pmf_pairs[0]
            s = int(shift or 0)
            p50 = pmf_quantile(pmf, 0.50, shift=s)
            p90 = max(p50, pmf_quantile(pmf, 0.90, shift=s))
            return p50, p90
        cap = min(3000, max(400, int(math.ceil(float(total_ev or 0.0) * 3.5 + 120))))
        g_pmf, g_shift = convolve_sparse_pmfs(global_pmf_pairs, max_cap=cap)
        p50 = pmf_quantile(g_pmf, 0.50, shift=g_shift)
        p90 = max(p50, pmf_quantile(g_pmf, 0.90, shift=g_shift))
        return p50, p90

    def _select_sufficient_unmet_subset(
        self,
        unmet_pieces: List[str],
        proj_stats: Dict[str, Any],
        eff_targets_map: Dict[str, Dict[str, int]],
        sec_needed_map: Dict[str, int],
        piece_actions: Dict[str, str],
        piece_lock_maps: Dict[str, Dict[str, str]],
        pieces_analysis: Dict[str, Any],
    ) -> List[str]:
        """Select minimum-cost subset of unmet pieces whose graduation suffices to satisfy global targets."""
        if len(unmet_pieces) <= 1:
            return list(unmet_pieces)

        target_sums = proj_stats.get("target_sums", {})
        best_rank = None
        best_sub: Optional[List[str]] = None
        n_u = len(unmet_pieces)

        for mask in range(1, 1 << n_u):
            sub = [unmet_pieces[i] for i in range(n_u) if (mask >> i) & 1]
            sub_set = set(sub)
            valid = True

            for attr, t_sum in target_sums.items():
                sim_sum = 0.0
                for q in PIECES:
                    gear_q = self.gear_set[q]
                    curr_v = round(sum(l.value for l in gear_q.lines if l.attribute == attr), 2)
                    if q not in sub_set:
                        sim_sum += curr_v
                    elif attr in eff_targets_map[q]:
                        t_v = TIER_VALUES.get(attr, [0.0] * 15)[eff_targets_map[q][attr] - 1]
                        sim_sum += max(curr_v, t_v) if piece_actions[q] == "reset_attributes" else t_v
                    elif piece_actions[q] == "change_effects":
                        sim_sum += round(
                            sum(
                                l.value for idx, l in enumerate(gear_q.lines)
                                if l.attribute == attr and str(idx) in piece_lock_maps[q]
                            ),
                            2,
                        )
                    elif piece_actions[q] == "reset_attributes":
                        t1_v = TIER_VALUES.get(attr, [0.0] * 15)[0]
                        sim_sum += round(
                            sum(
                                (l.value if str(idx) in piece_lock_maps[q] else t1_v)
                                for idx, l in enumerate(gear_q.lines)
                                if l.attribute == attr
                            ),
                            2,
                        )
                    else:
                        sim_sum += curr_v
                if sim_sum < t_sum - 1e-4:
                    valid = False
                    break

            if valid and self.is_secondary_enabled:
                sim_sec = 0
                for q in PIECES:
                    gear_q = self.gear_set[q]
                    present_met = self._count_piece_secondary(gear_q, self.secondary_min_tier)
                    if q not in sub_set:
                        sim_sec += present_met
                    elif piece_actions[q] == "reset_attributes":
                        sim_sec += max(present_met, sec_needed_map[q])
                    else:
                        sim_sec += sec_needed_map[q]
                if sim_sec < self.secondary_capacity:
                    valid = False

            if not valid:
                continue

            sum_mods = sum(pieces_analysis[p]["plan"]["expected_modules"] for p in sub)
            sum_keys = sum(pieces_analysis[p]["plan"]["expected_keys"] for p in sub)
            # B.6 piece-order bias: on exact cost ties, prefer subsets with lower total potential (wash worse pieces, keep high-potential embryos); piece index order remains the final stable tiebreak
            pot_sum = sum(float((pieces_analysis[p].get("potential") or {}).get("score", 0.0)) for p in sub)
            rank_key = (round(sum_mods, 4), sum_keys, len(sub), round(pot_sum, 4), tuple(PIECES.index(p) for p in sub))
            if best_rank is None or rank_key < best_rank:
                best_rank = rank_key
                best_sub = sub

        return best_sub if best_sub is not None else list(unmet_pieces)

    def _evaluate_allocation(
        self,
        piece_targets: Dict[str, Dict[str, int]],
        global_stats: Dict[str, Any],
        piece_potentials: Dict[str, Any],
        sec_pool: List[str],
        baseline_targets: Optional[Dict[str, Dict[str, int]]] = None,
        override_eff_targets_map: Optional[Dict[str, Dict[str, int]]] = None,
    ) -> Dict[str, Any]:
        proj_stats = self._project_global_stats_for_allocation(piece_targets, global_stats, baseline_targets)
        eff_targets_map, target_details_map, sec_needed_map = self.compute_effective_piece_targets(piece_targets, proj_stats)
        if override_eff_targets_map is not None:
            for p_ov in PIECES:
                orig_map = eff_targets_map[p_ov]
                ov_map = override_eff_targets_map.get(p_ov, orig_map)
                eff_targets_map[p_ov] = dict(ov_map)
                for td in target_details_map[p_ov]:
                    if td.get("is_secondary"):
                        continue
                    a_k = td["attr"]
                    if a_k in ov_map and ov_map[a_k] != td["min_tier"]:
                        new_t = int(ov_map[a_k])
                        td["min_tier"] = new_t
                        td["min_value"] = TIER_VALUES[a_k][new_t - 1]
                        td["is_asymmetric_adjusted"] = True
                        if td["current_tier"] >= new_t:
                            td["status"] = "satisfied"
                        elif td["current_tier"] > 0:
                            td["status"] = "upgrade"
                        else:
                            td["status"] = "missing"
        floor_safe_map = self.compute_floor_safe_attrs(piece_targets, proj_stats)
        floor_req_map = self.compute_floor_required_tiers(piece_targets, proj_stats)
        urgencies = self._get_attr_urgencies(proj_stats)

        pieces_analysis: Dict[str, Any] = {}
        piece_cost_budgets: Dict[str, Any] = {}
        piece_lock_maps: Dict[str, Any] = {}
        piece_actions: Dict[str, str] = {}
        satisfied_pieces: Set[str] = set()
        pinned_pieces: Set[str] = set()
        unmet_pieces: List[str] = []
        raw_pmf_map: Dict[str, Tuple[Any, int]] = {}

        for p in PIECES:
            gear, targets_for_p, sec_needed_p = self.gear_set[p], eff_targets_map[p], sec_needed_map[p]
            # v1.4.0 smart_pinned: only pin pieces whose assigned primary lines are all
            # permanently locked, already >= required tier, or blue/black (>= T12).
            pri_assigned = {a for a in piece_targets.get(p, {}) if a in self.target_counts}
            line_by_attr = {l.attribute: l for l in gear.lines if l.attribute}
            if pri_assigned and all(
                (a in line_by_attr)
                and (
                    line_by_attr[a].lock_type == "module"
                    or line_by_attr[a].tier >= targets_for_p.get(a, piece_targets[p].get(a, 11))
                    or line_by_attr[a].tier >= 12
                )
                for a in pri_assigned
            ):
                pinned_pieces.add(p)

            solver = SingleGearDPSolver(
                targets_for_p, lock_mode=self.lock_mode, strategy_mode=self.strategy_mode,
                secondary_pool=sec_pool, secondary_needed=sec_needed_p, secondary_min_tier=self.secondary_min_tier,
                inventory_modules=self.inventory_modules, inventory_keys=self.inventory_keys,
                attr_urgencies=urgencies, floor_safe_attrs=floor_safe_map[p],
                floor_required_tiers=floor_req_map[p],
                protect_high_tier=self.protect_high_tier,
            )
            plan = solver.get_best_action_for_gear(gear)
            curr_sat, target_sat = solver.count_satisfied_targets(gear), len(targets_for_p) + sec_needed_p
            needed_gain = max(0, target_sat - curr_sat)

            piece_val_gain = piece_weighted_val_gain = 0.0
            for td in target_details_map[p]:
                if td["is_secondary"]:
                    continue
                glob_def = proj_stats["sum_deficits"].get(td["attr"], 0.0)
                if glob_def > 0 and td["min_value"] > 0:
                    val_gap = min(glob_def, max(0.0, td["min_value"] - td["current_value"]))
                    piece_val_gain += val_gap
                    piece_weighted_val_gain += val_gap * (ATTRIBUTE_PRIORITIES.get(td["attr"], 50) / 100.0)

            if needed_gain == 0 and piece_weighted_val_gain > 0.1 and plan["recommended_action"] != "none":
                needed_gain = 1

            eff_cost = plan.get("next_milestone_modules", plan["stage1_modules"] if plan["recommended_action"] == "change_effects" else plan["stage2_modules"])
            if plan["recommended_action"] == "reset_attributes" and eff_cost <= 0.0:
                roi = 0.0
            elif self.strategy_mode == "ceiling" and piece_weighted_val_gain > 0:
                roi = piece_weighted_val_gain / max(0.5, eff_cost)
            elif needed_gain > 0:
                roi = needed_gain / max(0.5, eff_cost)
            else:
                roi = 0.0

            if needed_gain > 0 and plan["recommended_action"] != "none":
                unmet_pieces.append(p)
                if plan.get("_grad_pmf"):
                    raw_pmf_map[p] = (plan["_grad_pmf"], plan.get("_grad_shift", 0))

            plan.pop("_grad_pmf", None)
            plan.pop("_grad_shift", None)

            if target_sat == 0:
                piece_cost_budgets[p] = self._default_piece_budget("no_targets")
            elif plan.get("is_satisfied") or (needed_gain == 0 and plan.get("recommended_action") == "none"):
                piece_cost_budgets[p] = self._default_piece_budget("satisfied")
                satisfied_pieces.add(p)
                pinned_pieces.add(p)
            else:
                piece_cost_budgets[p] = plan.get("cost_budget") or self._default_piece_budget("satisfied")

            p_action = plan.get("recommended_action", "none")
            piece_actions[p] = p_action
            p_locks = list(plan.get("lock_indices") or [])
            p_lock_types = dict(plan.get("lock_types") or {})
            allow_unlock_p = set(plan.get("allow_unlock_perm") or [])
            if p_action == "change_effects":
                for idx, line in enumerate(gear.lines):
                    if line.lock_type == "module" and idx not in allow_unlock_p:
                        if idx not in p_locks and len(p_locks) < 2:
                            p_locks.append(idx)
                            p_lock_types[idx] = "module"
                        elif idx in p_locks:
                            p_lock_types[idx] = "module"
            p_locks.sort()
            piece_lock_maps[p] = {str(idx): p_lock_types.get(idx, "key") for idx in p_locks}
            kept_set = set(p_locks)
            for td in target_details_map[p]:
                if td.get("is_secondary") or td["attr"] == "secondary_pool":
                    is_kept = any(gear.lines[idx].attribute in self.secondary_attrs and gear.lines[idx].attribute not in self.target_counts for idx in kept_set)
                else:
                    is_kept = any(gear.lines[idx].attribute == td["attr"] for idx in kept_set)
                td["is_unkept"] = bool(p_action == "change_effects" and td["status"] in ("upgrade", "satisfied") and not is_kept)

            pieces_analysis[p] = {
                "piece": p, "piece_name": PIECE_NAMES_CN[p], "assigned_targets": targets_for_p,
                "target_details": target_details_map[p], "potential": piece_potentials[p],
                "currently_satisfied": curr_sat, "needed_gain": needed_gain,
                "piece_val_gain": round(piece_val_gain, 2), "piece_weighted_val_gain": round(piece_weighted_val_gain, 2),
                "plan": plan, "roi": roi,
            }

        active_subset = self._select_sufficient_unmet_subset(
            unmet_pieces, proj_stats, eff_targets_map, sec_needed_map,
            piece_actions, piece_lock_maps, pieces_analysis,
        )
        total_rem_mods = sum(pieces_analysis[p]["plan"]["expected_modules"] for p in active_subset)
        total_rem_keys = sum(pieces_analysis[p]["plan"]["expected_keys"] for p in active_subset)
        global_pmf_pairs = [raw_pmf_map[p] for p in active_subset if p in raw_pmf_map]

        return {
            "piece_targets": piece_targets,
            "eff_targets_map": eff_targets_map,
            "sec_needed_map": sec_needed_map,
            "floor_safe_map": floor_safe_map,
            "floor_req_map": floor_req_map,
            "proj_stats": proj_stats,
            "target_details_map": target_details_map,
            "pieces_analysis": pieces_analysis,
            "piece_cost_budgets": piece_cost_budgets,
            "piece_lock_maps": piece_lock_maps,
            "piece_actions": piece_actions,
            "satisfied_pieces": satisfied_pieces,
            "pinned_pieces": pinned_pieces,
            "total_rem_mods": total_rem_mods,
            "total_rem_keys": total_rem_keys,
            "global_pmf_pairs": global_pmf_pairs,
        }

    def _optimize_asymmetric_tiers_bnb(
        self,
        chosen_eval: Dict[str, Any],
        orig_ev: float,
        orig_p90: int,
        global_stats: Dict[str, Any],
        piece_potentials: Dict[str, Any],
        sec_pool: List[str],
        baseline_targets: Optional[Dict[str, Dict[str, int]]] = None,
    ) -> Optional[Tuple[Dict[str, Any], float, int, int]]:
        cfg = ASYMMETRIC_BNB_CFG or {}
        max_rounds = int(cfg.get("max_rounds", 2))
        max_tier_cap = int(cfg.get("max_tier_cap", 14))
        tier_bump_cap = int(cfg.get("tier_bump_cap", 2))
        min_ev_abs = float(cfg.get("min_ev_saving", 5.0))
        min_ev_ratio = float(cfg.get("min_ev_saving_ratio", 0.08))

        piece_targets = chosen_eval["piece_targets"]
        proj_stats = chosen_eval["proj_stats"]
        eff_targets_map = {p: dict(chosen_eval["eff_targets_map"][p]) for p in PIECES}
        sec_needed_map = chosen_eval["sec_needed_map"]
        floor_safe_map = chosen_eval["floor_safe_map"]
        floor_req_map = chosen_eval["floor_req_map"]
        urgencies = self._get_attr_urgencies(proj_stats)
        target_sums = proj_stats.get("target_sums", {})
        sum_deficits = proj_stats.get("sum_deficits", {})
        total_sums = proj_stats.get("total_sums", {})

        deficit_attrs = [
            a for a in self.target_counts
            if sum_deficits.get(a, 0.0) > 1e-4
            and sum(1 for p in PIECES if a in eff_targets_map[p]) >= 2
        ]
        if not deficit_attrs:
            return None

        bnb_ev_cache: Dict[Tuple[str, Tuple[Tuple[str, int], ...]], float] = {}
        for _p in PIECES:
            _pa = chosen_eval["pieces_analysis"].get(_p)
            if _pa:
                bnb_ev_cache[(_p, tuple(sorted(eff_targets_map[_p].items())))] = float(_pa["plan"]["expected_modules"])

        any_changed = False
        for _ in range(max_rounds):
            round_changed = False
            for attr in deficit_attrs:
                active_pieces = [p for p in PIECES if attr in eff_targets_map[p]]
                if len(active_pieces) < 2:
                    continue
                base_t = int(self.min_tiers.get(attr, 11))
                t_vals = TIER_VALUES[attr]

                active_curr_vals = []
                curr_tiers = {}
                for p in active_pieces:
                    gear = self.gear_set[p]
                    ct = 0
                    cv = 0.0
                    for ln in gear.lines:
                        if ln.attribute == attr:
                            ct = ln.tier
                            cv = ln.value
                            break
                    curr_tiers[p] = ct
                    active_curr_vals.append(cv)

                fixed_sum = total_sums.get(attr, 0.0) - sum(active_curr_vals)
                need_sum = max(0.0, target_sums.get(attr, 0.0) - fixed_sum)
                if need_sum <= 1e-4:
                    continue

                cost_tables: Dict[str, Dict[int, float]] = {}
                val_tables: Dict[str, Dict[int, float]] = {}
                tier_ranges: List[List[int]] = []
                orig_cost_attr = 0.0
                orig_tiers = {}

                for p in active_pieces:
                    gear = self.gear_set[p]
                    ct = curr_tiers[p]
                    orig_t = int(eff_targets_map[p][attr])
                    orig_tiers[p] = orig_t
                    lo_t = max(1, ct)
                    hi_t = max(lo_t, orig_t, min(max_tier_cap, base_t + tier_bump_cap))
                    c_map: Dict[int, float] = {}
                    v_map: Dict[int, float] = {}
                    cand_tiers = sorted({lo_t, max(lo_t, orig_t)} | set(range(max(lo_t, orig_t - 3), hi_t + 1)))
                    for t in cand_tiers:
                        tmp_targets = dict(eff_targets_map[p])
                        tmp_targets[attr] = t
                        ckey = (p, tuple(sorted(tmp_targets.items())))
                        if ckey in bnb_ev_cache:
                            c_map[t] = bnb_ev_cache[ckey]
                        else:
                            solver = SingleGearDPSolver(
                                tmp_targets, lock_mode=self.lock_mode, strategy_mode=self.strategy_mode,
                                secondary_pool=sec_pool, secondary_needed=sec_needed_map[p],
                                secondary_min_tier=self.secondary_min_tier,
                                inventory_modules=self.inventory_modules, inventory_keys=self.inventory_keys,
                                attr_urgencies=urgencies, floor_safe_attrs=floor_safe_map[p],
                                floor_required_tiers=floor_req_map[p],
                                protect_high_tier=self.protect_high_tier,
                            )
                            plan = solver.get_best_action_for_gear(gear, skip_pmf=True)
                            ev_val = float(plan["expected_modules"])
                            bnb_ev_cache[ckey] = ev_val
                            c_map[t] = ev_val
                        v_map[t] = float(t_vals[max(t, ct) - 1])
                    cost_tables[p] = c_map
                    val_tables[p] = v_map
                    orig_cost_attr += c_map.get(max(lo_t, orig_t), 0.0)
                    tier_ranges.append(sorted(c_map.keys(), key=lambda x, _cm=c_map: (_cm[x], x)))

                m = len(active_pieces)
                suf_max_val = [0.0] * (m + 1)
                suf_min_cost = [0.0] * (m + 1)
                for i in range(m - 1, -1, -1):
                    p_i = active_pieces[i]
                    suf_max_val[i] = suf_max_val[i + 1] + max(val_tables[p_i].values())
                    suf_min_cost[i] = suf_min_cost[i + 1] + min(cost_tables[p_i].values())

                best_cost = orig_cost_attr
                best_assign: Optional[List[int]] = None
                cur_assign = [0] * m

                def _dfs(idx: int, cur_c: float, rem_v: float) -> None:
                    nonlocal best_cost, best_assign
                    if rem_v > suf_max_val[idx] + 1e-4:
                        return
                    if cur_c + suf_min_cost[idx] >= best_cost - 1e-6:
                        return
                    if idx == m:
                        if rem_v <= 1e-4 and cur_c < best_cost - 1e-6:
                            best_cost = cur_c
                            best_assign = list(cur_assign)
                        return
                    p_i = active_pieces[idx]
                    c_m = cost_tables[p_i]
                    v_m = val_tables[p_i]
                    nxt_min = suf_min_cost[idx + 1]
                    for t_cand in tier_ranges[idx]:
                        tc = c_m[t_cand]
                        if cur_c + tc + nxt_min >= best_cost - 1e-6:
                            break
                        cur_assign[idx] = t_cand
                        _dfs(idx + 1, cur_c + tc, max(0.0, rem_v - v_m[t_cand]))

                _dfs(0, 0.0, need_sum)
                if best_assign is not None and (orig_cost_attr - best_cost) >= max(min_ev_abs, orig_cost_attr * min_ev_ratio):
                    for i, p_i in enumerate(active_pieces):
                        if eff_targets_map[p_i][attr] != best_assign[i]:
                            eff_targets_map[p_i][attr] = best_assign[i]
                            round_changed = True
                            any_changed = True
            if not round_changed:
                break

        if not any_changed:
            return None

        cand_eval = self._evaluate_allocation(
            piece_targets, global_stats, piece_potentials, sec_pool,
            baseline_targets=baseline_targets,
            override_eff_targets_map=eff_targets_map,
        )
        cand_ev = round(cand_eval["total_rem_mods"], 1)
        ev_saving = round(orig_ev - cand_ev, 1)
        if ev_saving < max(min_ev_abs, orig_ev * min_ev_ratio):
            return None
        cand_p50, cand_p90 = self._compute_global_p50_p90(cand_eval["global_pmf_pairs"], cand_ev)
        if cand_p90 > orig_p90:
            return None
        return cand_eval, cand_ev, cand_p50, cand_p90

    def compute_next_best_action(self) -> Dict[str, Any]:
        """Find globally optimal next piece, action, per-slot locks, cost budgets, and decision tree."""
        global_stats = self.get_global_stats()
        piece_potentials = self.compute_piece_potentials(global_stats)
        ceiling_analysis = self.compute_ceiling_analysis(global_stats=global_stats, potentials=piece_potentials)

        if not self.target_counts:
            return self._terminal_action_payload("no_targets", piece_potentials, global_stats, ceiling_analysis)
        if global_stats["is_all_satisfied"]:
            return self._terminal_action_payload("completed", piece_potentials, global_stats, ceiling_analysis)

        sec_pool = self.secondary_attrs if self.is_secondary_enabled else []
        baseline_targets = self.allocate_targets_to_pieces(global_stats)
        baseline_eval = self._evaluate_allocation(baseline_targets, global_stats, piece_potentials, sec_pool)
        baseline_ev = round(baseline_eval["total_rem_mods"], 1)
        baseline_keys = int(round(baseline_eval["total_rem_keys"]))
        baseline_p50, baseline_p90 = self._compute_global_p50_p90(baseline_eval["global_pmf_pairs"], baseline_ev)

        chosen_eval = baseline_eval
        chosen_ev = baseline_ev
        chosen_p50 = baseline_p50
        chosen_p90 = baseline_p90
        global_reallocation: Dict[str, Any] = {"active": False, "moves": [], "summary": ""}

        candidates = self._generate_global_allocation_candidates(baseline_targets, global_stats, baseline_eval["pinned_pieces"])
        if candidates:
            best_cand = None
            for cand_targets in candidates:
                cand_sig = self._allocation_primary_sig(cand_targets, self.target_counts)
                cand_eval = self._evaluate_allocation(cand_targets, global_stats, piece_potentials, sec_pool, baseline_targets=baseline_targets)
                cand_ev = round(cand_eval["total_rem_mods"], 1)
                cand_keys = int(round(cand_eval["total_rem_keys"]))
                ev_saving = round(baseline_ev - cand_ev, 1)
                if ev_saving < 3.0:
                    continue
                if self.lock_mode == "key" and cand_keys > baseline_keys and ev_saving < 5.0:
                    continue
                cand_p50, cand_p90 = self._compute_global_p50_p90(cand_eval["global_pmf_pairs"], cand_ev)
                if cand_p90 > baseline_p90:
                    continue
                p90_saving = baseline_p90 - cand_p90
                if not (ev_saving >= min(10.0, max(5.0, baseline_ev * 0.06)) or (ev_saving >= 3.0 and p90_saving >= 20)):
                    continue
                rank_key = (cand_ev, cand_p90, cand_keys, cand_sig)
                if best_cand is None or rank_key < best_cand[0]:
                    best_cand = (rank_key, cand_eval, cand_ev, cand_p50, cand_p90, ev_saving, p90_saving)

            if best_cand is not None:
                _, chosen_eval, chosen_ev, chosen_p50, chosen_p90, win_ev_sav, win_p90_sav = best_cand
                chosen_targets = chosen_eval["piece_targets"]
                moves: List[Dict[str, str]] = []
                for attr in self.target_counts:
                    from_ps = [p for p in PIECES if (attr in baseline_targets.get(p, {})) and (attr not in chosen_targets.get(p, {}))]
                    to_ps = [p for p in PIECES if (attr not in baseline_targets.get(p, {})) and (attr in chosen_targets.get(p, {}))]
                    for fp, tp in zip(from_ps, to_ps):
                        moves.append({
                            "attr": attr,
                            "attr_short": ATTRIBUTE_SHORT_CN.get(attr, attr),
                            "from_piece": fp,
                            "from_piece_name": PIECE_NAMES_CN[fp],
                            "to_piece": tp,
                            "to_piece_name": PIECE_NAMES_CN[tp],
                        })
                move_str = "、".join(
                    f"将【{m['attr_short']}】从{m['from_piece_name']}挪至{m['to_piece_name']}"
                    for m in moves
                )
                if move_str:
                    summary = f"{move_str}，全套总期望省 ~{win_ev_sav} 石"
                    if win_p90_sav > 0:
                        summary += f"（P90 降 {win_p90_sav} 石：{baseline_p90}→{chosen_p90} 石）"
                else:
                    summary = f"全套重分配总期望省 ~{win_ev_sav} 石"
                global_reallocation = {
                    "active": True,
                    "ev_saving": win_ev_sav,
                    "p90_saving": win_p90_sav,
                    "baseline_ev": baseline_ev,
                    "optimized_ev": chosen_ev,
                    "baseline_p90": baseline_p90,
                    "optimized_p90": chosen_p90,
                    "moves": moves,
                    "summary": summary,
                }

        # v1.4.0 Lightweight Per-Attribute Alternating Branch & Bound for Asymmetric Tier Allocation
        bnb_cfg = ASYMMETRIC_BNB_CFG or {}
        if self.strategy_mode in (bnb_cfg.get("enabled_modes") or ["speed"]):
            bnb_res = self._optimize_asymmetric_tiers_bnb(
                chosen_eval, chosen_ev, chosen_p90, global_stats, piece_potentials, sec_pool,
                baseline_targets if global_reallocation["active"] else None,
            )
            if bnb_res is not None:
                chosen_eval, chosen_ev, chosen_p50, chosen_p90 = bnb_res

        pieces_analysis = chosen_eval["pieces_analysis"]
        piece_cost_budgets = chosen_eval["piece_cost_budgets"]
        piece_lock_maps = chosen_eval["piece_lock_maps"]
        piece_actions = chosen_eval["piece_actions"]
        target_details_map = chosen_eval["target_details_map"]
        total_rem_mods = chosen_eval["total_rem_mods"]
        total_rem_keys = chosen_eval["total_rem_keys"]
        global_pmf_pairs = chosen_eval["global_pmf_pairs"]

        chosen_proj_stats = chosen_eval.get("proj_stats", global_stats)
        pieces_with_sub2_satisfied = [p for p in PIECES if pieces_analysis[p]["currently_satisfied"] < min(2, len(pieces_analysis[p]["assigned_targets"]))]
        best_p, best_score = None, -9999.0
        for p in PIECES:
            analysis = pieces_analysis[p]
            if analysis["needed_gain"] == 0 or analysis["plan"]["recommended_action"] == "none" or (analysis["plan"]["recommended_action"] == "reset_attributes" and analysis["plan"]["expected_modules"] <= 0.0):
                continue
            score = self._score_piece_candidate(p, analysis, chosen_proj_stats, pieces_with_sub2_satisfied)
            if score > best_score:
                best_score, best_p = score, p

        if not best_p:
            best_p = next((p for p in PIECES if pieces_analysis[p]["needed_gain"] > 0), PIECES[0])

        best_analysis = pieces_analysis[best_p]
        best_plan = best_analysis["plan"]
        chosen_gear = self.gear_set[best_p]
        recommended_locks = list(best_plan["lock_indices"])
        lock_types_raw = dict(best_plan.get("lock_types", {}))
        lock_details_raw = dict(best_plan.get("lock_details", {}))

        best_allow_unlock = set(best_plan.get("allow_unlock_perm") or [])
        if best_plan["recommended_action"] == "change_effects":
            for idx, line in enumerate(chosen_gear.lines):
                if line.lock_type == "module" and idx not in best_allow_unlock:
                    if idx not in recommended_locks and len(recommended_locks) < 2:
                        recommended_locks.append(idx)
                        lock_types_raw[idx] = "module"
                        lock_details_raw.setdefault(idx, {
                            "lock_type": "module", "existing_perm": True, "lock_pos": len(recommended_locks),
                            "perm_module_fee": 0, "key_per_roll": 0, "n_hold": 0.0, "reason": "已有永久锁 (0新增成本)",
                        })
                    elif idx in recommended_locks:
                        lock_types_raw[idx] = "module"
                        lock_details_raw.setdefault(idx, {
                            "lock_type": "module", "existing_perm": True, "lock_pos": len(recommended_locks),
                            "perm_module_fee": 0, "key_per_roll": 0, "n_hold": 0.0, "reason": "已有永久锁 (0新增成本)",
                        })
        recommended_locks.sort()

        recommended_unlocks = [
            idx for idx, line in enumerate(chosen_gear.lines)
            if idx not in recommended_locks and line.lock_type in ("key", "module", "locked")
            and (line.lock_type != "module" or best_plan["recommended_action"] == "reset_attributes" or idx in best_allow_unlock)
        ]
        recommended_lock_map = {str(idx): lock_types_raw.get(idx, "key") for idx in recommended_locks}
        recommended_lock_details = [
            {
                "slot": idx, "attr": chosen_gear.lines[idx].attribute,
                "attr_short": ATTRIBUTE_SHORT_CN.get(chosen_gear.lines[idx].attribute, chosen_gear.lines[idx].attribute or "空槽"),
                "tier": chosen_gear.lines[idx].tier, "lock_type": lock_details_raw.get(idx, {}).get("lock_type", "key"),
                "existing_perm": lock_details_raw.get(idx, {}).get("existing_perm", False),
                "perm_module_fee": lock_details_raw.get(idx, {}).get("perm_module_fee", 0),
                "key_per_roll": lock_details_raw.get(idx, {}).get("key_per_roll", 0),
                "n_hold": lock_details_raw.get(idx, {}).get("n_hold", 0.0), "reason": lock_details_raw.get(idx, {}).get("reason", ""),
            }
            for idx in recommended_locks
        ]

        best_budget = piece_cost_budgets.get(best_p) or self._default_piece_budget("satisfied")
        grad_p90, grad_p95 = best_budget["graduation"]["p90_modules"], best_budget["graduation"]["p95_modules"]
        short_mods, short_p90, short_p95 = best_budget["short_term"]["expected_modules"], best_budget["short_term"]["p90_modules"], best_budget["short_term"]["p95_modules"]
        speed_warning = self._compute_speed_endgame_warning(False)
        if self.inventory_modules is not None and global_pmf_pairs:
            total_shift = sum(int(s or 0) for _, s in global_pmf_pairs)
            rem_budget = int(math.floor(float(self.inventory_modules))) - total_shift
            if rem_budget < 0:
                global_exact_cdf_prob = 0.0
            else:
                g_pmf, g_shift = convolve_sparse_pmfs(global_pmf_pairs, max_cap=min(4000, rem_budget))
                global_exact_cdf_prob = pmf_cdf_at(g_pmf, self.inventory_modules, shift=g_shift)
        else:
            global_exact_cdf_prob = 1.0
        rationale = self._build_rationale(best_p, chosen_gear, best_analysis, best_plan, global_stats, recommended_unlocks, recommended_lock_details, grad_p90, grad_p95, speed_warning, global_reallocation=global_reallocation)
        s2_hints = best_plan.get("s2_policy_hints") if best_plan["recommended_action"] == "reset_attributes" else None
        high_tier_discard = best_plan.get("high_tier_discard") if best_plan["recommended_action"] == "change_effects" else None
        decision_tree = self._build_decision_tree(best_p, chosen_gear, best_plan, best_analysis["target_details"], recommended_locks, s2_hints)

        return {
            "status": "ready", "recommended_piece": best_p, "recommended_piece_name": PIECE_NAMES_CN[best_p],
            "action_type": best_plan["recommended_action"],
            "action_name": (
                "【变更效果】(Change Effects)"
                if best_plan["recommended_action"] == "change_effects"
                else ("【重新设置数值】(Reset Attributes)" if best_plan["recommended_action"] == "reset_attributes" else "暂无可执行操作")
            ),
            "locks": recommended_locks, "unlocks": recommended_unlocks,
            "recommended_lock_map": recommended_lock_map, "recommended_lock_details": recommended_lock_details,
            "piece_lock_maps": piece_lock_maps, "piece_actions": piece_actions,
            "recommended_targets": best_analysis["target_details"], "piece_targets_details": target_details_map,
            "piece_potentials": piece_potentials, "piece_cost_budgets": piece_cost_budgets,
            "speed_endgame_warning": speed_warning,
            "cost_per_roll": best_plan["cost_per_roll"], "key_cost_per_roll": best_plan.get("key_cost_per_roll", 0),
            "perm_module_lock_cost": best_plan.get("perm_module_lock_cost", 0),
            "stage1_modules": best_plan["stage1_modules"], "stage1_keys": best_plan["stage1_keys"],
            "stage2_modules": best_plan["stage2_modules"], "stage2_keys": best_plan["stage2_keys"],
            "expected_modules": best_plan["expected_modules"], "expected_keys": best_plan["expected_keys"],
            "short_term_modules": short_mods, "short_term_p90_modules": short_p90, "short_term_p95_modules": short_p95,
            "graduation_p90_modules": grad_p90, "graduation_p95_modules": grad_p95,
            "piece_exact_cdf_prob": best_plan.get("exact_cdf_prob", 1.0),
            "global_exact_cdf_prob": global_exact_cdf_prob,
            "total_remaining_modules": round(total_rem_mods, 1), "total_remaining_keys": int(round(total_rem_keys)),
            "total_remaining_p50_modules": chosen_p50, "total_remaining_p90_modules": chosen_p90,
            "global_reallocation": global_reallocation,
            "formula_modules": best_plan["formula_modules"], "formula_keys": best_plan["formula_keys"],
            "lock_mode": self.lock_mode, "strategy_mode": self.strategy_mode,
            "rationale": rationale, "decision_tree": decision_tree,
            "s2_policy_hints": s2_hints, "high_tier_discard": high_tier_discard,
            "protect_high_tier": self.protect_high_tier,
            "global_stats": global_stats, "ceiling_analysis": ceiling_analysis, "pieces_analysis": pieces_analysis,
        }

    def _build_decision_tree(
        self, piece: str, gear: GearState, plan: Dict[str, Any],
        target_details: List[Dict[str, Any]], recommended_locks: List[int],
        s2_hints: Optional[Dict[str, Any]] = None,
    ) -> List[Dict[str, str]]:
        """Generate compact 3-row dynamic If-Then branches referencing dynamic remaining thresholds."""
        tree: List[Dict[str, str]] = []
        if plan["recommended_action"] == "reset_attributes":
            unmet_td = [td for td in target_details if td["status"] != "satisfied"]
            hints = s2_hints or {}
            h_slots = hints.get("slots") or []
            unmet_slots = [hs for hs in h_slots if hs.get("tier_class") != "S"]
            if unmet_slots:
                hit_txt = " / ".join(f"#{hs['slot'] + 1} {hs['attr_short']} T{hs['req_tier']}+" for hs in unmet_slots[:2])
                cond_hit = f"洗出 {hit_txt}"
            elif unmet_td:
                req_strs = [
                    f"{td['attr_short']} ≥{td['min_value']:.1f}% (T{td['min_tier']}+)" if td["is_reduced_by_sum"] else f"{td['attr_short']} T{td['min_tier']}+"
                    for td in unmet_td[:2]
                ]
                cond_hit = f"洗出 {' / '.join(req_strs)}"
            else:
                cond_hit = "待提阶词条洗到达标线"
            if hints.get("active"):
                seek = [hs for hs in h_slots if hs["status"] == "seek_downgrade"]
                hold = [hs for hs in h_slots if hs["status"] == "hold_low"]
                delayed = [hs for hs in h_slots if hs["status"] == "delayed_unlock"]
                tree.append({"tag": "命中", "condition": cond_hit, "action": "点【应用】，达标槽按提示上锁", "type": "success"})
                if seek:
                    names = "、".join(f"#{hs['slot'] + 1}" for hs in seek)
                    tree.append({"tag": "降阶", "condition": f"没中，但 {names} 掉到 T1~T5", "action": "点【应用】降到低档，下抽更易中", "type": "downgrade"})
                if hold or seek:
                    tree.append({"tag": "维持", "condition": "没中，且落在 T6 以上", "action": "点【保留】守住低档", "type": "retry"})
                if delayed:
                    names = "、".join(f"#{hs['slot'] + 1}" for hs in delayed)
                    tree.append({"tag": "缓锁", "condition": f"{names} 已达标但先不锁", "action": "只看难槽决定【应用】/【保留】", "type": "pivot"})
                return tree[:4]
            tree.extend([
                {"tag": "命中", "condition": cond_hit, "action": "点【应用】，达标后上锁", "type": "success"},
                {"tag": "未中", "condition": "没洗到达标线", "action": "一般点【保留】；拿不准就用判定器", "type": "retry"},
            ])
        else:
            pri_missing = [td for td in target_details if td["status"] == "missing" and not td["is_secondary"]]
            open_slot_cnt = 3 - len(recommended_locks)
            if pri_missing:
                m0 = pri_missing[0]
                req_suffix = f" (需≥{m0['min_value']:.1f}%/T{m0['min_tier']}+)" if m0["is_reduced_by_sum"] else ""
                other_names = "、".join(td["attr_short"] for td in pri_missing[:2])
                if open_slot_cnt <= 1:
                    tree.append({"tag": "命中", "condition": f"若空位洗出 {other_names}{req_suffix}", "action": "【应用新效果】，视阶决定毕业或微调", "type": "success"})
                else:
                    tree.append({"tag": "命中", "condition": f"若 2/3 槽洗出 {other_names}{req_suffix}", "action": "【应用并转锁】稀有后槽，续洗余位", "type": "success"})
            else:
                tree.append({"tag": "命中", "condition": "若 2/3 槽出现候选副词条", "action": "【应用并锁后槽】补齐 12 词条", "type": "success"})

            if 0 not in recommended_locks and pri_missing:
                tree.append({"tag": "1槽", "condition": f"若仅 1 槽出 {pri_missing[0]['attr_short']} 白字 (<T12)", "action": "留待收尾再取或 T12+ 再锁，防锁死 1 槽", "type": "pivot"})
            else:
                tree.append({"tag": "副池", "condition": "若后槽出现暴击/暴伤等通用强词条", "action": "视本件锁位富余与否决定转洗他件", "type": "pivot"})
            tree.append({"tag": "未中", "condition": "若全为无关杂词条或少于现有有效条数", "action": "【维持原效果】不退步，继续洗", "type": "retry"})
        return tree[:3]
