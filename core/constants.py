"""
Constants and data tables for NIKKE Overload Gear System.
Reference: https://nikke.gg/overload-equipment/ and in-game specifications.
"""

import math
from typing import Any, Dict, List, Optional, Tuple

# Equipment pieces
PIECES = ["head", "torso", "arms", "legs"]
PIECE_NAMES_CN = {
    "head": "头部",
    "torso": "躯干",
    "arms": "手部",
    "legs": "脚部",
}

# Slot presence probability when rolling "Change Effects"
# Line 1: 100%, Line 2: 50%, Line 3: 30%
SLOT_CHANCES = [1.0, 0.5, 0.3]

# The 9 Attributes and their base draw weights (sum = 100)
# Hit Rate, Max Ammo, Charge Dmg, Charge Speed, Crit Rate: 12% each
# Elemental Dmg, ATK, Crit Dmg, DEF: 10% each
ATTRIBUTE_WEIGHTS: Dict[str, int] = {
    "elemental_damage": 10,  # 优越代码伤害增加
    "atk": 10,               # 攻击力增加
    "max_ammo": 12,          # 最大装弹数增加
    "crit_rate": 12,         # 暴击率增加
    "crit_damage": 10,       # 暴击伤害增加
    "charge_speed": 12,      # 蓄力速度增加
    "charge_damage": 12,     # 蓄力伤害增加
    "hit_rate": 12,          # 命中率增加
    "def": 10,               # 防御力增加
}

ATTRIBUTE_NAMES_CN: Dict[str, str] = {
    "elemental_damage": "优越代码伤害",
    "atk": "攻击力",
    "max_ammo": "最大装弹数",
    "crit_rate": "暴击率",
    "crit_damage": "暴击伤害",
    "charge_speed": "蓄力速度",
    "charge_damage": "蓄力伤害",
    "hit_rate": "命中率",
    "def": "防御力",
}

ATTRIBUTE_SHORT_CN: Dict[str, str] = {
    "elemental_damage": "优越",
    "atk": "攻击",
    "max_ammo": "装弹",
    "crit_rate": "暴击",
    "crit_damage": "暴伤",
    "charge_speed": "蓄速",
    "charge_damage": "蓄伤",
    "hit_rate": "命中",
    "def": "防御",
}

# Attribute Priorities for Future-Optimal (Ceiling) washing
# 优越 >> 攻击 > 最大装弹 > 其他
ATTRIBUTE_PRIORITIES: Dict[str, int] = {
    "elemental_damage": 100,  # 优越代码：独立终极乘区，公会战/单人突袭T0首选
    "atk": 60,                # 攻击力：通用核心基础增伤 (T1)
    "max_ammo": 35,           # 最大装弹：核心循环属性，提升换弹频率与爆发覆盖 (T1.5)
    "crit_rate": 15,          # 暴击率
    "crit_damage": 15,        # 暴击伤害
    "charge_speed": 12,       # 蓄力速度 (特定RL/SR极重要)
    "charge_damage": 10,      # 蓄力伤害
    "hit_rate": 8,            # 命中率 (特定霰弹/机枪补充)
    "def": 2,                 # 防御力
}

SLOT_POSITION_VALUES: List[float] = [1.0, 1.8, 3.2]

# Secondary Candidate Attributes & Discount Multipliers
# 副词条候选属性与权重折现
SECONDARY_CANDIDATE_ATTRIBUTES: List[str] = [
    "crit_damage",
    "crit_rate",
    "charge_speed",
    "charge_damage",
    "hit_rate",
    "atk",
    "max_ammo",
    "elemental_damage"
]

DEFAULT_SECONDARY_ATTRIBUTES: List[str] = [
    "crit_damage",
    "crit_rate"
]

SECONDARY_ATTRIBUTE_WEIGHT_MULTIPLIER: float = 0.20



# Value Tiers 1-15 distribution
# T1-T5: 12% each (60% total)
# T6-T10: 7% each (35% total)
# T11: 1%
# T12-T14: 1% each (3% total, Blue)
# T15: 1% (Black)
TIER_WEIGHTS: List[float] = [
    0.12, 0.12, 0.12, 0.12, 0.12,  # T1 - T5
    0.07, 0.07, 0.07, 0.07, 0.07,  # T6 - T10
    0.01,                          # T11
    0.01, 0.01, 0.01,              # T12 - T14
    0.01                           # T15
]

