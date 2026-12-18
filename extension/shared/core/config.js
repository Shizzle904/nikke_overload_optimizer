/**
 * AUTO-GENERATED from config/game_rules.json by scripts/build_extension.py
 * Do NOT edit manually — update config/game_rules.json and run build_extension.py.
 */
(function (global) {
  'use strict';
  const GAME_CONFIG = {
  "schema_version": "1.3.0",
  "pieces": [
    "head",
    "torso",
    "arms",
    "legs"
  ],
  "piece_names_cn": {
    "head": "头部",
    "torso": "躯干",
    "arms": "手部",
    "legs": "脚部"
  },
  "slot_chances": [
    1.0,
    0.5,
    0.3
  ],
  "attribute_weights": {
    "elemental_damage": 10,
    "atk": 10,
    "max_ammo": 12,
    "crit_rate": 12,
    "crit_damage": 10,
    "charge_speed": 12,
    "charge_damage": 12,
    "hit_rate": 12,
    "def": 10
  },
  "attribute_names_cn": {
    "elemental_damage": "优越代码伤害",
    "atk": "攻击力",
    "max_ammo": "最大装弹数",
    "crit_rate": "暴击率",
    "crit_damage": "暴击伤害",
    "charge_speed": "蓄力速度",
    "charge_damage": "蓄力伤害",
    "hit_rate": "命中率",
    "def": "防御力"
  },
  "attribute_short_cn": {
    "elemental_damage": "优越",
    "atk": "攻击",
    "max_ammo": "装弹",
    "crit_rate": "暴击",
    "crit_damage": "暴伤",
    "charge_speed": "蓄速",
    "charge_damage": "蓄伤",
    "hit_rate": "命中",
    "def": "防御"
  },
  "attribute_priorities": {
    "elemental_damage": 100,
    "atk": 60,
    "max_ammo": 35,
    "crit_rate": 15,
    "crit_damage": 15,
    "charge_speed": 12,
    "charge_damage": 10,
    "hit_rate": 8,
    "def": 2
  },
  "slot_position_values": [
    1.0,
    1.8,
    3.2
  ],
  "secondary_candidate_attributes": [
    "crit_damage",
    "crit_rate",
    "charge_speed",
    "charge_damage",
    "hit_rate",
    "atk",
    "max_ammo",
    "elemental_damage"
  ],
  "default_secondary_attributes": [
    "crit_damage",
    "crit_rate"
  ],
  "tier_weights": [
    0.12,
    0.12,
    0.12,
    0.12,
    0.12,
    0.07,
    0.07,
    0.07,
    0.07,
    0.07,
    0.01,
    0.01,
    0.01,
    0.01,
    0.01
  ],
  "tier_values": {
    "elemental_damage": [
      9.54,
      10.94,
      12.34,
      13.75,
      15.15,
      16.55,
      17.95,
      19.35,
      20.75,
      22.15,
      23.56,
      24.96,
      26.36,
      27.76,
      29.16
    ],
    "hit_rate": [
      4.77,
      5.47,
      6.18,
      6.88,
      7.59,
      8.29,
      9.0,
      9.7,
      10.4,
      11.11,
      11.81,
      12.52,
      13.22,
      13.93,
      14.63
    ],
    "max_ammo": [
      27.84,
      31.95,
      36.06,
      40.17,
      44.28,
      48.39,
      52.5,
      56.6,
      60.71,
      64.82,
      68.93,
      73.04,
      77.15,
      81.26,
      85.37
    ],
    "atk": [
      4.77,
      5.47,
      6.18,
      6.88,
      7.59,
      8.29,
      9.0,
      9.7,
      10.4,
      11.11,
      11.81,
      12.52,
      13.22,
      13.93,
      14.63
    ],
    "charge_damage": [
      4.77,
      5.47,
      6.18,
      6.88,
      7.59,
      8.29,
      9.0,
      9.7,
      10.4,
      11.11,
      11.81,
      12.52,
      13.22,
      13.93,
      14.63
    ],
    "charge_speed": [
      1.98,
      2.28,
      2.57,
      2.86,
      3.16,
      3.45,
      3.75,
      4.04,
      4.33,
      4.63,
      4.92,
      5.21,
      5.51,
      5.8,
      6.09
    ],
    "crit_rate": [
      2.3,
      2.64,
      2.98,
      3.32,
      3.66,
      4.0,
      4.35,
      4.69,
      5.03,
      5.37,
      5.7,
      6.05,
      6.39,
      6.73,
      7.07
    ],
    "crit_damage": [
      6.64,
      7.62,
      8.6,
      9.58,
      10.56,
      11.54,
      12.52,
      13.5,
      14.48,
      15.46,
      16.44,
      17.42,
      18.4,
      19.38,
      20.36
    ],
    "def": [
      4.77,
      5.47,
      6.18,
      6.88,
      7.59,
      8.29,
      9.0,
      9.7,
      10.4,
      11.11,
      11.81,
      12.52,
      13.22,
      13.93,
      14.63
    ]
  },
  "costs": {
    "custom_lock_key_cost": [
      0,
      20,
      30,
      40
    ],
    "custom_module_perm_lock_cost": [
      0,
      2,
      3,
      4
    ],
    "reroll_module_cost": {
      "0": 1,
      "1": 2,
      "2": 3
    }
  },
  "v3_strategy": {
    "slot_potential_weights": [
      1.0,
      1.85,
      3.2
    ],
    "base_primary_potential": 72.0,
    "secondary_pool_potential": 28.0,
    "rear_dual_synergy_bonus": 25.0,
    "default_key_per_module_rate": 30.0,
    "scarcity_rate_bounds": [
      18.0,
      48.0
    ],
    "scarcity_thresholds": {
      "min_keys_warn": 60,
      "min_modules_warn": 15,
      "rich_keys_threshold": 200,
      "min_modules_rich": 5
    },
    "break_even_rolls": 3.0,
    "potential_grades": [
      [
        680,
        "SSS",
        "sss"
      ],
      [
        500,
        "S",
        "s"
      ],
      [
        340,
        "A",
        "a"
      ],
      [
        180,
        "B",
        "b"
      ],
      [
        0,
        "C",
        "c"
      ]
    ],
    "tier_multipliers": {
      "t15": 1.65,
      "t14": 1.45,
      "t13": 1.32,
      "t12": 1.2,
      "slot1_inversion_penalty": 0.35
    },
    "speed_endgame_warning": {
      "min_lines": 8,
      "min_avg_tier": 10.0
    },
    "pmf_bins": 32,
    "pmf_cap": {
      "min": 240,
      "max": 3000,
      "mult": 3.6,
      "pad": 80
    },
    "asymmetric_bnb": {
      "enabled_modes": [
        "speed"
      ],
      "max_rounds": 2,
      "max_tier_cap": 14,
      "tier_bump_cap": 2,
      "min_ev_saving": 5.0,
      "min_ev_saving_ratio": 0.08
    }
  },
  "templates": [
    {
      "id": "only_elemental",
      "name": "只要优越 (4 优越代码)",
      "desc": "极致属性克制专注方案，每件装备只要求 1 条优越代码，适合快速毕业单人突袭/联盟战克制队。",
      "targets": {
        "elemental_damage": 4
      },
      "min_tiers": {
        "elemental_damage": 11
      }
    },
    {
      "id": "ele_atk",
      "name": "优越 + 攻击 (4 优越 + 4 攻击)",
      "desc": "当前版本最通用顶级输出模板，兼顾独立乘区与面板基础增伤，适合绝大多数主力输出角色。",
      "targets": {
        "elemental_damage": 4,
        "atk": 4
      },
      "min_tiers": {
        "elemental_damage": 11,
        "atk": 11
      }
    },
    {
      "id": "standard_dps",
      "name": "优越 + 攻击 + 装弹 (4优 + 4攻 + 2~3弹)",
      "desc": "高难与竞速通用大毕业方案 (爱丽丝、黑莲、灰姑娘通用基础)，全面覆盖伤害与续航。",
      "targets": {
        "elemental_damage": 4,
        "atk": 4,
        "max_ammo": 2
      },
      "min_tiers": {
        "elemental_damage": 11,
        "atk": 11,
        "max_ammo": 11
      }
    },
    {
      "id": "ele_ammo",
      "name": "优越 + 装弹 (4 优越 + 4 装弹)",
      "desc": "机枪 (MG) 或极度依赖弹夹周转的普攻型角色首选 (如莫德妮亚、神罚等)，优先保障无限火力。",
      "targets": {
        "elemental_damage": 4,
        "max_ammo": 4
      },
      "min_tiers": {
        "elemental_damage": 11,
        "max_ammo": 11
      }
    },
    {
      "id": "ele_speed_ammo",
      "name": "优越 + 蓄速 + 装弹 (4优 + 2蓄速 + 3弹)",
      "desc": "特化型发射器 (RL) 与狙击 (SR) 终极配装 (如爱丽丝卡 99% 满蓄专用)，追求秒射爆发与极速换弹。",
      "targets": {
        "elemental_damage": 4,
        "charge_speed": 2,
        "max_ammo": 3
      },
      "min_tiers": {
        "elemental_damage": 11,
        "charge_speed": 11,
        "max_ammo": 11
      }
    },
    {
      "id": "atk_ammo",
      "name": "攻击 + 装弹 (4 攻击 + 4 装弹)",
      "desc": "非克制泛用开荒模板，不依赖属性克制乘区，适合全图推图泛用主C (如红莲、长发、吉萝婷等)。",
      "targets": {
        "atk": 4,
        "max_ammo": 4
      },
      "min_tiers": {
        "atk": 11,
        "max_ammo": 11
      }
    },
    {
      "id": "crit_atk",
      "name": "暴击 + 暴伤 + 攻击 (3暴 + 3暴伤 + 4攻)",
      "desc": "特化暴击体系搭配，适合自身技能自带超高暴击增益的妮姬，追求大数字爆发。",
      "targets": {
        "crit_rate": 3,
        "crit_damage": 3,
        "atk": 4
      },
      "min_tiers": {
        "crit_rate": 11,
        "crit_damage": 11,
        "atk": 11
      }
    },
    {
      "id": "custom",
      "name": "自定义配置",
      "desc": "按需自由配置各属性条数 (0~4) 与数值门槛 (T1~T15)。",
      "targets": {},
      "min_tiers": {}
    }
  ],
  "blablalink": {
    "api_url": "https://api.blablalink.com/api/game/proxy/Game/GetUserCharacterDetails",
    "probe_areas": [
      81,
      82,
      83,
      84,
      85
    ],
    "option_id_prefixes": {
      "70005": "elemental_damage",
      "70006": "hit_rate",
      "70007": "max_ammo",
      "70008": "atk",
      "70009": "charge_damage",
      "70010": "charge_speed",
      "70011": "crit_rate",
      "70012": "crit_damage",
      "70013": "def"
    },
    "legacy_option_prefixes": {
      "100100": "elemental_damage",
      "100200": "hit_rate",
      "100300": "max_ammo",
      "100400": "atk",
      "100500": "charge_damage",
      "100600": "charge_speed",
      "100700": "crit_rate",
      "100800": "crit_damage",
      "100900": "def"
    },
    "attr_definitions": [
      {
        "key": "charge_damage",
        "name": "蓄力伤害",
        "kws": [
          "蓄力伤害",
          "蓄力傷害",
          "charge damage",
          "차댐"
        ]
      },
      {
        "key": "charge_speed",
        "name": "蓄力速度",
        "kws": [
          "蓄力速度",
          "charge speed",
          "차속"
        ]
      },
      {
        "key": "elemental_damage",
        "name": "优越代码伤害",
        "kws": [
          "优越",
          "優越",
          "elemental",
          "우월",
          "우코"
        ]
      },
      {
        "key": "max_ammo",
        "name": "最大装弹数",
        "kws": [
          "装弹",
          "裝彈",
          "ammo",
          "ammunition",
          "装填",
          "장탄"
        ]
      },
      {
        "key": "crit_damage",
        "name": "暴击伤害",
        "kws": [
          "暴击伤害",
          "暴擊傷害",
          "crit damage",
          "크뎀"
        ]
      },
      {
        "key": "crit_rate",
        "name": "暴击率",
        "kws": [
          "暴击率",
          "暴擊率",
          "crit rate",
          "크확"
        ]
      },
      {
        "key": "hit_rate",
        "name": "命中率",
        "kws": [
          "命中",
          "hit rate",
          "명중"
        ]
      },
      {
        "key": "def",
        "name": "防御力",
        "kws": [
          "防御",
          "防禦",
          "def",
          "방어"
        ]
      },
      {
        "key": "atk",
        "name": "攻击力",
        "kws": [
          "攻击",
          "攻擊",
          "atk",
          "공격",
          "공증"
        ]
      }
    ],
    "base_nikke_names": {
      "15": "阿妮斯：閃耀夏日",
      "94": "貝斯蒂",
      "95": "銀華",
      "100": "拉普拉斯",
      "191": "愛麗絲",
      "194": "魯德米拉",
      "195": "愛麗絲：仙境兔女郎",
      "200": "露菲",
      "233": "桃樂絲",
      "234": "桃樂絲：機緣巧遇",
      "5004": "愛麗絲",
      "5041": "紅蓮",
      "5044": "神罰",
      "5061": "桃樂絲",
      "5065": "皇冠",
      "5097": "阿妮斯：閃耀夏日",
      "5101": "小紅帽",
      "5105": "紅蓮：暗影",
      "5124": "灰姑娘",
      "5145": "桃樂絲：機緣巧遇",
      "5148": "貝斯蒂"
    },
    "invalid_character_names_exact": [
      "伺服器選擇",
      "服务器选择",
      "選擇伺服器",
      "选择服务器",
      "伺服器",
      "服务器",
      "篩選",
      "筛选",
      "篩選條件",
      "筛选条件",
      "篩選器",
      "筛选器",
      "排序",
      "搜尋",
      "搜索",
      "重置",
      "確認",
      "确认",
      "取消",
      "確定",
      "确定",
      "關閉",
      "关闭",
      "角色詳情",
      "角色详情",
      "妮姬圖鑑",
      "妮姬图鉴",
      "圖鑑",
      "图鉴",
      "改造裝備效果",
      "改造装备效果",
      "裝備能力值",
      "装备能力值",
      "進入戰鬥時生效",
      "进入战斗时生效",
      "登入",
      "登录",
      "設定",
      "设置",
      "系統設定",
      "系统设置",
      "通知",
      "公告",
      "首頁",
      "首页",
      "blablalink",
      "shifty",
      "shiftypad",
      "serverselect",
      "selectserver",
      "filter",
      "filters",
      "当前妮姬"
    ],
    "invalid_character_name_substrings": [
      "伺服器",
      "服务器",
      "篩選",
      "筛选",
      "blablalink",
      "shifty",
      "釘宮",
      "釘宫",
      "改造裝備",
      "改造装备",
      "選擇器",
      "选择器",
      "server select"
    ],
    "modal_exclude_selector": "[role='dialog'], .modal, [class*='modal'], [class*='dialog'], [class*='popup'], [class*='filter'], [class*='server'], [class*='select-server'], header, nav",
    "name_tier1_selector": ".charinfo-name, .nikke-detail-name, [class*='char-name'], [class*='character-name'], [class*='nikke-name']",
    "name_tier2_selector": "h1, h2, [class*='title']",
    "expand_btn_selector": ".btn-toggle, [class*='btn-toggle']",
    "gear_heading_keywords": [
      "改造裝備效果",
      "改造装备效果"
    ],
    "gear_skip_keywords": [
      "改造裝備效果",
      "改造装备效果",
      "進入戰鬥時生效",
      "进入战斗时生效",
      "裝備能力值"
    ],
    "empty_slot_keywords": [
      "未獲得效果",
      "未获得效果",
      "未生效"
    ],
    "timing": {
      "initial_delay_ms": 1800,
      "route_settle_delay_ms": 1200,
      "dom_wait_timeout_ms": 3500,
      "dom_poll_interval_ms": 350,
      "toggle_expand_delay_ms": 350,
      "empty_gear_retry_max": 4,
      "poll_interval_ms": 1500,
      "manual_tab_load_wait_ms": 2500
    }
  }
};
  global.NIKKE_CONFIG = GAME_CONFIG;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GAME_CONFIG;
  }
})(typeof window !== 'undefined' ? window : globalThis);
