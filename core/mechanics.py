"""
Core game mechanics simulation and analytical transition probabilities for NIKKE Overload Gear.
Includes exact implementation of the two 2026.09 update rules:
1. Duplicate effect protection on Change Effects:
   If a slot gets an effect, and rolls the exact same attribute AND tier as before on that slot,
   the attribute is maintained and a new tier is re-rolled.
2. Duplicate value protection on Reset Attributes:
   When re-setting values, rolling the exact same tier re-rolls until a different tier is obtained.
"""

import random
from typing import List, Optional, Dict, Any, Tuple
from .constants import (
    SLOT_CHANCES,
    ATTRIBUTE_WEIGHTS,
    TIER_WEIGHTS,
    TIER_VALUES,
    REROLL_MODULE_COST,
    CUSTOM_LOCK_KEY_COST,
    CUSTOM_MODULE_PERM_LOCK_COST
)

class LineState:
    def __init__(self, attribute: Optional[str] = None, tier: int = 11, lock_type: str = "none"):
        """
        attribute: e.g. 'elemental_damage', 'atk', 'max_ammo', etc., or None if empty
        tier: 1 to 15
        lock_type: 'none', 'key' (one-time key lock), 'module' (permanent module lock)
        """
        self.attribute = attribute
        self.tier = tier
        self.lock_type = lock_type  # 'none', 'key', 'module'

    @property
    def is_locked(self) -> bool:
        return self.lock_type in ("key", "module")

    @property
    def value(self) -> float:
        if not self.attribute or self.attribute not in TIER_VALUES:
            return 0.0
        if not (1 <= int(self.tier) <= 15):
            return 0.0
        return TIER_VALUES[self.attribute][int(self.tier) - 1]

    def to_dict(self) -> Dict[str, Any]:
        return {
            "attribute": self.attribute,
            "tier": self.tier,
            "value": self.value,
            "lock_type": self.lock_type,
            "is_locked": self.is_locked
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "LineState":
        return cls(
            attribute=data.get("attribute"),
            tier=data.get("tier", 11),
            lock_type=data.get("lock_type", "none")
        )

    def clone(self) -> "LineState":
        return LineState(self.attribute, self.tier, self.lock_type)

    def __repr__(self) -> str:
        return f"Line({self.attribute}, T{self.tier}, lock={self.lock_type})"


class GearState:
    def __init__(self, lines: Optional[List[LineState]] = None):
        """A gear piece has exactly 3 lines (indices 0, 1, 2)."""
        if lines is None:
            self.lines = [LineState() for _ in range(3)]
        else:
            self.lines = [line.clone() for line in lines]
            while len(self.lines) < 3:
                self.lines.append(LineState())

    @property
    def locked_count(self) -> int:
        return sum(1 for line in self.lines if line.is_locked)

    def get_roll_module_cost(self) -> int:
        """Module cost to perform one reroll given current locks (1, 2, or 3)."""
        return REROLL_MODULE_COST.get(min(self.locked_count, 2), 1)

    def get_lock_key_cost(self) -> int:
        """One-time key cost needed for current key-locked lines in this roll."""
        # 1st line: 20 keys, 2nd line: 30 keys, 3rd line: 40 keys
        keys = 0
        key_idx = 1
        for line in self.lines:
            if line.lock_type == "key":
                keys += CUSTOM_LOCK_KEY_COST[min(key_idx, 3)]
                key_idx += 1
        return keys

    def get_perm_module_lock_cost(self) -> int:
        """One-time module cost needed if locking these lines permanently with modules."""
        mods = 0
        mod_idx = 1
        for line in self.lines:
            if line.lock_type == "module":
                mods += CUSTOM_MODULE_PERM_LOCK_COST[min(mod_idx, 3)]
                mod_idx += 1
        return mods

    def clone(self) -> "GearState":
        return GearState(self.lines)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "lines": [line.to_dict() for line in self.lines],
            "locked_count": self.locked_count,
            "roll_module_cost": self.get_roll_module_cost(),
            "lock_key_cost": self.get_lock_key_cost(),
            "perm_module_lock_cost": self.get_perm_module_lock_cost()
        }


# =========================================================================
# Random Sampling Utilities with Exact Probability Distributions
# =========================================================================

def draw_tier(exclude_tier: Optional[int] = None) -> int:
    """
    Draw a random tier (1 to 15) using TIER_WEIGHTS.
    If exclude_tier is provided (as in New Mechanic 1 & 2 duplicate re-roll):
    Draws from remaining 14 tiers with normalized conditional probabilities.
    """
    if exclude_tier is None or exclude_tier < 1 or exclude_tier > 15:
        # Standard draw
        r = random.random()
        cumulative = 0.0
        for idx, w in enumerate(TIER_WEIGHTS, start=1):
            cumulative += w
            if r <= cumulative:
                return idx
        return 15

    # Conditional draw excluding exclude_tier
    ex_prob = TIER_WEIGHTS[exclude_tier - 1]
    remaining_total = 1.0 - ex_prob
    if remaining_total <= 0:
        return 1

    r = random.random() * remaining_total
    cumulative = 0.0
    for idx, w in enumerate(TIER_WEIGHTS, start=1):
        if idx == exclude_tier:
            continue
        cumulative += w
        if r <= cumulative:
            return idx
    # Fallback to last valid tier
    for idx in range(15, 0, -1):
        if idx != exclude_tier:
            return idx
    return 1