# Exact percentage values for each attribute across T1 to T15
# Values are stored in percentage (e.g. 11.81 means 11.81%)
TIER_VALUES: Dict[str, List[float]] = {
    "elemental_damage": [
        9.54, 10.94, 12.34, 13.75, 15.15,
        16.55, 17.95, 19.35, 20.75, 22.15,
        23.56, 24.96, 26.36, 27.76, 29.16
    ],
    "hit_rate": [
        4.77, 5.47, 6.18, 6.88, 7.59,
        8.29, 9.00, 9.70, 10.40, 11.11,
        11.81, 12.52, 13.22, 13.93, 14.63
    ],
    "max_ammo": [
        27.84, 31.95, 36.06, 40.17, 44.28,
        48.39, 52.50, 56.60, 60.71, 64.82,
        68.93, 73.04, 77.15, 81.26, 85.37
    ],
    "atk": [
        4.77, 5.47, 6.18, 6.88, 7.59,
        8.29, 9.00, 9.70, 10.40, 11.11,
        11.81, 12.52, 13.22, 13.93, 14.63
    ],
    "charge_damage": [
        4.77, 5.47, 6.18, 6.88, 7.59,
        8.29, 9.00, 9.70, 10.40, 11.11,
        11.81, 12.52, 13.22, 13.93, 14.63
    ],
    "charge_speed": [
        1.98, 2.28, 2.57, 2.86, 3.16,
        3.45, 3.75, 4.04, 4.33, 4.63,
        4.92, 5.21, 5.51, 5.80, 6.09
    ],
    "crit_rate": [
        2.30, 2.64, 2.98, 3.32, 3.66,
        4.00, 4.35, 4.69, 5.03, 5.37,
        5.70, 6.05, 6.39, 6.73, 7.07
    ],
    "crit_damage": [
        6.64, 7.62, 8.60, 9.58, 10.56,
        11.54, 12.52, 13.50, 14.48, 15.46,
        16.44, 17.42, 18.40, 19.38, 20.36
    ],
    "def": [
        4.77, 5.47, 6.18, 6.88, 7.59,
        8.29, 9.00, 9.70, 10.40, 11.11,
        11.81, 12.52, 13.22, 13.93, 14.63
    ],
}

# Lock Costs:
# One-time Key Lock costs: 1st lock = 20 keys, 2nd lock = 30 keys, 3rd lock = 40 keys
CUSTOM_LOCK_KEY_COST = [0, 20, 30, 40]

# Permanent Module Lock costs (initial fee to lock):
# 1st lock = 2 modules, 2nd lock = 3 modules, 3rd lock = 4 modules
CUSTOM_MODULE_PERM_LOCK_COST = [0, 2, 3, 4]

# Reroll Custom Module cost:
# 0 locks = 1 module, 1 lock = 2 modules, 2 locks = 3 modules per roll
REROLL_MODULE_COST = {0: 1, 1: 2, 2: 3}

# Color tier categorization per user's explicit specification:
# T1~T11: 白底黑字 (White background, black text)
# T12~T14: 白底蓝字 (White background, blue text)
# T15: 黑底蓝字 (Black background, blue text)
def get_tier_color_type(tier: int) -> str:
    """Return 'white_black' (T1-11), 'white_blue' (T12-14), or 'black_blue' (T15)."""
    if tier <= 11:
        return "white_black"
    elif tier <= 14:
        return "white_blue"
    else:
        return "black_blue"

def get_tier_label(tier: int) -> str:
    if tier <= 11:
        return f"T{tier} (白底黑字)"
    elif tier <= 14:
        return f"T{tier} (白底蓝字)"
    else:
        return f"T{tier} (黑底蓝字 - 极值)"

def value_to_closest_tier(attr_key: str, value: float) -> int:
    """Find the closest tier index (1-15) for a given percentage value."""
    if attr_key not in TIER_VALUES:
        return 11  # Default to T11 (standard overload starting tier)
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
# v3 Potential Score & Smart EV Hybrid Lock Constants / Helpers
# =========================================================================

# Scarcity weights for slots 1/2/3 corresponding to 100% / 50% / 30% appearance rates
SLOT_POTENTIAL_WEIGHTS: List[float] = [1.00, 1.85, 3.20]

