"""
Piece Potential Scoring, Ceiling Analysis, Endgame Warning, and Default Cost Budgets.
"""

from typing import Any, Dict, List, Optional

from .constants import (
    ATTRIBUTE_PRIORITIES,
    ATTRIBUTE_SHORT_CN,
    PIECES,
    PIECE_NAMES_CN,
    REAR_DUAL_SYNERGY_BONUS,
    SLOT_POSITION_VALUES,
    SPEED_ENDGAME_WARNING_CFG,
    compute_slot_potential_score,
    get_potential_grade,
)


class PotentialAnalysisMixin:
    """Target-aware piece potential scoring, ceiling insights, and speed endgame guard."""

    def compute_piece_potentials(
        self, global_stats: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Compute Target-Aware Potential Score (S_piece & grade SSS/S/A/B/C) for all 4 gear pieces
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
                    line_text = f"{idx + 1}槽({chance_str}): 空 0分"
                elif pot["inversion_penalty"]:
                    line_text = f"{idx + 1}槽({chance_str}) {attr_short} T{line.tier}: {pot['score']:.0f}分 倒挂×0.35"
                elif pot["score"] > 0:
                    line_text = f"{idx + 1}槽({chance_str}) {attr_short} T{line.tier}: {pot['score']:.0f}分"
                else:
                    line_text = f"{idx + 1}槽({chance_str}) {attr_short} T{line.tier}: 0分 (非目标)"

                slot_details.append({
                    "slot": idx,
                    "attr": attr,
                    "attr_short": attr_short,
                    "tier": line.tier,
                    "score": round(pot["score"], 1),
                    "is_primary": pot["is_primary"],
                    "is_secondary": pot["is_secondary"],
                    "inversion_penalty": pot["inversion_penalty"],
                    "text": line_text,
                })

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

    def compute_ceiling_analysis(
        self,
        global_stats: Optional[Dict[str, Any]] = None,
        potentials: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """
        Evaluate long-term god-tier potential (Ceiling) of all 4 pieces,
        enriched with Target-Aware Potential Score.
        """
        if potentials is None:
            potentials = self.compute_piece_potentials(global_stats=global_stats)
        analysis: Dict[str, Any] = {}
        total_ceiling_score = 0.0

        for p in PIECES:
            gear = self.gear_set[p]
            score = 0.0
            slot_insights: List[Dict[str, Any]] = []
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
                        "status": "empty",
                    })
                    continue

                prio = ATTRIBUTE_PRIORITIES.get(line.attribute, 10)
                tier_mult = 1.0 + (line.tier - 11) * 0.15
                score += s_mult * prio * max(0.5, tier_mult)
                attr_short = ATTRIBUTE_SHORT_CN.get(line.attribute, line.attribute)

                is_primary_target = line.attribute in self.target_counts
                if s_idx == 2:
                    if is_primary_target:
                        text, status = f"{s_name} ({s_chance}): {attr_short} T{line.tier} 极品后置 (必锁)", "god_tier"
                    else:
                        text, status = f"{s_name} ({s_chance}): {attr_short} T{line.tier}", "good"
                elif s_idx == 1:
                    if is_primary_target:
                        text, status = f"{s_name} ({s_chance}): {attr_short} T{line.tier} 优良可用", "good"
                    else:
                        text, status = f"{s_name} ({s_chance}): {attr_short} T{line.tier}", "normal"
                else:
                    if is_primary_target and line.tier < 12:
                        has_inversion_warning = True
                        text, status = f"{s_name} ({s_chance}): {attr_short} T{line.tier} 白字勿锁 (防前置倒挂)", "inversion"
                    elif line.tier >= 12:
                        text, status = f"{s_name} ({s_chance}): {attr_short} T{line.tier} 蓝黑极品", "god_tier"
                    else:
                        text, status = f"{s_name} ({s_chance}): {attr_short} T{line.tier}", "normal"

                slot_insights.append({
                    "slot": s_idx,
                    "slot_name": s_name,
                    "text": text,
                    "status": status,
                })

            pot_piece = potentials[p]
            grade_suffix = (
                "天选毕业"
                if pot_piece["grade"] == "SSS"
                else ("潜力优良" if pot_piece["grade"] in ("S", "A") else "待洗胚子")
            )
            analysis[p] = {
                "piece": p,
                "piece_name": PIECE_NAMES_CN[p],
                "ceiling_score": round(score, 1),
                "potential_score": pot_piece["score"],
                "grade": f"{pot_piece['grade']} ({grade_suffix})",
                "grade_short": pot_piece["grade"],
                "has_inversion_warning": has_inversion_warning or pot_piece["has_inversion"],
                "insights": slot_insights,
            }
            total_ceiling_score += pot_piece["score"]

        return {"total_score": round(total_ceiling_score, 1), "pieces": analysis}

    def _compute_speed_endgame_warning(self, is_all_satisfied: bool = False) -> Dict[str, Any]:
        """Warn when using Speed mode on high-spec endgame targets (>=8 lines, avg >=T10)."""
        total_lines = sum(self.target_counts.values())
        if total_lines > 0:
            weighted_sum = sum(
                cnt * self.min_tiers.get(attr, 11)
                for attr, cnt in self.target_counts.items()
            )
            avg_tier = round(weighted_sum / total_lines, 2)
        else:
            avg_tier = 0.0

        min_lines = int(SPEED_ENDGAME_WARNING_CFG.get("min_lines", 8))
        min_avg_tier = float(SPEED_ENDGAME_WARNING_CFG.get("min_avg_tier", 10.0))
        active = (
            self.strategy_mode == "speed"
            and total_lines >= min_lines
            and avg_tier >= min_avg_tier
            and not is_all_satisfied
        )
        reason = (
            f"当前目标共 {total_lines} 条主词条、均阶 T{avg_tier:.1f}（≥{min_lines}条且≥T{int(min_avg_tier)} 属高配终局目标）。"
            "【速成达标】虽可更快凑数，但可能锁住低上限的 1 槽白字或次优后槽，不利于后期提阶毕业；建议切换为【极限上限】。"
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
        """Return default zeroed piece cost budget payload for no_targets/satisfied pieces."""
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
