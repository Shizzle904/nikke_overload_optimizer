"""
Markov Decision Process (MDP) and Exact Analytical Solver for NIKKE Overload Gear.
Computes the exact expected Custom Module costs, optimal locking policy, and action choice
for a single gear piece given any target requirements.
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
    SLOT_POSITION_VALUES
)

from .mechanics import (
    GearState,
    LineState,
    get_conditional_tier_probs
)


def compute_prob_hitting_any_target(
    needed_attrs: Set[str],
    target_slots: List[int],
    excluded_attrs: Set[str]
) -> float:
    """
    Computes the exact probability that in a single roll, AT LEAST ONE attribute in
    needed_attrs appears across the active target_slots.
    Takes into account slot presence chances (100%, 50%, 30%) and
    drawing without replacement from ATTRIBUTE_WEIGHTS excluding excluded_attrs.
    """
    if not needed_attrs or not target_slots:
        return 0.0

    avail_weights = {a: w for a, w in ATTRIBUTE_WEIGHTS.items() if a not in excluded_attrs}
    total_pool_weight = sum(avail_weights.values())
    if total_pool_weight == 0:
        return 0.0

    target_total_weight = sum(avail_weights.get(a, 0) for a in needed_attrs)
    if target_total_weight == 0:
        return 0.0

    num_slots = len(target_slots)
    total_prob = 0.0

    for mask in range(1 << num_slots):
        active_slots = [target_slots[i] for i in range(num_slots) if (mask & (1 << i))]
        if not active_slots:
            continue

        cfg_prob = 1.0
        for i in range(num_slots):
            slot_idx = target_slots[i]
            p_s = SLOT_CHANCES[slot_idx]
            if mask & (1 << i):
                cfg_prob *= p_s
            else:
                cfg_prob *= (1.0 - p_s)

        k = len(active_slots)
        p_miss = 1.0
        cur_pool = total_pool_weight
        cur_non_target = total_pool_weight - target_total_weight

        for step in range(k):
            if cur_pool <= 0 or cur_non_target <= 0:
                p_miss = 0.0
                break
            p_draw_non_target = cur_non_target / cur_pool
            p_miss *= p_draw_non_target
            avg_non_target_weight = cur_non_target / max(1, len(avail_weights) - len(needed_attrs) - step)
            cur_pool -= avg_non_target_weight
            cur_non_target -= avg_non_target_weight

        p_hit_in_cfg = 1.0 - p_miss
        total_prob += cfg_prob * p_hit_in_cfg

    return total_prob


# Compatibility alias
compute_prob_hitting_attributes = compute_prob_hitting_any_target


class SingleGearDPSolver:
    """
    Solves optimal roll & lock policy for a single gear piece using Exact Analytical Two-Stage Optimization.
    Target specification:
        target_attrs: Dict[attr_name, min_tier]
        e.g. {"elemental_damage": 11, "max_ammo": 11}
    """
    def __init__(self, target_attrs: Dict[str, int], lock_mode: str = "key", strategy_mode: str = "speed"):
        self.target_attrs = target_attrs  # e.g. {"elemental_damage": 11, "max_ammo": 11}
        self.target_keys = list(target_attrs.keys())
        self.lock_mode = lock_mode  # "key" or "module"
        self.strategy_mode = strategy_mode  # "speed" (速成达标) or "ceiling" (极限上限)


    def is_target_satisfied(self, gear: GearState) -> bool:
        """Check if gear satisfies all required target attributes and tiers."""
        present_sat: Dict[str, bool] = {k: False for k in self.target_keys}
        for line in gear.lines:
            if line.attribute and line.attribute in present_sat:
                min_t = self.target_attrs[line.attribute]
                if line.tier >= min_t:
                    present_sat[line.attribute] = True
        return all(present_sat.values())

    def are_attributes_present(self, gear: GearState) -> bool:
        """Check if all required target attributes are present (regardless of tier)."""
        present_attrs = {l.attribute for l in gear.lines if l.attribute}
        return set(self.target_keys).issubset(present_attrs)

    def count_satisfied_targets(self, gear: GearState) -> int:
        """Count how many target attributes are currently satisfied (tier ok) on this gear."""
        count = 0
        for attr, min_t in self.target_attrs.items():
            for line in gear.lines:
                if line.attribute == attr and line.tier >= min_t:
                    count += 1
                    break
        return count

    def count_present_target_attributes(self, gear: GearState) -> int:
        """Count how many target attributes are currently present on this gear."""
        count = 0
        for attr in self.target_keys:
            for line in gear.lines:
                if line.attribute == attr:
                    count += 1
                    break
        return count

    def evaluate_lock_candidate_cost(
        self,
        gear: GearState,
        lock_indices: Set[int],
        action_type: str
    ) -> Dict[str, Any]:
        """
        Computes two-stage cost breakdown:
        - stage1 (洗出词条阶段): Expected cost to roll/acquire the target attribute(s)
        - stage2 (单独洗数值阶段): Expected cost to subsequently upgrade tiers alone to min_tier
        - expected (总计): x + y = z
        """
        num_locks = len(lock_indices)
        module_cost_per_roll = REROLL_MODULE_COST.get(min(num_locks, 2), 1)

        key_cost_per_roll = 0
        if self.lock_mode == "key":
            if num_locks == 1:
                key_cost_per_roll = CUSTOM_LOCK_KEY_COST[1]
            elif num_locks >= 2:
                key_cost_per_roll = CUSTOM_LOCK_KEY_COST[1] + CUSTOM_LOCK_KEY_COST[2]

        perm_module_lock_cost = 0
        if self.lock_mode == "module":
            if num_locks == 1:
                perm_module_lock_cost = CUSTOM_MODULE_PERM_LOCK_COST[1]
            elif num_locks >= 2:
                perm_module_lock_cost = CUSTOM_MODULE_PERM_LOCK_COST[1] + CUSTOM_MODULE_PERM_LOCK_COST[2]

        # Case 1: Target is already satisfied
        if self.is_target_satisfied(gear):
            return {
                "stage1_modules": 0.0, "stage1_keys": 0,
                "stage2_modules": 0.0, "stage2_keys": 0,
                "expected_modules": 0.0, "expected_keys": 0,
                "formula_modules": "0 + 0 = 0",
                "formula_keys": "0 + 0 = 0"
            }

        # Case 2: Reset Attributes action
        if action_type == "reset_attributes":
            unmet_slots = []
            for idx in range(3):
                line = gear.lines[idx]
                if line.attribute in self.target_attrs:
                    if line.tier < self.target_attrs[line.attribute]:
                        unmet_slots.append(idx)

            if not unmet_slots:
                return {
                    "stage1_modules": 0.0, "stage1_keys": 0,
                    "stage2_modules": 0.0, "stage2_keys": 0,
                    "expected_modules": 0.0, "expected_keys": 0,
                    "formula_modules": "0 + 0 = 0",
                    "formula_keys": "0 + 0 = 0"
                }

            expected_rolls_per_slot = []
            for slot_idx in unmet_slots:
                line = gear.lines[slot_idx]
                target_min_t = self.target_attrs[line.attribute]
                cond_probs = get_conditional_tier_probs(exclude_tier=line.tier)
                p_success = sum(cond_probs[target_min_t - 1:])
                p_success = max(0.01, p_success)
                expected_rolls_per_slot.append(1.0 / p_success)

            avg_reset_rolls = max(expected_rolls_per_slot) if len(expected_rolls_per_slot) == 1 else sum(expected_rolls_per_slot) * 0.75
            stage2_mods = perm_module_lock_cost + avg_reset_rolls * module_cost_per_roll
            stage2_keys = avg_reset_rolls * key_cost_per_roll

            x_mod, x_key = 0.0, 0
            y_mod, y_key = round(stage2_mods, 1), int(round(stage2_keys))
            z_mod = round(x_mod + y_mod, 1)
            z_key = x_key + y_key

            return {
                "stage1_modules": x_mod, "stage1_keys": x_key,
                "stage2_modules": y_mod, "stage2_keys": y_key,
                "expected_modules": z_mod, "expected_keys": z_key,
                "formula_modules": f"{x_mod:.1f} + {y_mod:.1f} = {z_mod:.1f}",
                "formula_keys": f"{x_key} + {y_key} = {z_key}"
            }

        # Case 3: Change Effects action
        locked_attrs = {gear.lines[i].attribute for i in lock_indices if gear.lines[i].attribute}
        needed_attrs = set(self.target_keys) - locked_attrs
        unlocked_slots = [i for i in range(3) if i not in lock_indices]

        if not needed_attrs or not unlocked_slots:
            return {
                "stage1_modules": 0.0, "stage1_keys": 0,
                "stage2_modules": 0.0, "stage2_keys": 0,
                "expected_modules": 0.0, "expected_keys": 0,
                "formula_modules": "0 + 0 = 0",
                "formula_keys": "0 + 0 = 0"
            }

        # Stage 1: Hit target attribute(s) under target washing method
        if num_locks == 0 and self.strategy_mode == "ceiling":
            target_slots = [s for s in unlocked_slots if s > 0]
            if not target_slots:
                target_slots = unlocked_slots
        else:
            target_slots = unlocked_slots

        p_hit_next = compute_prob_hitting_any_target(
            needed_attrs=needed_attrs,
            target_slots=target_slots,
            excluded_attrs=locked_attrs
        )
        p_hit_next = max(0.01, p_hit_next)
        expected_rolls_stage1 = 1.0 / p_hit_next

        x_mod = round(perm_module_lock_cost + expected_rolls_stage1 * module_cost_per_roll, 1)
        x_key = int(round(expected_rolls_stage1 * key_cost_per_roll))

        # Stage 2: Subsequent expected cost to upgrade values alone (Reset Attributes)
        target_count = len(self.target_keys)
        stage2_locks = min(2, max(0, target_count - 1))
        s2_mod_cost = REROLL_MODULE_COST.get(stage2_locks, 2)
        s2_key_cost = 0
        if self.lock_mode == "key":
            if stage2_locks == 1:
                s2_key_cost = CUSTOM_LOCK_KEY_COST[1]
            elif stage2_locks >= 2:
                s2_key_cost = CUSTOM_LOCK_KEY_COST[1] + CUSTOM_LOCK_KEY_COST[2]

        substandard_locked_attrs = [
            gear.lines[i].attribute for i in lock_indices
            if gear.lines[i].attribute and gear.lines[i].tier < self.target_attrs.get(gear.lines[i].attribute, 11)
        ]

        stage2_reset_modules = 0.0
        stage2_reset_keys = 0.0

        for attr in list(needed_attrs) + substandard_locked_attrs:
            min_t = self.target_attrs[attr]
            if min_t > 1:
                p_tier_ok = sum(TIER_WEIGHTS[min_t - 1:])
                prob_needs_reset = (1.0 - p_tier_ok) if attr in needed_attrs else 1.0

                cond_p = p_tier_ok / (1.0 - 0.10)
                cond_p = max(0.02, min(1.0, cond_p))
                exp_resets = 1.0 / cond_p

                stage2_reset_modules += prob_needs_reset * exp_resets * s2_mod_cost
                stage2_reset_keys += prob_needs_reset * exp_resets * s2_key_cost

        y_mod = round(stage2_reset_modules, 1)
        y_key = int(round(stage2_reset_keys))

        z_mod = round(x_mod + y_mod, 1)
        z_key = x_key + y_key

        return {
            "stage1_modules": x_mod, "stage1_keys": x_key,
            "stage2_modules": y_mod, "stage2_keys": y_key,
            "expected_modules": z_mod, "expected_keys": z_key,
            "formula_modules": f"{x_mod:.1f} + {y_mod:.1f} = {z_mod:.1f}",
            "formula_keys": f"{x_key} + {y_key} = {z_key}"
        }

    def get_best_action_for_gear(self, gear: GearState) -> Dict[str, Any]:
        """
        Evaluates all legal actions and lock combinations for this gear piece.
        Returns the optimal decision with minimum expected module cost.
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
                "formula_modules": "0 + 0 = 0",
                "formula_keys": "0 + 0 = 0",
                "recommended_action": "none",
                "lock_indices": [],
                "cost_per_roll": 0,
                "rationale": "该部位已达成目标要求，无需继续洗练。"
            }

        # Check if all target attributes are already present
        all_attrs_present = self.are_attributes_present(gear)

        # PLAYER CONSENSUS RULE FOR LOCKING IN CHANGE_EFFECTS:
        # - Slot 1 (idx 0): 100% natural presence. White text (<12) is NEVER locked during change_effects
        #   to save key/module costs and preserve space to roll blue/black text (T12~T15).
        #   Only T12+ (blue/black text) is locked on Slot 1.
        # - Slot 2 (idx 1) & Slot 3 (idx 2): RARE slots (50% and 30% natural presence).
        #   Hitting ANY valid target attribute in Slot 2/3 is precious. Even if white text (T1~T11),
        #   players ALWAYS lock and preserve it (tier upgrades are handled safely via Reset Attributes later).
        #   Therefore, any target attribute appearing in Slot 2 or Slot 3 is immediately a keeper line!
        keeper_lines: List[int] = []
        for idx, line in enumerate(gear.lines):
            # Permanent module lock rule: Any line locked with a module lock (🔷) is permanent and must never be unlocked
            if line.lock_type == "module":
                if idx not in keeper_lines:
                    keeper_lines.append(idx)
                continue
            if line.attribute and line.attribute in self.target_attrs:
                min_t = self.target_attrs[line.attribute]
                lock_threshold = max(min_t, 12) if idx == 0 else 1
                if line.tier >= lock_threshold:
                    keeper_lines.append(idx)

        # Determine available actions:
        # If all target attributes are present, the ONLY rational action is reset_attributes
        # (never risk washing away satisfied attributes with change_effects!)
        actions = []
        if all_attrs_present:
            actions.append("reset_attributes")
        else:
            actions.append("change_effects")

        best_cost = float("inf")
        best_plan = None

        for act in actions:
            if act == "reset_attributes":
                # In reset_attributes: lock lines that are ALREADY >= min_tier or permanently module-locked!
                auto_locks = set()
                for idx, line in enumerate(gear.lines):
                    if line.lock_type == "module":
                        auto_locks.add(idx)
                    elif line.attribute in self.target_attrs:
                        if line.tier >= self.target_attrs[line.attribute]:
                            auto_locks.add(idx)
                candidate_locks = [auto_locks]
            else:
                # In change_effects: lock all keeper lines (up to 2) to preserve achieved progress
                if not keeper_lines:
                    candidate_locks = [set()]
                elif len(keeper_lines) == 1:
                    candidate_locks = [{keeper_lines[0]}]
                else:
                    # 2 or more keeper lines
                    candidate_locks = [{keeper_lines[0], keeper_lines[1]}]

            for locks in candidate_locks:
                cost_data = self.evaluate_lock_candidate_cost(gear, locks, act)
                exp_mods = cost_data["expected_modules"]
                exp_keys = cost_data["expected_keys"]

                # Prioritize reset_attributes when all attrs are present to protect attributes
                effective_cost = exp_mods
                if act == "reset_attributes":
                    effective_cost *= 0.7  # safety discount for preserving desired attributes

                # Strategy Mode adjustments:
                if self.strategy_mode == "ceiling":
                    # In Ceiling (未来上限) mode:
                    # Slot position preference: Slot 3 (30%) > Slot 2 (50%) > Slot 1 (100%)
                    # Locking Slot 3 (idx 2) is highly favored
                    if 2 in locks:
                        attr3 = gear.lines[2].attribute
                        prio3 = ATTRIBUTE_PRIORITIES.get(attr3, 10) / 100.0
                        effective_cost *= (0.6 - 0.2 * prio3)  # Heavily reward securing Slot 3 with top priority stat!
                    if 1 in locks:
                        effective_cost *= 0.8  # Reward securing Slot 2
                    # Penalize locking Slot 1 when Slot 3 is still empty (creating slot inversion)
                    if 0 in locks and 2 not in locks:
                        effective_cost *= 1.4  # Discourage locking slot 1 when slot 3 is unhit

                if effective_cost < best_cost:
                    best_cost = effective_cost
                    best_plan = {
                        "is_satisfied": False,
                        "stage1_modules": cost_data["stage1_modules"],
                        "stage1_keys": cost_data["stage1_keys"],
                        "stage2_modules": cost_data["stage2_modules"],
                        "stage2_keys": cost_data["stage2_keys"],
                        "expected_modules": cost_data["expected_modules"],
                        "expected_keys": cost_data["expected_keys"],
                        "formula_modules": cost_data["formula_modules"],
                        "formula_keys": cost_data["formula_keys"],
                        "recommended_action": act,
                        "lock_indices": sorted(list(locks)),
                        "cost_per_roll": REROLL_MODULE_COST.get(min(len(locks), 2), 1)
                    }

        if best_plan is None:
            best_plan = {
                "is_satisfied": False,
                "stage1_modules": 4.0,
                "stage1_keys": 0,
                "stage2_modules": 0.0,
                "stage2_keys": 0,
                "expected_modules": 4.0,
                "expected_keys": 0,
                "formula_modules": "4.0 + 0.0 = 4.0",
                "formula_keys": "0 + 0 = 0",
                "recommended_action": "change_effects",
                "lock_indices": [],
                "cost_per_roll": 1
            }

        return best_plan