# Minimum baseline weight for user-selected primary attributes & scarcity benchmark
BASE_PRIMARY_POTENTIAL: float = 72.0
SECONDARY_POOL_POTENTIAL: float = 28.0
REAR_DUAL_SYNERGY_BONUS: float = 25.0

# Kraken weekly benchmark: 1 Custom Module ~= 30 Keys => N* = 3.0 rolls break-even
DEFAULT_KEY_PER_MODULE_RATE: float = 30.0


def min_tier_for_value(attr_key: str, min_value: float) -> int:
    """Return the minimum Tier (1-15) whose value >= min_value."""
    if min_value <= 0:
        return 1
    if attr_key not in TIER_VALUES:
        return 11
    tiers = TIER_VALUES[attr_key]
    for idx, t_val in enumerate(tiers, start=1):
        if t_val >= min_value - 1e-6:
            return idx
    return 15


def get_potential_grade(score: float) -> Tuple[str, str]:
    """Map piece potential score to (grade_label, grade_tier_class)."""
    if score >= 680:
        return ("SSS", "sss")
    if score >= 500:
        return ("S", "s")
    if score >= 340:
        return ("A", "a")
    if score >= 180:
        return ("B", "b")
    return ("C", "c")


def compute_slot_potential_score(
    slot_idx: int,
    attr_key: Optional[str],
    tier: int,
    primary_targets: Optional[List[str]] = None,
    secondary_pool: Optional[List[str]] = None,
    min_tier: int = 11,
    urgency: float = 1.0,
) -> Dict[str, Any]:
    """
    Compute target-aware potential score for a single gear slot.
    S_slot(i, a, t) = W_slot(i) * P_attr(a) * U(a) * M_tier(i, t, t_min)
    """
    if not attr_key or attr_key not in ATTRIBUTE_WEIGHTS:
        return {
            "score": 0.0,
            "is_primary": False,
            "is_secondary": False,
            "inversion_penalty": False,
            "tier_mult": 0.0,
        }

    primary_set = set(primary_targets or [])
    secondary_set = set(secondary_pool or [])
    is_primary = attr_key in primary_set
    is_secondary = (not is_primary) and (attr_key in secondary_set)

    if not is_primary and not is_secondary:
        return {
            "score": 0.0,
            "is_primary": False,
            "is_secondary": False,
            "inversion_penalty": False,
            "tier_mult": 0.0,
        }

    w_slot = SLOT_POTENTIAL_WEIGHTS[slot_idx] if 0 <= slot_idx < len(SLOT_POTENTIAL_WEIGHTS) else 1.0

    if is_primary:
        base_prio = float(ATTRIBUTE_PRIORITIES.get(attr_key, 10))
        p_attr = max(base_prio, BASE_PRIMARY_POTENTIAL)
        if ATTRIBUTE_WEIGHTS.get(attr_key, 12) == 10:
            p_attr *= 1.08
    else:
        p_attr = SECONDARY_POOL_POTENTIAL

    t = max(1, min(15, int(tier or 1)))
    t_min = max(1, min(15, int(min_tier or 11)))
    inversion_penalty = False

    if t >= 15:
        m_tier = 1.65
    elif t == 14:
        m_tier = 1.45
    elif t == 13:
        m_tier = 1.32
    elif t == 12:
        m_tier = 1.20
    elif t >= t_min:
        m_tier = 1.00 + 0.02 * (t - t_min)
    else:
        m_tier = 0.78 + 0.02 * t
        if slot_idx == 0:
            # Slot 1 white (< min_tier and < 12) inversion penalty: 100% base appearance makes locking bad
            m_tier *= 0.35
            inversion_penalty = True

    score = w_slot * p_attr * max(0.5, float(urgency)) * m_tier
    return {
        "score": round(score, 2),
        "is_primary": is_primary,
        "is_secondary": is_secondary,
        "inversion_penalty": inversion_penalty,
        "tier_mult": round(m_tier, 3),
    }


