"""
Constants and data tables for NIKKE Overload Gear System.
Loaded from config/game_rules.json (Single Source of Truth).
"""

from typing import Dict, List, Tuple

from .config_loader import load_game_rules

_RULES = load_game_rules()
_COSTS = _RULES["costs"]
_V3 = _RULES["v3_strategy"]

# Equipment pieces
PIECES: List[str] = list(_RULES["pieces"])
PIECE_NAMES_CN: Dict[str, str] = dict(_RULES["piece_names_cn"])

# Slot presence probability when rolling "Change Effects": [100%, 50%, 30%]
SLOT_CHANCES: List[float] = list(_RULES["slot_chances"])

# The 9 Attributes and their base draw weights (sum = 100)
ATTRIBUTE_WEIGHTS: Dict[str, int] = dict(_RULES["attribute_weights"])
ATTRIBUTE_NAMES_CN: Dict[str, str] = dict(_RULES["attribute_names_cn"])
ATTRIBUTE_SHORT_CN: Dict[str, str] = dict(_RULES["attribute_short_cn"])
ATTRIBUTE_PRIORITIES: Dict[str, int] = dict(_RULES["attribute_priorities"])
SLOT_POSITION_VALUES: List[float] = list(_RULES["slot_position_values"])

# Secondary Candidate Attributes
SECONDARY_CANDIDATE_ATTRIBUTES: List[str] = list(_RULES["secondary_candidate_attributes"])
DEFAULT_SECONDARY_ATTRIBUTES: List[str] = list(_RULES["default_secondary_attributes"])

# Value Tiers 1-15 distribution & exact percentage table
TIER_WEIGHTS: List[float] = list(_RULES["tier_weights"])
TIER_VALUES: Dict[str, List[float]] = {k: list(v) for k, v in _RULES["tier_values"].items()}

# Lock & Reroll Costs
CUSTOM_LOCK_KEY_COST: List[int] = list(_COSTS["custom_lock_key_cost"])
CUSTOM_MODULE_PERM_LOCK_COST: List[int] = list(_COSTS["custom_module_perm_lock_cost"])
REROLL_MODULE_COST: Dict[int, int] = {int(k): int(v) for k, v in _COSTS["reroll_module_cost"].items()}


def get_tier_color_type(tier: int) -> str:
    """Return 'white_black' (T1-11), 'white_blue' (T12-14), or 'black_blue' (T15)."""
    if tier <= 11:
        return "white_black"
    if tier <= 14:
        return "white_blue"
    return "black_blue"


def value_to_closest_tier(attr_key: str, value: float) -> int:
    """Find the closest tier index (1-15) for a given percentage value."""
    if attr_key not in TIER_VALUES:
        return 11
    tiers = TIER_VALUES[attr_key]
    closest_tier = 1
    min_diff = abs(value - tiers[0])
    for idx, t_val in enumerate(tiers, start=1):
        diff = abs(value - t_val)
        if diff < min_diff:
            min_diff = diff
            closest_tier = idx
    return closest_tier


# =========================================================================
# v3 Potential Score & Smart EV Hybrid Lock Constants
# =========================================================================

SLOT_POTENTIAL_WEIGHTS: List[float] = list(_V3["slot_potential_weights"])
BASE_PRIMARY_POTENTIAL: float = float(_V3["base_primary_potential"])
SECONDARY_POOL_POTENTIAL: float = float(_V3["secondary_pool_potential"])
REAR_DUAL_SYNERGY_BONUS: float = float(_V3["rear_dual_synergy_bonus"])
DEFAULT_KEY_PER_MODULE_RATE: float = float(_V3["default_key_per_module_rate"])
SCARCITY_RATE_BOUNDS: Tuple[float, float] = (
    float(_V3["scarcity_rate_bounds"][0]),
    float(_V3["scarcity_rate_bounds"][1]),
)
SCARCITY_THRESHOLDS: Dict[str, int] = dict(_V3["scarcity_thresholds"])
POTENTIAL_GRADES: List[Tuple[float, str, str]] = [
    (float(row[0]), str(row[1]), str(row[2])) for row in _V3["potential_grades"]
]
TIER_MULTIPLIERS: Dict[str, float] = dict(_V3["tier_multipliers"])
SPEED_ENDGAME_WARNING_CFG: Dict[str, float] = dict(_V3["speed_endgame_warning"])
PMF_BINS: int = int(_V3["pmf_bins"])
PMF_CAP: Dict[str, float] = dict(_V3["pmf_cap"])
ASYMMETRIC_BNB_CFG: Dict[str, object] = dict(_V3.get("asymmetric_bnb", {
    "enabled_modes": ["speed"],
    "max_rounds": 2,
    "max_tier_cap": 14,
    "tier_bump_cap": 2,
    "min_ev_saving": 5.0,
    "min_ev_saving_ratio": 0.08,
}))

# Re-export math & PMF helpers for backward compatibility
from .prob_math import (  # noqa: E402, F401
    compute_effective_exchange_rate,
    compute_erlang_cdf,
    compute_slot_potential_score,
    geometric_quantile_rolls,
    get_potential_grade,
    min_tier_for_value,
    pmf_cdf_at,
    pmf_quantile,
    summarize_pmf_distribution,
)
