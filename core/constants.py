"""
Constants and data tables for NIKKE Overload Gear System.
Reference: https://nikke.gg/overload-equipment/ and in-game specifications.
"""

from typing import Dict, List, Tuple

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