def compute_effective_exchange_rate(
    inventory_modules: Optional[int] = None,
    inventory_keys: Optional[int] = None,
    expected_rolls: float = 0.0,
) -> float:
    """
    Dynamically adjust effective Keys-per-Module rate around benchmark 30.0 ([18.0, 48.0])
    based on current user inventory scarcity.
    """
    rate = DEFAULT_KEY_PER_MODULE_RATE
    if inventory_modules is None or inventory_keys is None:
        return rate
    inv_m = max(0, int(inventory_modules))
    inv_k = max(0, int(inventory_keys))
    if inv_m == 0 and inv_k == 0:
        return rate

    half_expected_keys = max(60.0, expected_rolls * 15.0)
    if inv_k < 60 or (expected_rolls > 0 and inv_k < half_expected_keys and inv_m >= 5):
        scarcity = 1.0 - min(1.0, inv_k / 60.0)
        rate = max(18.0, DEFAULT_KEY_PER_MODULE_RATE - 12.0 * scarcity)
    elif inv_m < 15 and inv_k >= 200:
        mod_scarcity = 1.0 - min(1.0, inv_m / 15.0)
        rate = min(48.0, DEFAULT_KEY_PER_MODULE_RATE + 18.0 * mod_scarcity)
    return round(rate, 2)


def compute_erlang_cdf(available: float, expected_mean: float, steps_shape: float = 2.0) -> float:
    """
    Compute Erlang-k cumulative probability P(Cost <= available) for mean expected cost `expected_mean`.
    Approximates sum of `k` geometric/exponential roll milestones cleanly without external dependencies.
    """
    if expected_mean <= 0:
        return 1.0
    if available <= 0:
        return 0.0
    k = max(1, min(12, int(round(steps_shape))))
    x = (k * float(available)) / float(expected_mean)
    if x >= 500.0:
        return 0.999
    term = 1.0
    tail_sum = 1.0
    for j in range(1, k):
        term *= x / j
        tail_sum += term
    cdf = 1.0 - math.exp(-x) * tail_sum
    return round(max(0.01, min(0.999, cdf)), 4)


def geometric_quantile_rolls(p_init: float, p_retry: Optional[float] = None, q: float = 0.90) -> int:
    """
    Exact quantile (number of rolls) for a 1st-step-heterogeneous geometric distribution:
    P(N = 1) = p_init, P(N = k) = (1 - p_init) * (1 - p_retry)^(k-2) * p_retry for k >= 2.
    """
    p0 = max(1e-6, min(1.0, float(p_init)))
    pr = p0 if p_retry is None else max(1e-6, min(1.0, float(p_retry)))
    target_q = max(0.0, min(0.999999, float(q)))
    if target_q <= 0.0:
        return 1
    if p0 >= target_q - 1e-12:
        return 1
    if pr >= 1.0 - 1e-12:
        return 2
    rem_ratio = (1.0 - target_q) / max(1e-12, 1.0 - p0)
    extra_rolls = math.ceil(math.log(rem_ratio) / math.log(1.0 - pr))
    return 1 + max(1, int(extra_rolls))


def pmf_quantile(
    pmf: List[float],
    q: float = 0.90,
    shift: int = 0,
    step_hint: int = 1,
) -> int:
    """
    Extract exact integer quantile from a discrete module-cost PMF array shifted by `shift`.
    Includes tail geometric extrapolation if `cdf` at the end of `pmf` is slightly below `q`.
    """
    if not pmf:
        return max(0, int(shift))
    target_q = max(0.0, min(0.999999, float(q)))
    cdf = 0.0
    for idx, p in enumerate(pmf):
        cdf += p
        if cdf >= target_q - 1e-12:
            return int(shift + idx)

    # Tail extrapolation safeguard if support cap was slightly tight
    step = max(1, int(step_hint))
    tail_end = pmf[-1]
    tail_prev = pmf[-1 - step] if len(pmf) > step else 0.0
    if tail_prev > 1e-15 and tail_end > 1e-15 and tail_end < tail_prev:
        r = max(0.5, min(0.999, tail_end / tail_prev))
    else:
        r = 0.95
    rem_tail = max(1e-12, 1.0 - cdf)
    rem_target = max(1e-12, 1.0 - target_q)
    extra_steps = max(1, int(math.ceil(math.log(rem_target / rem_tail) / math.log(r))))
    return int(shift + (len(pmf) - 1) + extra_steps * step)


def pmf_cdf_at(pmf: Optional[List[float]], budget: float, shift: int = 0) -> float:
    """
    Compute exact cumulative probability P(Cost <= budget) from a discrete PMF shifted by `shift`.
    """
    if not pmf:
        return 1.0
    if budget < shift:
        return 0.0
    idx_cap = min(len(pmf) - 1, int(math.floor(float(budget) - int(shift))))
    cdf = sum(pmf[: idx_cap + 1])
    if len(pmf) == 1 and pmf[0] >= 1.0 - 1e-9:
        return 1.0
    if cdf >= 1.0 - 1e-9 and idx_cap >= len(pmf) - 1:
        return 0.999
    return round(max(0.0, min(0.999, cdf)), 4)