def draw_attribute(available_weights: Dict[str, int]) -> str:
    """Draw one attribute from available_weights proportional to weights."""
    total_w = sum(available_weights.values())
    r = random.randint(1, total_w)
    cum = 0
    for attr, w in available_weights.items():
        cum += w
        if r <= cum:
            return attr
    return list(available_weights.keys())[-1]


# =========================================================================
# Game Actions Simulation
# =========================================================================

def roll_change_effects(gear: GearState) -> GearState:
    """
    Simulates the in-game 'Change Effects' (变更效果) action.
    - Locked lines remain unchanged.
    - Unlocked lines roll presence (100%, 50%, 30%).
    - Unlocked active lines draw distinct attributes without replacement.
    - Applies 2026.09 New Mechanic 1:
      If on an unlocked slot, it draws the SAME attribute and SAME tier as before,
      the attribute is retained and the tier is re-rolled (excluding the previous tier).
    """
    new_gear = gear.clone()
    
    # Identify locked attributes to avoid duplicates on the same piece
    used_attributes = set()
    for idx, line in enumerate(new_gear.lines):
        if line.is_locked and line.attribute:
            used_attributes.add(line.attribute)

    available_attrs = {
        attr: w for attr, w in ATTRIBUTE_WEIGHTS.items()
        if attr not in used_attributes
    }

    for slot_idx in range(3):
        old_line = gear.lines[slot_idx]
        if old_line.is_locked:
            continue

        # Check slot chance (Line 1: 1.0, Line 2: 0.5, Line 3: 0.3)
        chance = SLOT_CHANCES[slot_idx]
        if random.random() > chance:
            # Slot is empty
            new_gear.lines[slot_idx] = LineState(attribute=None, tier=11, lock_type="none")
            continue

        # Slot gets an effect
        if not available_attrs:
            new_gear.lines[slot_idx] = LineState(attribute=None, tier=11, lock_type="none")
            continue

        drawn_attr = draw_attribute(available_attrs)
        drawn_tier = draw_tier()

        # 2026.09 New Mechanic 1:
        # If drawn_attr == old_line.attribute and drawn_tier == old_line.tier:
        # The attribute is maintained, and its tier is re-rolled!
        if old_line.attribute and drawn_attr == old_line.attribute and drawn_tier == old_line.tier:
            drawn_tier = draw_tier(exclude_tier=old_line.tier)

        new_gear.lines[slot_idx] = LineState(attribute=drawn_attr, tier=drawn_tier, lock_type="none")
        # Remove drawn attribute from available pool for subsequent slots on this piece
        if drawn_attr in available_attrs:
            del available_attrs[drawn_attr]

    return new_gear


def roll_reset_attributes(gear: GearState) -> GearState:
    """
    Simulates the in-game 'Reset Attributes' (重新设置数值) action.
    - Attributes and line presences are preserved.
    - Locked lines do not change.
    - For each unlocked line with an active attribute:
      Applies 2026.09 New Mechanic 2:
      The newly rolled tier CANNOT be equal to the current tier!
      It re-rolls among the other 14 tiers.
    """
    new_gear = gear.clone()
    for slot_idx in range(3):
        line = new_gear.lines[slot_idx]
        if line.is_locked or not line.attribute:
            continue

        old_tier = line.tier
        # 2026.09 New Mechanic 2: Guarantee non-duplicate value
        new_tier = draw_tier(exclude_tier=old_tier)
        new_gear.lines[slot_idx].tier = new_tier

    return new_gear


# =========================================================================
# Analytical Probability Computations
# =========================================================================

def _build_conditional_tier_table() -> Tuple[Tuple[float, ...], ...]:
    table: List[Tuple[float, ...]] = [tuple(float(w) for w in TIER_WEIGHTS)]
    for ex_tier in range(1, 16):
        ex_w = TIER_WEIGHTS[ex_tier - 1]
        denom = 1.0 - ex_w
        if denom <= 0.0:
            table.append((0.0,) * 15)
        else:
            table.append(tuple(0.0 if (i + 1) == ex_tier else (w / denom) for i, w in enumerate(TIER_WEIGHTS)))
    return tuple(table)


_CONDITIONAL_TIER_PROBS: Tuple[Tuple[float, ...], ...] = _build_conditional_tier_table()


def get_conditional_tier_probs(exclude_tier: Optional[int] = None) -> List[float]:
    """Return the 15-length probability vector for tiers 1..15."""
    if exclude_tier is None or exclude_tier < 1 or exclude_tier > 15:
        return list(_CONDITIONAL_TIER_PROBS[0])
    return list(_CONDITIONAL_TIER_PROBS[int(exclude_tier)])
