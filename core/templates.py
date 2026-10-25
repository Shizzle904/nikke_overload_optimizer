"""
Target combination template presets for NIKKE Overload Gear Re-rolling.
Supports presets like '只要优越', '优越+攻击', '优越+攻击+装弹', '优越+装弹', etc.
"""

from typing import Dict, List, Any

TARGET_TEMPLATES: List[Dict[str, Any]] = [
    {
        "id": "ele_only",
        "name": "只要优越",
        "short_desc": "4条优越代码伤害",
        "description": "突击战与属攻特化核心，4件装备各洗出1条优越代码即可毕业，资源消耗适中。",
        "targets": {
            "elemental_damage": 4
        },
        "min_tier": 11,
        "priority_order": ["elemental_damage"],
        "tag_color": "emerald"
    },
    {
        "id": "ele_atk",
        "name": "优越 + 攻击",
        "short_desc": "4优越 + 4攻击",
        "description": "泛用顶级输出标配。四件装备全部拥有优越代码与攻击力双有效词条，极大强化常态与克制伤害。",
        "targets": {
            "elemental_damage": 4,
            "atk": 4
        },
        "min_tier": 11,
        "priority_order": ["elemental_damage", "atk"],
        "tag_color": "cyan"
    },
    {
        "id": "standard_dps",
        "name": "4优+4攻+2弹 (标准)",
        "short_desc": "4优越 + 4攻击 + 2装弹",
        "description": "舒格/幻影/布蕾迪/爱丽丝等输出角色实战黄金配比，4优越+4攻击打满双乘区，附带2条装弹提升续航。",
        "targets": {
            "elemental_damage": 4,
            "atk": 4,
            "max_ammo": 2
        },
        "min_tier": 11,
        "priority_order": ["elemental_damage", "atk", "max_ammo"],
        "tag_color": "emerald"
    },
    {
        "id": "ele_atk_ammo",
        "name": "优越 + 攻击 + 装弹",
        "short_desc": "4优越 + 4攻击 + 3装弹",
        "description": "终极大三词条高配毕业组合。四件全部满配核心词条，对装弹敏感输出角色的终极上限。",
        "targets": {
            "elemental_damage": 4,
            "atk": 4,
            "max_ammo": 3
        },
        "min_tier": 11,
        "priority_order": ["max_ammo", "elemental_damage", "atk"],
        "tag_color": "amber"
    },
    {
        "id": "ele_ammo",
        "name": "优越 + 装弹",
        "short_desc": "4优越 + 4装弹",
        "description": "针对爱丽丝、神罚、红莲等严重依赖弹匣持续输出的角色，兼顾属性乘区与高续航开火。",
        "targets": {
            "elemental_damage": 4,
            "max_ammo": 4
        },
        "min_tier": 11,
        "priority_order": ["max_ammo", "elemental_damage"],
        "tag_color": "blue"
    },
    {
        "id": "ele_charge_ammo",
        "name": "优越 + 蓄速 + 装弹",
        "short_desc": "4优越 + 2蓄速 + 3装弹",
        "description": "针对蓄力连发枪种（如爱丽丝、狙击/发射器），优先保证手感质变蓄力速度阈值与核心伤害。",
        "targets": {
            "elemental_damage": 4,
            "charge_speed": 2,
            "max_ammo": 3
        },
        "min_tier": 11,
        "priority_order": ["charge_speed", "max_ammo", "elemental_damage"],
        "tag_color": "purple"
    },
    {
        "id": "atk_ammo",
        "name": "攻击 + 装弹",
        "short_desc": "4攻击 + 4装弹",
        "description": "主线推图与跨战力常态泛用组合，不依赖属性弱点克制，提供稳定的面板与弹匣提升。",
        "targets": {
            "atk": 4,
            "max_ammo": 4
        },
        "min_tier": 11,
        "priority_order": ["atk", "max_ammo"],
        "tag_color": "teal"
    },
    {
        "id": "crit_critdmg_atk",
        "name": "暴击 + 暴伤 + 攻击",
        "short_desc": "3暴击 + 3暴伤 + 4攻击",
        "description": "高频武器暴击增益套，适合自带暴击机制强化的角色或搭配特化辅助组队。",
        "targets": {
            "atk": 4,
            "crit_rate": 3,
            "crit_damage": 3
        },
        "min_tier": 11,
        "priority_order": ["atk", "crit_rate", "crit_damage"],
        "tag_color": "rose"
    }
]

def get_template_by_id(template_id: str) -> Dict[str, Any]:
    for tmpl in TARGET_TEMPLATES:
        if tmpl["id"] == template_id:
            return tmpl
    return TARGET_TEMPLATES[0]