def summarize_pmf_distribution(
    pmf: Optional[List[float]],
    shift: int = 0,
    expected_modules: float = 0.0,
    num_bins: int = 32,
    inventory_modules: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Build a compact binned PDF/CDF curve summary and 4-zone interval breakdown
    for visualization and exact quantile analysis (mirrors JS implementation).
    """
    base_pmf = list(pmf) if pmf else [1.0]
    base_shift = int(shift or 0)

    p25 = pmf_quantile(base_pmf, 0.25, shift=base_shift)
    p50 = max(p25, pmf_quantile(base_pmf, 0.50, shift=base_shift))
    p75 = max(p50, pmf_quantile(base_pmf, 0.75, shift=base_shift))
    p90 = max(p75, pmf_quantile(base_pmf, 0.90, shift=base_shift))
    p95 = max(p90, pmf_quantile(base_pmf, 0.95, shift=base_shift))

    x_min = 0
    max_support = max(4, base_shift + len(base_pmf) - 1, p95)
    pad = max(2, int(math.floor((p95 - p50) * 0.25 + 0.5)))
    raw_hi = max(p95 + pad, int(math.ceil(float(expected_modules or 0.0) * 1.25)))
    x_max = max(4, min(max_support, raw_hi))
    if p95 == base_shift and p95 <= 3:
        x_max = max(4, p95 + 2)

    span = max(1, x_max - x_min + 1)
    n_bins = min(max(1, int(num_bins)), span)

    bins: List[Dict[str, Any]] = []
    max_density = 0.0
    pmf_len = len(base_pmf)
    for b in range(n_bins):
        lo = x_min + (b * span) // n_bins
        hi = x_min + ((b + 1) * span) // n_bins - 1
        if hi < lo:
            hi = lo
        width = hi - lo + 1
        prob = 0.0
        for m in range(lo, hi + 1):
            idx = m - base_shift
            if 0 <= idx < pmf_len:
                prob += base_pmf[idx]
        density = prob / width
        if density > max_density:
            max_density = density
        cdf_hi = pmf_cdf_at(base_pmf, hi, base_shift)
        bins.append(
            {
                "x0": lo,
                "x1": hi,
                "mid": round((lo + hi) / 2.0, 1),
                "prob": round(prob, 5),
                "density": round(density, 6),
                "cdf": cdf_hi,
            }
        )

    c50 = pmf_cdf_at(base_pmf, p50, base_shift)
    c90 = max(c50, pmf_cdf_at(base_pmf, p90, base_shift))
    c95 = max(c90, pmf_cdf_at(base_pmf, p95, base_shift))

    zones = [
        {
            "id": "lucky",
            "label": "欧皇区 (前50%)",
            "min": 0,
            "max": p50,
            "prob": round(c50, 4),
            "cum": round(c50, 4),
        },
        {
            "id": "normal",
            "label": "常规区 (50%~90%)",
            "min": p50,
            "max": p90,
            "prob": round(max(0.0, c90 - c50), 4),
            "cum": round(c90, 4),
        },
        {
            "id": "unlucky",
            "label": "偏非区 (90%~95%)",
            "min": p90,
            "max": p95,
            "prob": round(max(0.0, c95 - c90), 4),
            "cum": round(c95, 4),
        },
        {
            "id": "tail",
            "label": "极非长尾 (>95%)",
            "min": p95,
            "max": None,
            "prob": round(max(0.0, 1.0 - c95), 4),
            "cum": 1.0,
        },
    ]

    inv_cdf = (
        pmf_cdf_at(base_pmf, inventory_modules, base_shift)
        if inventory_modules is not None
        else None
    )

    return {
        "x_min": x_min,
        "x_max": x_max,
        "max_density": round(max_density, 6),
        "expected_modules": round(float(expected_modules or 0.0), 1),
        "p25": p25,
        "p50": p50,
        "p75": p75,
        "p90": p90,
        "p95": p95,
        "inventory_cdf": inv_cdf,
        "bins": bins,
        "zones": zones,
    }

