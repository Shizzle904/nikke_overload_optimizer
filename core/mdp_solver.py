"""
Markov Decision Process (MDP) and Analytical Solver for NIKKE Overload Gear.
Composes Stage-1 DAG DP, Stage-2 sequential-lock Markov chain, and EV hybrid locking.
"""

from typing import Any, Dict, List, Optional, Set

from .constants import compute_slot_potential_score
from .ev_locks import EVLocksMixin
from .mechanics import GearState, LineState
from .stage1_dag import Stage1DAGMixin, _prob_miss_grouped_draws, compute_prob_hitting_any_target
from .stage2_markov import Stage2MarkovMixin


class SingleGearDPSolver(Stage1DAGMixin, Stage2MarkovMixin, EVLocksMixin):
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
        floor_required_tiers: Optional[Dict[str, int]] = None,
        protect_high_tier: bool = False,
    ):
        self.target_attrs = dict(target_attrs)
        self.target_keys = list(self.target_attrs.keys())
        self.lock_mode = lock_mode
        self.strategy_mode = strategy_mode
        self.secondary_pool: List[str] = [
            a for a in (secondary_pool or []) if a not in self.target_attrs
        ]
        self.secondary_needed = max(0, int(secondary_needed))
        self.secondary_min_tier = max(1, min(15, int(secondary_min_tier)))
        self.inventory_modules = inventory_modules
        self.inventory_keys = inventory_keys
        self.attr_urgencies = dict(attr_urgencies or {})
        self.floor_safe_attrs: Set[str] = set(floor_safe_attrs or ())
        self.floor_required_tiers: Dict[str, int] = dict(floor_required_tiers or {})
        self.protect_high_tier: bool = bool(protect_high_tier)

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
                if line.tier >= self.target_attrs[line.attribute]:
                    present_sat[line.attribute] = True
        if not all(present_sat.values()):
            return False
        if self.secondary_needed > 0 and self._present_secondary_hits(gear, require_tier=True) < self.secondary_needed:
            return False
        return True

    def are_attributes_present(self, gear: GearState) -> bool:
        """Check if all required primary attributes (and secondary count if enabled) are present."""
        present_attrs = {l.attribute for l in gear.lines if l.attribute}
        if not set(self.target_keys).issubset(present_attrs):
            return False
        if self.secondary_needed > 0 and self._present_secondary_hits(gear, require_tier=False) < self.secondary_needed:
            return False
        return True

    def count_satisfied_targets(self, gear: GearState) -> int:
        """Count primary and secondary targets on this piece that meet minimum tier requirements."""
        count = 0
        for attr, min_t in self.target_attrs.items():
            for line in gear.lines:
                if line.attribute == attr and line.tier >= min_t:
                    count += 1
                    break
        return count + self._present_secondary_hits(gear, require_tier=True)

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


__all__ = [
    "SingleGearDPSolver",
    "compute_prob_hitting_any_target",
    "_prob_miss_grouped_draws",
]
