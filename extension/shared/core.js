/* AUTO-GENERATED BUNDLE from extension/shared/core/*.js by scripts/build_extension.py */

// === Module: shared/core/config.js ===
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
})(typeof window !== 'undefined' ? window : globalThis);;

// === Module: shared/core/constants.js ===
/**
 * Game Constants, Tier Tables, Cost Rules & Preset Templates.
 * Reads generated configuration from global.NIKKE_CONFIG (or ./config.js in CommonJS).
 */
(function (global) {
  'use strict';

  var cfg = global.NIKKE_CONFIG;
  if (!cfg && typeof require === 'function') {
    cfg = require('./config.js');
  }
  cfg = cfg || {};

  var costs = cfg.costs || {};
  var v3 = cfg.v3_strategy || {};

  var PIECES = cfg.pieces || ['head', 'torso', 'arms', 'legs'];
  var PIECE_NAMES_CN = cfg.piece_names_cn || {
    head: '头部',
    torso: '躯干',
    arms: '手部',
    legs: '脚部'
  };
  var SLOT_CHANCES = cfg.slot_chances || [1.0, 0.5, 0.3];

  var ATTRIBUTE_WEIGHTS = cfg.attribute_weights || {};
  var ATTRIBUTE_NAMES_CN = cfg.attribute_names_cn || {};
  var ATTRIBUTE_SHORT_CN = cfg.attribute_short_cn || {};
  var ATTRIBUTE_PRIORITIES = cfg.attribute_priorities || {};
  var SLOT_POSITION_VALUES = cfg.slot_position_values || [1.0, 1.8, 3.2];

  var SECONDARY_CANDIDATE_ATTRIBUTES = cfg.secondary_candidate_attributes || [];
  var DEFAULT_SECONDARY_ATTRIBUTES = cfg.default_secondary_attributes || ['crit_damage', 'crit_rate'];

  var TIER_WEIGHTS = cfg.tier_weights || [];
  var TIER_VALUES = cfg.tier_values || {};

  var CUSTOM_LOCK_KEY_COST = costs.custom_lock_key_cost || [0, 20, 30, 40];
  var CUSTOM_MODULE_PERM_LOCK_COST = costs.custom_module_perm_lock_cost || [0, 2, 3, 4];
  var REROLL_MODULE_COST = costs.reroll_module_cost || { 0: 1, 1: 2, 2: 3 };

  var TARGET_TEMPLATES = (cfg.templates || []).map(function (t) {
    if (t && t.id === 'custom' && typeof t.name === 'string') {
      return Object.assign({}, t, { name: t.name.replace(/^⚙️\s*/, '') });
    }
    return t;
  });

  var V3_STRATEGY = v3;
  var SLOT_POTENTIAL_WEIGHTS = v3.slot_potential_weights || [1.00, 1.85, 3.20];
  var BASE_PRIMARY_POTENTIAL = v3.base_primary_potential !== undefined ? v3.base_primary_potential : 72.0;
  var SECONDARY_POOL_POTENTIAL = v3.secondary_pool_potential !== undefined ? v3.secondary_pool_potential : 28.0;
  var REAR_DUAL_SYNERGY_BONUS = v3.rear_dual_synergy_bonus !== undefined ? v3.rear_dual_synergy_bonus : 25.0;
  var DEFAULT_KEY_PER_MODULE_RATE = v3.default_key_per_module_rate !== undefined ? v3.default_key_per_module_rate : 30.0;
  var ASYMMETRIC_BNB_CFG = v3.asymmetric_bnb || {
    enabled_modes: ['speed'],
    max_rounds: 2,
    max_tier_cap: 14,
    tier_bump_cap: 2,
    min_ev_saving: 5.0,
    min_ev_saving_ratio: 0.08
  };

  var BLABLA_CONFIG = cfg.blablalink || {};

  /** Classify tier (1..15) into UI color bracket. */
  function get_tier_color_type(tier) {
    if (tier <= 11) return 'white_black';
    if (tier <= 14) return 'white_blue';
    return 'black_blue';
  }

  /** Map an attribute percentage value to its closest 1-based tier index (1..15). */
  function value_to_closest_tier(attr_key, value) {
    if (!attr_key || !TIER_VALUES[attr_key]) return 11;
    var tiers = TIER_VALUES[attr_key];
    var closest_tier = 1;
    var min_diff = Math.abs(value - tiers[0]);
    for (var idx = 0; idx < tiers.length; idx++) {
      var diff = Math.abs(value - tiers[idx]);
      if (diff < min_diff) {
        min_diff = diff;
        closest_tier = idx + 1;
      }
    }
    return closest_tier;
  }

  /** Lookup a preset template by ID, falling back to index 1 (ele_atk). */
  function get_template_by_id(templateId) {
    return TARGET_TEMPLATES.find(function (t) { return t.id === templateId; }) || TARGET_TEMPLATES[1];
  }

  var constants = {
    PIECES: PIECES,
    PIECE_NAMES_CN: PIECE_NAMES_CN,
    SLOT_CHANCES: SLOT_CHANCES,
    ATTRIBUTE_WEIGHTS: ATTRIBUTE_WEIGHTS,
    ATTRIBUTE_NAMES_CN: ATTRIBUTE_NAMES_CN,
    ATTRIBUTE_SHORT_CN: ATTRIBUTE_SHORT_CN,
    ATTRIBUTE_PRIORITIES: ATTRIBUTE_PRIORITIES,
    SLOT_POSITION_VALUES: SLOT_POSITION_VALUES,
    SECONDARY_CANDIDATE_ATTRIBUTES: SECONDARY_CANDIDATE_ATTRIBUTES,
    DEFAULT_SECONDARY_ATTRIBUTES: DEFAULT_SECONDARY_ATTRIBUTES,
    TIER_WEIGHTS: TIER_WEIGHTS,
    TIER_VALUES: TIER_VALUES,
    CUSTOM_LOCK_KEY_COST: CUSTOM_LOCK_KEY_COST,
    CUSTOM_MODULE_PERM_LOCK_COST: CUSTOM_MODULE_PERM_LOCK_COST,
    REROLL_MODULE_COST: REROLL_MODULE_COST,
    TARGET_TEMPLATES: TARGET_TEMPLATES,
    SLOT_POTENTIAL_WEIGHTS: SLOT_POTENTIAL_WEIGHTS,
    BASE_PRIMARY_POTENTIAL: BASE_PRIMARY_POTENTIAL,
    SECONDARY_POOL_POTENTIAL: SECONDARY_POOL_POTENTIAL,
    REAR_DUAL_SYNERGY_BONUS: REAR_DUAL_SYNERGY_BONUS,
    DEFAULT_KEY_PER_MODULE_RATE: DEFAULT_KEY_PER_MODULE_RATE,
    V3_STRATEGY: V3_STRATEGY,
    ASYMMETRIC_BNB_CFG: ASYMMETRIC_BNB_CFG,
    BLABLA_CONFIG: BLABLA_CONFIG,
    get_tier_color_type: get_tier_color_type,
    value_to_closest_tier: value_to_closest_tier,
    get_template_by_id: get_template_by_id
  };

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  ns.constants = constants;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = constants;
  }
})(typeof window !== 'undefined' ? window : globalThis);;

// === Module: shared/core/pmf_math.js ===
/**
 * Potential Scoring, Scarcity Exchange Rate, Erlang CDF & Exact PMF Quantile/Summary Math.
 */
(function (global) {
  'use strict';

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  var C = ns.constants || (typeof require === 'function' ? require('./constants.js') : {});

  var TIER_VALUES = C.TIER_VALUES;
  var ATTRIBUTE_WEIGHTS = C.ATTRIBUTE_WEIGHTS;
  var ATTRIBUTE_PRIORITIES = C.ATTRIBUTE_PRIORITIES;
  var SLOT_POTENTIAL_WEIGHTS = C.SLOT_POTENTIAL_WEIGHTS;
  var BASE_PRIMARY_POTENTIAL = C.BASE_PRIMARY_POTENTIAL;
  var SECONDARY_POOL_POTENTIAL = C.SECONDARY_POOL_POTENTIAL;
  var DEFAULT_KEY_PER_MODULE_RATE = C.DEFAULT_KEY_PER_MODULE_RATE;

  /** Return the minimum tier (1..15) whose value meets or exceeds min_value. */
  function min_tier_for_value(attr_key, min_value) {
    if (min_value <= 0) return 1;
    if (!attr_key || !TIER_VALUES[attr_key]) return 11;
    var tiers = TIER_VALUES[attr_key];
    for (var idx = 0; idx < tiers.length; idx++) {
      if (tiers[idx] >= min_value - 1e-6) return idx + 1;
    }
    return 15;
  }

  /** Map a piece potential score to [grade, cssClass]. */
  function get_potential_grade(score) {
    if (score >= 680) return ['SSS', 'sss'];
    if (score >= 500) return ['S', 's'];
    if (score >= 340) return ['A', 'a'];
    if (score >= 180) return ['B', 'b'];
    return ['C', 'c'];
  }

  /** Compute the v3 potential score for a single gear slot. */
  function compute_slot_potential_score(
    slot_idx,
    attr_key,
    tier,
    primary_targets,
    secondary_pool,
    min_tier,
    urgency
  ) {
    if (primary_targets === undefined) primary_targets = null;
    if (secondary_pool === undefined) secondary_pool = null;
    if (min_tier === undefined) min_tier = 11;
    if (urgency === undefined) urgency = 1.0;

    if (!attr_key || !(attr_key in ATTRIBUTE_WEIGHTS)) {
      return {
        score: 0.0,
        is_primary: false,
        is_secondary: false,
        inversion_penalty: false,
        tier_mult: 0.0
      };
    }

    var primary_set = new Set(primary_targets || []);
    var secondary_set = new Set(secondary_pool || []);
    var is_primary = primary_set.has(attr_key);
    var is_secondary = !is_primary && secondary_set.has(attr_key);

    if (!is_primary && !is_secondary) {
      return {
        score: 0.0,
        is_primary: false,
        is_secondary: false,
        inversion_penalty: false,
        tier_mult: 0.0
      };
    }

    var w_slot = (slot_idx >= 0 && slot_idx < SLOT_POTENTIAL_WEIGHTS.length)
      ? SLOT_POTENTIAL_WEIGHTS[slot_idx]
      : 1.0;

    var p_attr;
    if (is_primary) {
      var base_prio = ATTRIBUTE_PRIORITIES[attr_key] !== undefined ? ATTRIBUTE_PRIORITIES[attr_key] : 10;
      p_attr = Math.max(base_prio, BASE_PRIMARY_POTENTIAL);
      if ((ATTRIBUTE_WEIGHTS[attr_key] !== undefined ? ATTRIBUTE_WEIGHTS[attr_key] : 12) === 10) {
        p_attr *= 1.08;
      }
    } else {
      p_attr = SECONDARY_POOL_POTENTIAL;
    }

    var t = Math.max(1, Math.min(15, parseInt(tier || 1, 10) || 1));
    var t_min = Math.max(1, Math.min(15, parseInt(min_tier || 11, 10) || 11));
    var inversion_penalty = false;
    var m_tier;

    if (t >= 15) m_tier = 1.65;
    else if (t === 14) m_tier = 1.45;
    else if (t === 13) m_tier = 1.32;
    else if (t === 12) m_tier = 1.20;
    else if (t >= t_min) m_tier = 1.00 + 0.02 * (t - t_min);
    else {
      m_tier = 0.78 + 0.02 * t;
      if (slot_idx === 0) {
        m_tier *= 0.35;
        inversion_penalty = true;
      }
    }

    var score = w_slot * p_attr * Math.max(0.5, Number(urgency) || 1.0) * m_tier;
    return {
      score: Math.round(score * 100) / 100,
      is_primary: is_primary,
      is_secondary: is_secondary,
      inversion_penalty: inversion_penalty,
      tier_mult: Math.round(m_tier * 1000) / 1000
    };
  }

  /** Compute scarcity-adjusted effective keys-per-module exchange rate. */
  function compute_effective_exchange_rate(inventory_modules, inventory_keys, expected_rolls) {
    if (inventory_modules === undefined) inventory_modules = null;
    if (inventory_keys === undefined) inventory_keys = null;
    if (expected_rolls === undefined) expected_rolls = 0.0;

    var rate = DEFAULT_KEY_PER_MODULE_RATE;
    if (inventory_modules === null || inventory_modules === undefined || inventory_keys === null || inventory_keys === undefined) {
      return rate;
    }
    var inv_m = Math.max(0, parseInt(inventory_modules, 10) || 0);
    var inv_k = Math.max(0, parseInt(inventory_keys, 10) || 0);
    if (inv_m === 0 && inv_k === 0) return rate;

    var half_expected_keys = Math.max(60.0, expected_rolls * 15.0);
    if (inv_k < 60 || (expected_rolls > 0 && inv_k < half_expected_keys && inv_m >= 5)) {
      var scarcity = 1.0 - Math.min(1.0, inv_k / half_expected_keys);
      rate = Math.max(18.0, DEFAULT_KEY_PER_MODULE_RATE - 12.0 * scarcity);
    } else if (inv_m < 15 && inv_k >= 200) {
      var mod_scarcity = 1.0 - Math.min(1.0, inv_m / 15.0);
      rate = Math.min(48.0, DEFAULT_KEY_PER_MODULE_RATE + 18.0 * mod_scarcity);
    }
    return Math.round(rate * 100) / 100;
  }

  /** Compute Erlang CDF P(X <= available) for expected mean and shape k. */
  function compute_erlang_cdf(available, expected_mean, steps_shape) {
    if (steps_shape === undefined) steps_shape = 2.0;
    if (expected_mean <= 0) return 1.0;
    if (available <= 0) return 0.0;
    var k = Math.max(1, Math.min(12, Math.round(steps_shape)));
    var x = (k * Number(available)) / Number(expected_mean);
    if (x >= 500.0) return 0.999;
    var term = 1.0;
    var tail_sum = 1.0;
    for (var j = 1; j < k; j++) {
      term *= x / j;
      tail_sum += term;
    }
    var cdf = 1.0 - Math.exp(-x) * tail_sum;
    return Math.round(Math.max(0.01, Math.min(0.999, cdf)) * 10000) / 10000;
  }

  /** Return exact q-quantile roll count for a geometric sequence with distinct first-roll probability. */
  function geometric_quantile_rolls(p_init, p_retry, q) {
    if (p_retry === undefined) p_retry = null;
    if (q === undefined) q = 0.90;
    var p0 = Math.max(1e-6, Math.min(1.0, Number(p_init)));
    var pr = (p_retry === null || p_retry === undefined) ? p0 : Math.max(1e-6, Math.min(1.0, Number(p_retry)));
    var target_q = Math.max(0.0, Math.min(0.999999, Number(q)));
    if (target_q <= 0.0) return 1;
    if (p0 >= target_q - 1e-12) return 1;
    if (pr >= 1.0 - 1e-12) return 2;
    var rem_ratio = (1.0 - target_q) / Math.max(1e-12, 1.0 - p0);
    var extra_rolls = Math.ceil(Math.log(rem_ratio) / Math.log(1.0 - pr));
    return 1 + Math.max(1, extra_rolls);
  }

  /** Compute quantile from an exact PMF vector with geometric tail extrapolation beyond support. */
  function pmf_quantile(pmf, q, shift, step_hint) {
    if (q === undefined) q = 0.90;
    if (shift === undefined) shift = 0;
    if (step_hint === undefined) step_hint = 1;
    var baseShift = parseInt(shift || 0, 10) || 0;
    if (!pmf || pmf.length === 0) return Math.max(0, baseShift);
    var target_q = Math.max(0.0, Math.min(0.999999, Number(q)));
    var cdf = 0.0;
    for (var idx = 0; idx < pmf.length; idx++) {
      cdf += pmf[idx];
      if (cdf >= target_q - 1e-12) {
        return baseShift + idx;
      }
    }
    var step = Math.max(1, parseInt(step_hint || 1, 10) || 1);
    var tail_end = pmf[pmf.length - 1];
    var tail_prev = pmf.length > step ? pmf[pmf.length - 1 - step] : 0.0;
    var r = 0.95;
    if (tail_prev > 1e-15 && tail_end > 1e-15 && tail_end < tail_prev) {
      r = Math.max(0.5, Math.min(0.999, tail_end / tail_prev));
    }
    var rem_tail = Math.max(1e-12, 1.0 - cdf);
    var rem_target = Math.max(1e-12, 1.0 - target_q);
    var extra_steps = Math.max(1, Math.ceil(Math.log(rem_target / rem_tail) / Math.log(r)));
    return baseShift + (pmf.length - 1) + extra_steps * step;
  }

  /** Evaluate CDF at a given budget on a shifted PMF vector. */
  function pmf_cdf_at(pmf, budget, shift) {
    if (shift === undefined) shift = 0;
    if (!pmf || pmf.length === 0) return 1.0;
    var baseShift = parseInt(shift || 0, 10) || 0;
    var b = Number(budget);
    if (b < baseShift) return 0.0;
    var idx_cap = Math.min(pmf.length - 1, Math.floor(b - baseShift));
    var cdf = 0.0;
    for (var i = 0; i <= idx_cap; i++) cdf += pmf[i];
    if (pmf.length === 1 && pmf[0] >= 1.0 - 1e-9) return 1.0;
    if (cdf >= 1.0 - 1e-9 && idx_cap >= pmf.length - 1) return 0.999;
    return Math.round(Math.max(0.0, Math.min(0.999, cdf)) * 10000) / 10000;
  }

  /** Build binned histogram, quantiles, and luck-zone breakdown from a PMF distribution. */
  function summarize_pmf_distribution(pmf, shift, expected_modules, num_bins, inventory_modules) {
    if (shift === undefined) shift = 0;
    if (expected_modules === undefined) expected_modules = 0.0;
    if (num_bins === undefined) num_bins = 32;
    if (inventory_modules === undefined) inventory_modules = null;

    var base_pmf = (pmf && pmf.length > 0) ? pmf : [1.0];
    var base_shift = parseInt(shift || 0, 10) || 0;
    var expVal = Number(expected_modules || 0.0);
    var pmf_len = base_pmf.length;

    // Single O(len) prefix pass that mirrors cumulative addition in pmf_quantile / pmf_cdf_at
    var prefix = new Float64Array(pmf_len + 1);
    var q_targets = [0.25, 0.50, 0.75, 0.90, 0.95];
    var q_vals = [-1, -1, -1, -1, -1];
    var qi = 0;
    var acc = 0.0;
    for (var idx = 0; idx < pmf_len; idx++) {
      acc += base_pmf[idx];
      prefix[idx + 1] = acc;
      while (qi < 5 && acc >= q_targets[qi] - 1e-12) {
        q_vals[qi] = base_shift + idx;
        qi++;
      }
    }

    var _q_val = function (i) {
      return q_vals[i] >= 0 ? q_vals[i] : pmf_quantile(base_pmf, q_targets[i], base_shift);
    };

    var _cdf_at = function (budget) {
      var b = Number(budget);
      if (b < base_shift) return 0.0;
      var idx_cap = Math.min(pmf_len - 1, Math.floor(b - base_shift));
      var cdf = prefix[idx_cap + 1];
      if (pmf_len === 1 && base_pmf[0] >= 1.0 - 1e-9) return 1.0;
      if (cdf >= 1.0 - 1e-9 && idx_cap >= pmf_len - 1) return 0.999;
      return Math.round(Math.max(0.0, Math.min(0.999, cdf)) * 10000) / 10000;
    };

    var p25 = _q_val(0);
    var p50 = Math.max(p25, _q_val(1));
    var p75 = Math.max(p50, _q_val(2));
    var p90 = Math.max(p75, _q_val(3));
    var p95 = Math.max(p90, _q_val(4));

    var x_min = 0;
    var max_support = Math.max(4, base_shift + pmf_len - 1, p95);
    var pad = Math.max(2, Math.floor((p95 - p50) * 0.25 + 0.5));
    var raw_hi = Math.max(p95 + pad, Math.ceil(expVal * 1.25));
    var x_max = Math.max(4, Math.min(max_support, raw_hi));
    if (p95 === base_shift && p95 <= 3) {
      x_max = Math.max(4, p95 + 2);
    }

    var span = Math.max(1, x_max - x_min + 1);
    var n_bins = Math.min(Math.max(1, parseInt(num_bins || 32, 10) || 32), span);

    var bins = [];
    var max_density = 0.0;
    for (var b = 0; b < n_bins; b++) {
      var lo = x_min + Math.floor((b * span) / n_bins);
      var hi = x_min + Math.floor(((b + 1) * span) / n_bins) - 1;
      if (hi < lo) hi = lo;
      var width = hi - lo + 1;
      var rel_lo = Math.max(0, lo - base_shift);
      var rel_hi = Math.min(pmf_len, hi - base_shift + 1);
      var prob = rel_hi > rel_lo ? Math.max(0.0, prefix[rel_hi] - prefix[rel_lo]) : 0.0;
      var density = prob / width;
      if (density > max_density) max_density = density;
      bins.push({
        x0: lo,
        x1: hi,
        mid: Math.round(((lo + hi) / 2.0) * 10) / 10,
        prob: Math.round(prob * 100000) / 100000,
        density: Math.round(density * 1000000) / 1000000,
        cdf: _cdf_at(hi)
      });
    }

    var c50 = _cdf_at(p50);
    var c90 = Math.max(c50, _cdf_at(p90));
    var c95 = Math.max(c90, _cdf_at(p95));

    var zones = [
      { id: 'lucky', label: '欧皇区 (前50%)', min: 0, max: p50, prob: Math.round(c50 * 10000) / 10000, cum: Math.round(c50 * 10000) / 10000 },
      { id: 'normal', label: '常规区 (50%~90%)', min: p50, max: p90, prob: Math.round(Math.max(0.0, c90 - c50) * 10000) / 10000, cum: Math.round(c90 * 10000) / 10000 },
      { id: 'unlucky', label: '偏非区 (90%~95%)', min: p90, max: p95, prob: Math.round(Math.max(0.0, c95 - c90) * 10000) / 10000, cum: Math.round(c95 * 10000) / 10000 },
      { id: 'tail', label: '极非长尾 (>95%)', min: p95, max: null, prob: Math.round(Math.max(0.0, 1.0 - c95) * 10000) / 10000, cum: 1.0 }
    ];

    var inv_cdf = (inventory_modules !== null && inventory_modules !== undefined)
      ? _cdf_at(inventory_modules)
      : null;

    return {
      x_min: x_min,
      x_max: x_max,
      max_density: Math.round(max_density * 1000000) / 1000000,
      expected_modules: Math.round(expVal * 10) / 10,
      p25: p25,
      p50: p50,
      p75: p75,
      p90: p90,
      p95: p95,
      inventory_cdf: inv_cdf,
      bins: bins,
      zones: zones
    };
  }

  /** Convolve independent shifted PMFs over sparse nonzero support up to max_cap. */
  /** Precompute roots of unity for iterative radix-2 FFT. */
  function fft_make_twiddle(n) {
    var wr = new Float64Array(n), wi = new Float64Array(n);
    for (var k = 0; k < n; k++) { var ang = -2 * Math.PI * k / n; wr[k] = Math.cos(ang); wi[k] = Math.sin(ang); }
    return { wr: wr, wi: wi };
  }

  /** In-place iterative radix-2 Cooley-Tukey FFT on real/imag Float64Arrays (length power of two). */
  function fft_transform(re, im, inv, tw) {
    var n = re.length;
    for (var i = 1, j = 0; i < n; i++) {
      var bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { var tr = re[i]; re[i] = re[j]; re[j] = tr; var ti = im[i]; im[i] = im[j]; im[j] = ti; }
    }
    for (var len = 2; len <= n; len <<= 1) {
      var half = len >> 1, step = n / len;
      for (var i2 = 0; i2 < n; i2 += len) {
        for (var j2 = 0, k2 = 0; j2 < half; j2++, k2 += step) {
          var wr = tw.wr[k2], wim = inv ? -tw.wi[k2] : tw.wi[k2];
          var oe = re[i2 + j2 + half], oi = im[i2 + j2 + half];
          var tre = oe * wr - oi * wim, tim = oe * wim + oi * wr;
          re[i2 + j2 + half] = re[i2 + j2] - tre; im[i2 + j2 + half] = im[i2 + j2] - tim;
          re[i2 + j2] += tre; im[i2 + j2] += tim;
        }
      }
    }
    if (inv) { for (var i3 = 0; i3 < n; i3++) { re[i3] /= n; im[i3] /= n; } }
  }

  /** Convolve two dense Float64Arrays via FFT, returning first `out_len` samples. */
  function fft_convolve(a, b, out_len) {
    var n = a.length + b.length - 1;
    var sz = 1; while (sz < n) sz <<= 1;
    var tw = fft_make_twiddle(sz);
    var ar = new Float64Array(sz), ai = new Float64Array(sz), br = new Float64Array(sz), bi = new Float64Array(sz);
    ar.set(a); br.set(b);
    fft_transform(ar, ai, false, tw);
    fft_transform(br, bi, false, tw);
    for (var i = 0; i < sz; i++) { var tr = ar[i] * br[i] - ai[i] * bi[i]; ai[i] = ar[i] * bi[i] + ai[i] * br[i]; ar[i] = tr; }
    fft_transform(ar, ai, true, tw);
    var out = new Float64Array(Math.min(out_len, sz));
    out.set(ar.subarray(0, out.length));
    return out;
  }

  /** Convolve independent shifted PMFs over sparse nonzero support up to max_cap.
   *  Wide supports (>=128) use O(n log n) FFT (exact to ~1e-14, identical quantiles); narrow keep scalar sparse. */
  function convolve_sparse_pmfs(pairs, max_cap) {
    if (!pairs || pairs.length === 0) return { pmf: [1.0], shift: 0 };
    var cap = Math.max(0, (max_cap === undefined || max_cap === null) ? 4000 : (max_cap | 0));
    var total_shift = 0;
    var cur = null;
    var cur_hi = 0;

    for (var pi = 0; pi < pairs.length; pi++) {
      var pair = pairs[pi];
      var pmf = pair.pmf || pair[0];
      var shift = parseInt(pair.shift !== undefined ? pair.shift : (pair[1] || 0), 10) || 0;
      total_shift += shift;
      if (!pmf || pmf.length === 0) continue;

      var limit = Math.min(cap, pmf.length - 1);
      var last_nz = -1;
      for (var j = limit; j >= 0; j--) { if (pmf[j] > 1e-12) { last_nz = j; break; } }
      if (last_nz < 0) continue;
      var hi_b = last_nz;
      var b = new Float64Array(hi_b + 1);
      for (var j2 = 0; j2 <= limit; j2++) { var v = pmf[j2]; if (v > 1e-12) b[j2] = v; }

      if (cur === null) { cur = b; cur_hi = hi_b; continue; }

      var next_hi = Math.min(cap, cur_hi + hi_b);
      if (cur.length + b.length - 1 >= 128) {
        cur = fft_convolve(cur, b, next_hi + 1);
      } else {
        var nxt = new Float64Array(next_hi + 1);
        for (var i = 0; i <= Math.min(cur_hi, cap); i++) {
          var va = cur[i];
          if (va <= 1e-12) continue;
          var rem = cap - i;
          for (var jb = 0; jb <= hi_b; jb++) {
            if (jb > rem) break;
            var vb = b[jb];
            if (vb <= 1e-12) continue;
            nxt[i + jb] += va * vb;
          }
        }
        cur = nxt;
      }
      cur_hi = next_hi;
    }

    if (cur === null) return { pmf: [1.0], shift: total_shift };
    return { pmf: cur, shift: total_shift };
  }

  var pmfMath = {
    min_tier_for_value: min_tier_for_value,
    get_potential_grade: get_potential_grade,
    compute_slot_potential_score: compute_slot_potential_score,
    compute_effective_exchange_rate: compute_effective_exchange_rate,
    compute_erlang_cdf: compute_erlang_cdf,
    geometric_quantile_rolls: geometric_quantile_rolls,
    pmf_quantile: pmf_quantile,
    pmf_cdf_at: pmf_cdf_at,
    summarize_pmf_distribution: summarize_pmf_distribution,
    convolve_sparse_pmfs: convolve_sparse_pmfs
  };

  ns.pmf_math = pmfMath;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = pmfMath;
  }
})(typeof window !== 'undefined' ? window : globalThis);;

// === Module: shared/core/mechanics.js ===
/**
 * Overload Gear Mechanics & Roll Simulation (2026.09 dual anti-duplication rules).
 */
(function (global) {
  'use strict';

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  var C = ns.constants || (typeof require === 'function' ? require('./constants.js') : {});

  var TIER_VALUES = C.TIER_VALUES;
  var TIER_WEIGHTS = C.TIER_WEIGHTS;
  var SLOT_CHANCES = C.SLOT_CHANCES;
  var ATTRIBUTE_WEIGHTS = C.ATTRIBUTE_WEIGHTS;

  /** Return true if a gear line carries any active lock (key, module, or legacy boolean). */
  function is_line_locked(line) {
    if (!line) return false;
    return Boolean(
      line.is_locked === true ||
      line.lock_type === 'key' ||
      line.lock_type === 'module' ||
      line.lock_type === 'locked'
    );
  }

  /** Represents a single overload gear attribute slot. */
  class LineState {
    constructor(attribute = null, tier = 11, lock_type = 'none') {
      this.attribute = attribute;
      this.tier = tier;
      this.lock_type = lock_type || 'none';
      this._is_locked = (this.lock_type === 'key' || this.lock_type === 'module' || this.lock_type === 'locked');
    }

    get is_locked() {
      return this._is_locked || this.lock_type === 'key' || this.lock_type === 'module' || this.lock_type === 'locked';
    }

    set is_locked(val) {
      this._is_locked = Boolean(val);
      if (val) {
        if (!this.lock_type || this.lock_type === 'none') {
          this.lock_type = 'key';
        }
      } else {
        this.lock_type = 'none';
      }
    }

    get value() {
      if (!this.attribute || !TIER_VALUES[this.attribute]) return 0.0;
      return TIER_VALUES[this.attribute][this.tier - 1] || 0.0;
    }

    to_dict() {
      return {
        attribute: this.attribute,
        tier: this.tier,
        value: this.value,
        lock_type: this.lock_type,
        is_locked: this.is_locked
      };
    }

    static from_dict(data) {
      if (!data) return new LineState();
      var lockType = 'none';
      if (data.lock_type === 'key' || data.lock_type === 'module' || data.lock_type === 'locked') {
        lockType = data.lock_type;
      } else if (data.is_locked || data.lock) {
        lockType = 'key';
      }
      return new LineState(
        data.attribute || null,
        data.tier || 11,
        lockType
      );
    }

    clone() {
      return new LineState(this.attribute, this.tier, this.lock_type);
    }
  }

  /** Represents a single overload gear piece with 3 line slots. */
  class GearState {
    constructor(lines = null) {
      if (!lines) {
        this.lines = [new LineState(), new LineState(), new LineState()];
      } else {
        this.lines = lines.map(function (l) { return l.clone(); });
        while (this.lines.length < 3) {
          this.lines.push(new LineState());
        }
      }
    }

    get locked_count() {
      return this.lines.filter(function (l) { return l.is_locked; }).length;
    }

    clone() {
      return new GearState(this.lines);
    }

    to_dict() {
      return {
        lines: this.lines.map(function (l) { return l.to_dict(); })
      };
    }

    static from_dict(data) {
      if (!data) return new GearState();
      var rawLines = data.lines || [];
      var lines = rawLines.map(function (ld) { return LineState.from_dict(ld); });
      return new GearState(lines);
    }
  }

  /** Draw a random tier (1..15) according to TIER_WEIGHTS. */
  function draw_tier() {
    var r = Math.random();
    var cum = 0.0;
    for (var i = 0; i < TIER_WEIGHTS.length; i++) {
      cum += TIER_WEIGHTS[i];
      if (r <= cum || i === TIER_WEIGHTS.length - 1) {
        return i + 1;
      }
    }
    return 15;
  }

  /** Draw a random tier (1..15) excluding a specified tier. */
  function draw_tier_excluding(exclude_tier) {
    if (exclude_tier < 1 || exclude_tier > 15) return draw_tier();
    var remainingWeights = TIER_WEIGHTS.slice();
    remainingWeights[exclude_tier - 1] = 0.0;
    var totalRemaining = remainingWeights.reduce(function (a, b) { return a + b; }, 0);
    if (totalRemaining <= 0) return draw_tier();

    var r = Math.random() * totalRemaining;
    var cum = 0.0;
    for (var i = 0; i < remainingWeights.length; i++) {
      cum += remainingWeights[i];
      if (r <= cum || i === remainingWeights.length - 1) {
        return i + 1;
      }
    }
    return 15;
  }

  var _CONDITIONAL_TIER_PROBS = (function () {
    var table = [TIER_WEIGHTS.slice()];
    for (var exTier = 1; exTier <= 15; exTier++) {
      var weights = TIER_WEIGHTS.slice();
      weights[exTier - 1] = 0.0;
      var total = 0.0;
      for (var wi = 0; wi < weights.length; wi++) total += weights[wi];
      if (total <= 0) {
        table.push(TIER_WEIGHTS.slice());
      } else {
        table.push(weights.map(function (w) { return w / total; }));
      }
    }
    return table;
  })();

  /** Return normalized 15-element tier probability vector excluding exclude_tier. */
  function get_conditional_tier_probs(exclude_tier) {
    if (exclude_tier === undefined || exclude_tier === null || exclude_tier < 1 || exclude_tier > 15) {
      return _CONDITIONAL_TIER_PROBS[0].slice();
    }
    return _CONDITIONAL_TIER_PROBS[exclude_tier | 0].slice();
  }

  /** Draw an attribute key without replacement from weights_dict excluding drawn_attrs_set. */
  function draw_attribute_without_replacement(weights_dict, drawn_attrs_set) {
    var pool = {};
    var entriesAll = Object.entries(weights_dict);
    for (var idx = 0; idx < entriesAll.length; idx++) {
      var attr = entriesAll[idx][0];
      var w = entriesAll[idx][1];
      if (!drawn_attrs_set.has(attr)) {
        pool[attr] = w;
      }
    }
    var totalW = Object.values(pool).reduce(function (a, b) { return a + b; }, 0);
    if (totalW === 0) return null;

    var r = Math.random() * totalW;
    var cum = 0.0;
    var entries = Object.entries(pool);
    for (var i = 0; i < entries.length; i++) {
      var a = entries[i][0];
      var wt = entries[i][1];
      cum += wt;
      if (r <= cum || i === entries.length - 1) {
        return a;
      }
    }
    return null;
  }

  /** Simulate one "Change Effects" roll with 2026.09 duplicate-tier protection. */
  function roll_change_effects(gear) {
    var gearObj = (gear instanceof GearState) ? gear : GearState.from_dict(gear);
    var new_lines = [];
    var locked_attrs = new Set();
    for (var li = 0; li < gearObj.lines.length; li++) {
      var l = gearObj.lines[li];
      if (is_line_locked(l) && l.attribute) {
        locked_attrs.add(l.attribute);
      }
    }

    var drawn_in_this_roll = new Set(locked_attrs);

    for (var slot_idx = 0; slot_idx < 3; slot_idx++) {
      var old_line = gearObj.lines[slot_idx];

      if (is_line_locked(old_line)) {
        new_lines.push(old_line.clone());
        continue;
      }

      var p_open = SLOT_CHANCES[slot_idx];
      if (Math.random() > p_open) {
        new_lines.push(new LineState(null, 11, 'none'));
        continue;
      }

      var drawn_attr = draw_attribute_without_replacement(ATTRIBUTE_WEIGHTS, drawn_in_this_roll);
      if (!drawn_attr) {
        new_lines.push(new LineState(null, 11, 'none'));
        continue;
      }
      drawn_in_this_roll.add(drawn_attr);

      var drawn_tier = draw_tier();

      // 2026.09 Update Rule 1: Duplicate effect protection on Change Effects
      if (old_line.attribute === drawn_attr && old_line.tier === drawn_tier) {
        drawn_tier = draw_tier_excluding(old_line.tier);
      }

      new_lines.push(new LineState(drawn_attr, drawn_tier, 'none'));
    }

    return new GearState(new_lines);
  }

  /** Simulate one "Reset Attributes" roll with 2026.09 duplicate-tier exclusion. */
  function roll_reset_attributes(gear) {
    var gearObj = (gear instanceof GearState) ? gear : GearState.from_dict(gear);
    var new_lines = [];
    for (var slot_idx = 0; slot_idx < 3; slot_idx++) {
      var line = gearObj.lines[slot_idx];
      if (is_line_locked(line) || !line.attribute) {
        new_lines.push(line.clone());
        continue;
      }

      // 2026.09 Update Rule 2: Duplicate value protection on Reset Attributes
      var new_tier = draw_tier_excluding(line.tier);
      new_lines.push(new LineState(line.attribute, new_tier, line.lock_type));
    }
    return new GearState(new_lines);
  }

  var mechanics = {
    is_line_locked: is_line_locked,
    LineState: LineState,
    GearState: GearState,
    draw_tier: draw_tier,
    draw_tier_excluding: draw_tier_excluding,
    get_conditional_tier_probs: get_conditional_tier_probs,
    draw_attribute_without_replacement: draw_attribute_without_replacement,
    roll_change_effects: roll_change_effects,
    roll_reset_attributes: roll_reset_attributes
  };

  ns.mechanics = mechanics;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = mechanics;
  }
})(typeof window !== 'undefined' ? window : globalThis);;

// === Module: shared/core/stage1_dag.js ===
/**
 * Stage-1 Attribute Acquisition Probability & Exact DP/DAG Solver.
 */
(function (global) {
  'use strict';

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  var C = ns.constants || (typeof require === 'function' ? require('./constants.js') : {});
  var PMF = ns.pmf_math || (typeof require === 'function' ? require('./pmf_math.js') : {});

  var ATTRIBUTE_WEIGHTS = C.ATTRIBUTE_WEIGHTS;
  var SLOT_CHANCES = C.SLOT_CHANCES;
  var TIER_WEIGHTS = C.TIER_WEIGHTS;
  var REROLL_MODULE_COST = C.REROLL_MODULE_COST;
  var CUSTOM_LOCK_KEY_COST = C.CUSTOM_LOCK_KEY_COST;
  var CUSTOM_MODULE_PERM_LOCK_COST = C.CUSTOM_MODULE_PERM_LOCK_COST;
  var compute_slot_potential_score = PMF.compute_slot_potential_score;
  var compute_effective_exchange_rate = PMF.compute_effective_exchange_rate;

  var _POPCNT3 = [0, 1, 1, 2, 1, 2, 2, 3];

  var _SLOT_CONFIGS_FWD = (function () {
    var configs = [];
    for (var lm = 0; lm < 8; lm++) {
      var unlocked = [];
      for (var s = 0; s < 3; s++) {
        if (!(lm & (1 << s))) unlocked.push(s);
      }
      var num_u = unlocked.length;
      var rows = [];
      for (var s_mask = 0; s_mask < (1 << num_u); s_mask++) {
        var active = [];
        var cfg_p = 1.0;
        for (var i = 0; i < num_u; i++) {
          var sid = unlocked[i];
          var ps = SLOT_CHANCES[sid];
          if (s_mask & (1 << i)) {
            active.push(sid);
            cfg_p *= ps;
          } else {
            cfg_p *= (1.0 - ps);
          }
        }
        // True forward draw order 0 -> 1 -> 2 (eliminates Wallenius order bias)
        rows.push({ active: active, cfg_p: cfg_p });
      }
      configs.push(rows);
    }
    return configs;
  })();

  function _advance_recurrence_sparse(child_pmf, child_lo, child_hi, c_i, p_adv_eff, p_stay, cap) {
    var arr = new Float64Array(cap + 1);
    if (child_lo > cap || child_hi < child_lo) return { arr: arr, lo: cap + 1, hi: -1 };
    var lo = child_lo + c_i;
    if (lo > cap) return { arr: arr, lo: cap + 1, hi: -1 };
    var main_end = Math.min(cap, child_hi + c_i);
    var hi = -1;
    for (var m = lo; m <= main_end; m++) {
      var val = p_adv_eff * child_pmf[m - c_i] + p_stay * arr[m - c_i];
      arr[m] = val;
      if (val > 1e-15) hi = m;
    }
    if (p_stay > 0.0 && main_end < cap) {
      var zero_run = 0;
      for (var tm = main_end + 1; tm <= cap; tm++) {
        var tv = p_stay * arr[tm - c_i];
        if (tv <= 1e-15) {
          zero_run += 1;
          if (zero_run >= c_i) break;
        } else {
          zero_run = 0;
          arr[tm] = tv;
          hi = tm;
        }
      }
    }
    if (hi < lo) return { arr: arr, lo: cap + 1, hi: -1 };
    return { arr: arr, lo: lo, hi: hi };
  }

  /** Compute probability of missing all target attributes over grouped non-target draws without replacement. */
  function _prob_miss_grouped_draws(rem_draws, group_counts, cur_total) {
    if (rem_draws <= 0) return 1.0;
    if (cur_total <= 0) return 0.0;

    var prob = 0.0;
    for (var idx = 0; idx < group_counts.length; idx++) {
      var w = group_counts[idx][0];
      var cnt = group_counts[idx][1];
      if (cnt <= 0) continue;
      var group_w = w * cnt;
      var draw_prob = group_w / cur_total;
      var next_groups = group_counts.map(function (item, j) {
        return j === idx ? [item[0], item[1] - 1] : item;
      });
      prob += draw_prob * _prob_miss_grouped_draws(rem_draws - 1, next_groups, cur_total - w);
    }
    return prob;
  }

  /** Compute exact probability of hitting at least one needed attribute across target_slots. */
  function compute_prob_hitting_any_target(needed_attrs, target_slots, excluded_attrs) {
    var needSet = needed_attrs instanceof Set ? needed_attrs : new Set(needed_attrs || []);
    var exclSet = excluded_attrs instanceof Set ? excluded_attrs : new Set(excluded_attrs || []);
    if (needSet.size === 0 || !target_slots || target_slots.length === 0) {
      return 0.0;
    }

    var avail_weights = {};
    var total_pool_weight = 0;
    var entries = Object.entries(ATTRIBUTE_WEIGHTS);
    for (var ei = 0; ei < entries.length; ei++) {
      var a = entries[ei][0];
      var w = entries[ei][1];
      if (!exclSet.has(a)) {
        avail_weights[a] = w;
        total_pool_weight += w;
      }
    }
    if (total_pool_weight === 0) return 0.0;

    var target_total_weight = 0;
    needSet.forEach(function (attr) {
      target_total_weight += avail_weights[attr] || 0;
    });
    if (target_total_weight === 0) return 0.0;

    var weight_counts = new Map();
    var availEntries = Object.entries(avail_weights);
    for (var ai = 0; ai < availEntries.length; ai++) {
      var attrKey = availEntries[ai][0];
      var wt = availEntries[ai][1];
      if (!needSet.has(attrKey)) {
        weight_counts.set(wt, (weight_counts.get(wt) || 0) + 1);
      }
    }
    var non_target_groups = Array.from(weight_counts.entries()).sort(function (x, y) { return x[0] - y[0]; });

    var num_slots = target_slots.length;
    var total_prob = 0.0;

    for (var mask = 1; mask < (1 << num_slots); mask++) {
      var active_slots = [];
      var cfg_prob = 1.0;
      for (var i = 0; i < num_slots; i++) {
        var slot_idx = target_slots[i];
        var p_s = SLOT_CHANCES[slot_idx];
        if (mask & (1 << i)) {
          active_slots.push(slot_idx);
          cfg_prob *= p_s;
        } else {
          cfg_prob *= (1.0 - p_s);
        }
      }
      var k = active_slots.length;
      var p_miss = _prob_miss_grouped_draws(k, non_target_groups, total_pool_weight);
      total_prob += cfg_prob * (1.0 - p_miss);
    }

    return total_prob;
  }

  /** Stage-1 DP/DAG prototype methods attached onto SingleGearDPSolver.prototype. */
  var stage1Methods = {
    _present_secondary_hits: function (gear, require_tier) {
      if (require_tier === undefined) require_tier = false;
      if (this.secondary_needed <= 0 || this.secondary_pool.length === 0) return 0;
      var secSet = new Set(this.secondary_pool);
      var count = 0;
      for (var i = 0; i < gear.lines.length; i++) {
        var line = gear.lines[i];
        if (line.attribute && secSet.has(line.attribute) && !(line.attribute in this.target_attrs)) {
          if (!require_tier || line.tier >= this.secondary_min_tier) {
            count += 1;
          }
        }
      }
      return Math.min(this.secondary_needed, count);
    },

    is_target_satisfied: function (gear) {
      var present_sat = {};
      for (var ki = 0; ki < this.target_keys.length; ki++) present_sat[this.target_keys[ki]] = false;
      for (var i = 0; i < gear.lines.length; i++) {
        var line = gear.lines[i];
        if (line.attribute && line.attribute in present_sat) {
          var min_t = this.target_attrs[line.attribute];
          if (line.tier >= min_t) present_sat[line.attribute] = true;
        }
      }
      if (!Object.values(present_sat).every(Boolean)) return false;
      if (this.secondary_needed > 0) {
        if (this._present_secondary_hits(gear, true) < this.secondary_needed) return false;
      }
      return true;
    },

    are_attributes_present: function (gear) {
      var present_attrs = new Set(gear.lines.filter(function (l) { return l.attribute; }).map(function (l) { return l.attribute; }));
      for (var ki = 0; ki < this.target_keys.length; ki++) {
        if (!present_attrs.has(this.target_keys[ki])) return false;
      }
      if (this.secondary_needed > 0) {
        if (this._present_secondary_hits(gear, false) < this.secondary_needed) return false;
      }
      return true;
    },

    count_satisfied_targets: function (gear) {
      var count = 0;
      var entries = Object.entries(this.target_attrs);
      for (var i = 0; i < entries.length; i++) {
        var attr = entries[i][0];
        var min_t = entries[i][1];
        if (gear.lines.some(function (l) { return l.attribute === attr && l.tier >= min_t; })) count += 1;
      }
      count += this._present_secondary_hits(gear, true);
      return count;
    },

    count_present_target_attributes: function (gear) {
      var count = 0;
      for (var i = 0; i < this.target_keys.length; i++) {
        var attr = this.target_keys[i];
        if (gear.lines.some(function (l) { return l.attribute === attr; })) count += 1;
      }
      count += this._present_secondary_hits(gear, false);
      return count;
    },

    _slot_potential: function (slot_idx, line) {
      var attr = line.attribute;
      var min_t = 11;
      if (attr && attr in this.target_attrs) min_t = this.target_attrs[attr];
      else if (attr && this.secondary_pool.includes(attr)) min_t = this.secondary_min_tier;
      var urgency = (attr && attr in this.attr_urgencies) ? this.attr_urgencies[attr] : 1.0;
      return compute_slot_potential_score(
        slot_idx,
        attr,
        line.tier,
        this.target_keys,
        this.secondary_pool,
        min_t,
        urgency
      );
    },

    _rank_keeper_lines: function (gear, action_type) {
      var self = this;
      var presentAttrs = new Set(gear.lines.filter(function (l) { return l.attribute; }).map(function (l) { return l.attribute; }));
      var missingPrimaryCount = this.target_keys.filter(function (k) { return !presentAttrs.has(k); }).length;
      var emptyOrJunkHigh = [1, 2].some(function (idx) {
        return !gear.lines[idx].attribute || !(gear.lines[idx].attribute in self.target_attrs);
      });

      var scored = [];
      gear.lines.forEach(function (line, idx) {
        var is_perm = line.lock_type === 'module' ? 1 : 0;
        var attr = line.attribute;
        var pot = self._slot_potential(idx, line);
        var is_pri = (attr && attr in self.target_attrs) ? 1 : 0;
        var is_sec = (attr && !is_pri && self.secondary_pool.includes(attr)) ? 1 : 0;

        if (action_type === 'reset_attributes') {
          var keepR = false;
          if (is_pri) {
            if (line.tier >= self.target_attrs[attr]) {
              if (is_perm || !self.floor_safe_attrs.has(attr) || line.tier >= 12) keepR = true;
            }
          } else if (is_sec && self.secondary_needed > 0) {
            if (line.tier >= self.secondary_min_tier) {
              if (is_perm || self.secondary_min_tier > 1 || line.tier >= 12) keepR = true;
            }
          } else if (is_perm && line.tier >= 12) {
            keepR = true;
          }
          if (keepR) {
            var is_target_line = (is_pri || (is_sec && self.secondary_needed > 0)) ? 1 : 0;
            scored.push({ tuple: [is_target_line, is_perm, is_pri, pot.score, idx], idx: idx });
          }
        } else {
          var keepC = false;
          if (is_perm) keepC = true;
          else if (is_pri) {
            var min_t = self.target_attrs[attr];
            var lock_thresh = idx === 0 ? Math.max(min_t, 12) : 1;
            if (line.tier >= lock_thresh) keepC = true;
          } else if (is_sec && self.secondary_needed > 0) {
            if (idx === 2 && line.tier >= Math.max(1, Math.min(11, self.secondary_min_tier - 3))) keepC = true;
            else if (idx === 1 && missingPrimaryCount === 0 && !(emptyOrJunkHigh && missingPrimaryCount > 0)) {
              if (line.tier >= self.secondary_min_tier) keepC = true;
            } else if (idx === 0 && missingPrimaryCount === 0 && line.tier >= 12) keepC = true;
          }

          if (keepC && !is_perm && is_sec && idx < 2 && missingPrimaryCount > 0 && !(gear.lines[2].attribute in self.target_attrs)) {
            keepC = false;
          }
          if (keepC) scored.push({ tuple: [is_perm, is_pri, pot.score, idx], idx: idx });
        }
      });

      scored.sort(function (a, b) {
        return (
          (b.tuple[0] - a.tuple[0]) ||
          (b.tuple[1] - a.tuple[1]) ||
          (b.tuple[2] - a.tuple[2]) ||
          (b.tuple[3] - a.tuple[3]) ||
          ((b.tuple[4] || 0) - (a.tuple[4] || 0))
        );
      });
      return scored.slice(0, 2).map(function (x) { return x.idx; });
    },

    _solve_stage1_dp_graph: function (gear, initial_locks) {
      var self = this;
      var initLockSet = initial_locks instanceof Set ? initial_locks : new Set(initial_locks || []);
      var present_attrs = new Set();
      initLockSet.forEach(function (i) {
        if (gear.lines[i] && gear.lines[i].attribute) present_attrs.add(gear.lines[i].attribute);
      });

      var missing_pri_list = this.target_keys.filter(function (k) { return !present_attrs.has(k); }).slice(0, 3);
      var init_pri_mask = (1 << missing_pri_list.length) - 1;

      var locked_sec_count = 0;
      initLockSet.forEach(function (i) {
        var attr = gear.lines[i] ? gear.lines[i].attribute : null;
        if (attr && self.secondary_pool.includes(attr) && !(attr in self.target_attrs)) {
          locked_sec_count += 1;
        }
      });
      var init_sec_left = Math.min(3, Math.max(0, this.secondary_needed - locked_sec_count));

      var init_lock_mask = 0;
      initLockSet.forEach(function (i) { init_lock_mask |= (1 << i); });



      var secSet = new Set(this.secondary_pool);
      var priSet = new Set(missing_pri_list);
      var pri_items = missing_pri_list.map(function (k, idx) {
        return { b: idx, w: ATTRIBUTE_WEIGHTS[k] };
      });

      var pool_nonpri_w = 0;
      var pool_s10 = 0;
      var pool_s12 = 0;
      var pool_j10 = 0;
      var pool_j12 = 0;
      var awEntries = Object.entries(ATTRIBUTE_WEIGHTS);
      for (var wi = 0; wi < awEntries.length; wi++) {
        var attrName = awEntries[wi][0];
        var weightVal = awEntries[wi][1];
        if (present_attrs.has(attrName) || priSet.has(attrName)) continue;
        pool_nonpri_w += weightVal;
        if (secSet.has(attrName)) {
          if (weightVal === 10) pool_s10 += 1;
          else pool_s12 += 1;
        } else {
          if (weightVal === 10) pool_j10 += 1;
          else pool_j12 += 1;
        }
      }

      if (init_pri_mask === 0 && init_sec_left === 0) {
        return {
          expected_rolls: 0.0,
          first_step_hit_prob: 1.0,
          first_lock_hold_rolls: 0.0,
          roll_modules_total: 0.0,
          roll_keys_extra: 0.0,
          init_key: (init_lock_mask << 9),
          state_graph: new Map(),
          is_empty: true
        };
      }

      if (_POPCNT3[init_lock_mask] + missing_pri_list.length + init_sec_left > 3 || init_sec_left > (pool_s10 + pool_s12)) {
        return {
          expected_rolls: 1e6,
          first_step_hit_prob: 1e-6,
          first_lock_hold_rolls: 1e6,
          roll_modules_total: 1e6,
          roll_keys_extra: 0.0,
          init_key: (init_lock_mask << 9),
          state_graph: new Map(),
          is_empty: true
        };
      }

      var init_lock_count = Math.min(2, _POPCNT3[init_lock_mask]);
      var memo = new Map();
      var state_graph = new Map();

      var solve_state = function (lock_mask, pri_mask, sec_left, used_s10, used_s12) {
        if (pri_mask === 0 && sec_left === 0) {
          return { rolls: 0.0, roll_mods: 0.0, roll_keys: 0.0, hit_prob: 1.0, hold_rolls: 0.0 };
        }
        var key = (lock_mask << 9) | (pri_mask << 6) | (sec_left << 4) | (used_s10 << 2) | used_s12;
        if (memo.has(key)) return memo.get(key);

        if (memo.size >= 256) {
          var unlocked = [0, 1, 2].filter(function (s) { return !(lock_mask & (1 << s)); });
          var locked_excl = new Set();
          var need_set = new Set();
          for (var mb = 0; mb < missing_pri_list.length; mb++) {
            if (pri_mask & (1 << mb)) need_set.add(missing_pri_list[mb]);
            else locked_excl.add(missing_pri_list[mb]);
          }
          if (sec_left > 0) secSet.forEach(function (a) { need_set.add(a); });
          var p_h = Math.max(0.01, compute_prob_hitting_any_target(need_set, unlocked, locked_excl));
          var r = 1.0 / p_h;
          var lc = Math.min(2, _POPCNT3[lock_mask]);
          var c_mod = REROLL_MODULE_COST[lc] || 1;
          return { rolls: r, roll_mods: r * c_mod, roll_keys: 0.0, hit_prob: p_h, hold_rolls: r };
        }

        var cur_lcnt = _POPCNT3[lock_mask];
        if (cur_lcnt >= 3 || (cur_lcnt + _POPCNT3[pri_mask] + sec_left > 3)) {
          return { rolls: 1e6, roll_mods: 1e6, roll_keys: 0.0, hit_prob: 1e-6, hold_rolls: 1e6 };
        }

        var rem_s10 = Math.max(0, pool_s10 - used_s10);
        var rem_s12 = Math.max(0, pool_s12 - used_s12);
        var avail_total_w = pool_nonpri_w - 10 * used_s10 - 12 * used_s12;
        for (var pi = 0; pi < pri_items.length; pi++) {
          if (pri_mask & (1 << pri_items[pi].b)) avail_total_w += pri_items[pi].w;
        }
        if (avail_total_w <= 0) {
          return { rolls: 0.0, roll_mods: 0.0, roll_keys: 0.0, hit_prob: 1.0, hold_rolls: 0.0 };
        }

        var s10 = sec_left > 0 ? rem_s10 : 0;
        var s12 = sec_left > 0 ? rem_s12 : 0;
        var j10 = sec_left > 0 ? pool_j10 : (rem_s10 + pool_j10);
        var j12 = sec_left > 0 ? pool_j12 : (rem_s12 + pool_j12);

        var best_child_probs = new Map();
        var forced_stay_p = 0.0;
        var child_cache_local = new Map();

        var _get_child = function (nk) {
          if (((nk >> 4) & 31) === 0) {
            return { rolls: 0.0, roll_mods: 0.0, roll_keys: 0.0, hit_prob: 1.0, hold_rolls: 0.0 };
          }
          var c = child_cache_local.get(nk);
          if (c === undefined) {
            c = solve_state(nk >> 9, (nk >> 6) & 7, (nk >> 4) & 3, (nk >> 2) & 3, nk & 3);
            child_cache_local.set(nk, c);
          }
          return c;
        };

        var enum_draws = function (idx_slot, active_slots, n_active, cur_total_w, rem_pri_mask, cs10, cs12, cj10, cj12, cur_prob, hits) {
          if (cur_prob <= 1e-12) return;
          if (idx_slot === n_active) {
            if (hits.length === 0) {
              forced_stay_p += cur_prob;
              return;
            }
            var hit_pri_m = 0;
            var hit_sec_c = 0;
            for (var hi = 0; hi < hits.length; hi++) {
              if (hits[hi][1] === 0) hit_pri_m |= (1 << hits[hi][2]);
              else hit_sec_c += 1;
            }
            if (hit_pri_m === pri_mask && hit_sec_c >= sec_left) {
              var term_k = (lock_mask << 9);
              best_child_probs.set(term_k, (best_child_probs.get(term_k) || 0.0) + cur_prob);
              return;
            }

            var nh = hits.length;
            var best_nk = -1;
            var best_mods = 1e18;
            var maxHm = (1 << nh);
            for (var hm = 1; hm < maxHm; hm++) {
              var add_l = hm < 8 ? _POPCNT3[hm] : 3;
              if (cur_lcnt + add_l > 2) continue;
              var nlm = lock_mask;
              var npm = pri_mask;
              var nsl = sec_left;
              var nu10 = used_s10;
              var nu12 = used_s12;
              var valid = true;
              for (var bi = 0; bi < nh; bi++) {
                if (!((hm >> bi) & 1)) continue;
                var h = hits[bi];
                nlm |= (1 << h[0]);
                if (h[1] === 0) {
                  npm &= ~(1 << h[2]);
                } else {
                  if (nsl <= 0) {
                    valid = false;
                    break;
                  }
                  nsl -= 1;
                  if (h[2] === 10) nu10 += 1;
                  else nu12 += 1;
                }
              }
              if (!valid) continue;
              var nk = (nlm << 9) | (npm << 6) | (nsl << 4) | (nu10 << 2) | nu12;
              var cm = _get_child(nk).roll_mods;
              if (cm < best_mods - 1e-12) {
                best_mods = cm;
                best_nk = nk;
              }
            }
            if (best_nk === -1) {
              forced_stay_p += cur_prob;
            } else {
              best_child_probs.set(best_nk, (best_child_probs.get(best_nk) || 0.0) + cur_prob);
            }
            return;
          }

          var slot_id = active_slots[idx_slot];
          var nxt_idx = idx_slot + 1;
          if (cur_total_w <= 0) {
            enum_draws(nxt_idx, active_slots, n_active, cur_total_w, rem_pri_mask, cs10, cs12, cj10, cj12, cur_prob, hits);
            return;
          }

          for (var pii = 0; pii < pri_items.length; pii++) {
            var b_idx = pri_items[pii].b;
            if (rem_pri_mask & (1 << b_idx)) {
              var w = pri_items[pii].w;
              enum_draws(
                nxt_idx, active_slots, n_active, cur_total_w - w,
                rem_pri_mask & ~(1 << b_idx), cs10, cs12, cj10, cj12,
                cur_prob * (w / cur_total_w), hits.concat([[slot_id, 0, b_idx]])
              );
            }
          }
          if (cs10 > 0) {
            enum_draws(
              nxt_idx, active_slots, n_active, cur_total_w - 10,
              rem_pri_mask, cs10 - 1, cs12, cj10, cj12,
              cur_prob * ((10 * cs10) / cur_total_w), hits.concat([[slot_id, 1, 10]])
            );
          }
          if (cs12 > 0) {
            enum_draws(
              nxt_idx, active_slots, n_active, cur_total_w - 12,
              rem_pri_mask, cs10, cs12 - 1, cj10, cj12,
              cur_prob * ((12 * cs12) / cur_total_w), hits.concat([[slot_id, 1, 12]])
            );
          }
          if (cj10 > 0) {
            enum_draws(
              nxt_idx, active_slots, n_active, cur_total_w - 10,
              rem_pri_mask, cs10, cs12, cj10 - 1, cj12,
              cur_prob * ((10 * cj10) / cur_total_w), hits
            );
          }
          if (cj12 > 0) {
            enum_draws(
              nxt_idx, active_slots, n_active, cur_total_w - 12,
              rem_pri_mask, cs10, cs12, cj10, cj12 - 1,
              cur_prob * ((12 * cj12) / cur_total_w), hits
            );
          }
        };

        var slotConfigs = _SLOT_CONFIGS_FWD[lock_mask];
        for (var ci = 0; ci < slotConfigs.length; ci++) {
          var cfg = slotConfigs[ci];
          var n_act = cfg.active.length;
          if (n_act === 0) {
            forced_stay_p += cfg.cfg_p;
          } else {
            enum_draws(0, cfg.active, n_act, avail_total_w, pri_mask, s10, s12, j10, j12, cfg.cfg_p, []);
          }
        }

        var cur_locks = Math.min(2, cur_lcnt);
        var roll_mod_cost = REROLL_MODULE_COST[cur_locks] || 1;
        var roll_key_cost = 0.0;
        if (self.lock_mode !== 'module' && cur_locks > init_lock_count) {
          for (var lk_pos = init_lock_count + 1; lk_pos <= cur_locks; lk_pos++) {
            roll_key_cost += CUSTOM_LOCK_KEY_COST[lk_pos];
          }
        }

        // Howard Policy Iteration to decide which child outcomes to accept (V(child) < V(self)) vs discard (stay)
        var v_mods = 1e9;
        for (var iter = 0; iter < 25; iter++) {
          var p_stay_it = forced_stay_p;
          var sum_c_mods = 0.0;
          best_child_probs.forEach(function (pr, nk) {
            var cm = _get_child(nk).roll_mods;
            if (cm < v_mods - 1e-12) {
              sum_c_mods += pr * cm;
            } else {
              p_stay_it += pr;
            }
          });
          var p_adv_it = Math.max(1e-9, 1.0 - p_stay_it);
          var v_new = (roll_mod_cost + sum_c_mods) / p_adv_it;
          if (Math.abs(v_new - v_mods) < 1e-11) {
            v_mods = v_new;
            break;
          }
          v_mods = v_new;
        }

        var p_stay = forced_stay_p;
        var non_stay_raw = [];
        var sum_ns = 0.0;
        best_child_probs.forEach(function (pr, nk) {
          if (_get_child(nk).roll_mods < v_mods - 1e-12) {
            non_stay_raw.push([nk, pr]);
            sum_ns += pr;
          } else {
            p_stay += pr;
          }
        });

        var p_advance = Math.max(1e-6, 1.0 - p_stay);
        var exp_stay_rolls = 1.0 / p_advance;
        var total_rolls = exp_stay_rolls;
        var total_mods = exp_stay_rolls * roll_mod_cost;
        var total_keys = exp_stay_rolls * roll_key_cost;

        for (var nsi = 0; nsi < non_stay_raw.length; nsi++) {
          var nk_f = non_stay_raw[nsi][0];
          var pr_f = non_stay_raw[nsi][1];
          var cond_p = pr_f / p_advance;
          var ch = _get_child(nk_f);
          total_rolls += cond_p * ch.rolls;
          total_mods += cond_p * ch.roll_mods;
          total_keys += cond_p * ch.roll_keys;
        }

        var non_stay_norm = sum_ns > 0.0
          ? non_stay_raw.map(function (it) { return [it[0], it[1] / sum_ns]; })
          : [];
        state_graph.set(key, { non_stay_norm: non_stay_norm, p_stay: p_stay, c_mod_i: Math.round(roll_mod_cost) });
        var res = {
          rolls: total_rolls,
          roll_mods: total_mods,
          roll_keys: total_keys,
          hit_prob: Math.min(1.0, p_advance),
          hold_rolls: exp_stay_rolls
        };
        memo.set(key, res);
        return res;
      };

      var dp_res = solve_state(init_lock_mask, init_pri_mask, init_sec_left, 0, 0);
      var init_key = (init_lock_mask << 9) | (init_pri_mask << 6) | (init_sec_left << 4);
      var roll_mods_out = dp_res.roll_mods;
      var roll_keys_out = dp_res.roll_keys;
      var smart_perm_fees = new Map();

      if (this.lock_mode === 'smart' && state_graph.size > 0) {
        var lambda_eff = compute_effective_exchange_rate(
          this.inventory_modules, this.inventory_keys, Math.max(1.0, dp_res.rolls)
        );
        var smart_memo = new Map();
        var _solve_smart_billing = function (k, perm_cnt) {
          if (((k >> 4) & 31) === 0 || !state_graph.has(k)) return { m: 0.0, k: 0.0 };
          var sid = (k << 2) | perm_cnt;
          if (smart_memo.has(sid)) return smart_memo.get(sid);
          var nd = state_graph.get(k);
          var c_locks = Math.min(2, _POPCNT3[k >> 9]);
          var exp_stay = 1.0 / Math.max(1e-6, 1.0 - nd.p_stay);
          var r_rem = memo.has(k) ? memo.get(k).rolls : exp_stay;
          var add_perm_fee = 0;
          var new_perm_cnt = perm_cnt;
          var key_per_roll = 0.0;
          for (var pos = perm_cnt + 1; pos <= c_locks; pos++) {
            var k_rate = CUSTOM_LOCK_KEY_COST[pos];
            var f_mod = CUSTOM_MODULE_PERM_LOCK_COST[pos];
            if (r_rem * k_rate > f_mod * lambda_eff) {
              add_perm_fee += f_mod;
              new_perm_cnt = pos;
            } else {
              key_per_roll += k_rate;
            }
          }
          smart_perm_fees.set(sid, { fee: add_perm_fee, next_perm: new_perm_cnt });
          var tot_m = add_perm_fee + exp_stay * nd.c_mod_i;
          var tot_k = exp_stay * key_per_roll;
          for (var nsi = 0; nsi < nd.non_stay_norm.length; nsi++) {
            var ch = _solve_smart_billing(nd.non_stay_norm[nsi][0], new_perm_cnt);
            tot_m += nd.non_stay_norm[nsi][1] * ch.m;
            tot_k += nd.non_stay_norm[nsi][1] * ch.k;
          }
          var sres = { m: tot_m, k: tot_k };
          smart_memo.set(sid, sres);
          return sres;
        };
        var smart_out = _solve_smart_billing(init_key, init_lock_count);
        roll_mods_out = smart_out.m;
        roll_keys_out = smart_out.k;
      }

      return {
        expected_rolls: dp_res.rolls,
        first_step_hit_prob: dp_res.hit_prob,
        first_lock_hold_rolls: dp_res.hold_rolls,
        roll_modules_total: roll_mods_out,
        roll_keys_extra: roll_keys_out,
        init_key: init_key,
        init_lock_count: init_lock_count,
        smart_perm_fees: smart_perm_fees,
        state_graph: state_graph,
        is_empty: false
      };
    },

    _eval_stage1_dual_pmf: function (graph_info, terminal_pmf2, cap) {
      var term_vec1 = new Float64Array(cap + 1);
      term_vec1[0] = 1.0;
      var term_vec2 = new Float64Array(cap + 1);
      var lo2 = cap + 1;
      var hi2 = -1;
      if (terminal_pmf2) {
        var copyLen = Math.min(cap + 1, terminal_pmf2.length);
        for (var i = 0; i < copyLen; i++) {
          var v = terminal_pmf2[i];
          term_vec2[i] = v;
          if (v > 1e-15) {
            if (i < lo2) lo2 = i;
            hi2 = i;
          }
        }
      }
      if (graph_info.is_empty) {
        return { s1_pmf: term_vec1, grad_pmf: term_vec2 };
      }

      var state_graph = graph_info.state_graph;
      var smart_perm_fees = graph_info.smart_perm_fees || new Map();
      var init_lock_cnt = graph_info.init_lock_count || 0;
      var p_fb_default = Math.max(0.01, Math.min(1.0, graph_info.first_step_hit_prob || 0.1));
      var pmf_memo = new Map();

      var _shift_vec = function (vec, lo, hi, shift_i) {
        if (shift_i <= 0 || lo > hi) return { arr: vec, lo: lo, hi: hi };
        var outV = new Float64Array(cap + 1);
        var n_lo = cap + 1, n_hi = -1;
        var end = Math.min(hi, cap - shift_i);
        for (var m = lo; m <= end; m++) {
          var v = vec[m];
          if (v > 0.0) {
            var nm = m + shift_i;
            outV[nm] = v;
            if (nm < n_lo) n_lo = nm;
            if (nm > n_hi) n_hi = nm;
          }
        }
        return { arr: outV, lo: n_lo, hi: n_hi };
      };

      var _dag_dual = function (key, perm_cnt) {
        if (((key >> 4) & 31) === 0) {
          return { a1: term_vec1, l1: 0, h1: 0, a2: term_vec2, l2: lo2, h2: hi2 };
        }
        var memo_k = (key << 2) | perm_cnt;
        if (pmf_memo.has(memo_k)) return pmf_memo.get(memo_k);

        if (!state_graph.has(key)) {
          var lc = Math.min(2, _POPCNT3[key >> 9]);
          var c_fb = REROLL_MODULE_COST[lc] || 1;
          var r1_fb = _advance_recurrence_sparse(term_vec1, 0, 0, c_fb, p_fb_default, 1.0 - p_fb_default, cap);
          var r2_fb = _advance_recurrence_sparse(term_vec2, lo2, hi2, c_fb, p_fb_default, 1.0 - p_fb_default, cap);
          var entry_fb = { a1: r1_fb.arr, l1: r1_fb.lo, h1: r1_fb.hi, a2: r2_fb.arr, l2: r2_fb.lo, h2: r2_fb.hi };
          pmf_memo.set(memo_k, entry_fb);
          return entry_fb;
        }

        var node = state_graph.get(key);
        var non_stay = node.non_stay_norm;
        if (!non_stay || non_stay.length === 0) {
          var entry_term = { a1: term_vec1, l1: 0, h1: 0, a2: term_vec2, l2: lo2, h2: hi2 };
          pmf_memo.set(memo_k, entry_term);
          return entry_term;
        }

        var feeInfo = smart_perm_fees.get(memo_k);
        var add_perm_fee = feeInfo ? feeInfo.fee : 0;
        var next_perm_cnt = feeInfo ? feeInfo.next_perm : perm_cnt;

        var child1 = new Float64Array(cap + 1);
        var child2 = new Float64Array(cap + 1);
        var c_lo1 = cap + 1, c_hi1 = -1;
        var c_lo2 = cap + 1, c_hi2 = -1;

        for (var ni = 0; ni < non_stay.length; ni++) {
          var nk = non_stay[ni][0];
          var w_c = non_stay[ni][1];
          var src = _dag_dual(nk, next_perm_cnt);
          if (src.l1 <= src.h1) {
            var end1 = src.h1 > cap ? cap : src.h1;
            if (src.l1 < c_lo1) c_lo1 = src.l1;
            if (end1 > c_hi1) c_hi1 = end1;
            var s1a = src.a1;
            for (var m1 = src.l1; m1 <= end1; m1++) {
              var v1 = s1a[m1];
              if (v1 > 0.0) child1[m1] += w_c * v1;
            }
          }
          if (src.l2 <= src.h2) {
            var end2 = src.h2 > cap ? cap : src.h2;
            if (src.l2 < c_lo2) c_lo2 = src.l2;
            if (end2 > c_hi2) c_hi2 = end2;
            var s2a = src.a2;
            for (var m2 = src.l2; m2 <= end2; m2++) {
              var v2 = s2a[m2];
              if (v2 > 0.0) child2[m2] += w_c * v2;
            }
          }
        }

        var p_adv_eff = Math.max(1e-6, 1.0 - node.p_stay);
        var res1 = _advance_recurrence_sparse(child1, c_lo1, c_hi1, node.c_mod_i, p_adv_eff, node.p_stay, cap);
        var res2 = _advance_recurrence_sparse(child2, c_lo2, c_hi2, node.c_mod_i, p_adv_eff, node.p_stay, cap);
        if (add_perm_fee > 0) {
          res1 = _shift_vec(res1.arr, res1.lo, res1.hi, add_perm_fee);
          res2 = _shift_vec(res2.arr, res2.lo, res2.hi, add_perm_fee);
        }
        var entry = { a1: res1.arr, l1: res1.lo, h1: res1.hi, a2: res2.arr, l2: res2.lo, h2: res2.hi };
        pmf_memo.set(memo_k, entry);
        return entry;
      };

      var out = _dag_dual(graph_info.init_key, init_lock_cnt);
      return { s1_pmf: out.a1, grad_pmf: out.a2 };
    },

    _eval_stage1_pmf: function (graph_info, terminal_pmf, cap) {
      return this._eval_stage1_dual_pmf(graph_info, terminal_pmf, cap).grad_pmf;
    }
  };

  if (ns.ev_locks && ns.ev_locks.SingleGearDPSolver) {
    Object.assign(ns.ev_locks.SingleGearDPSolver.prototype, stage1Methods);
  }

  var stage1Dag = {
    _prob_miss_grouped_draws: _prob_miss_grouped_draws,
    compute_prob_hitting_any_target: compute_prob_hitting_any_target,
    methods: stage1Methods
  };

  ns.stage1_dag = stage1Dag;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = stage1Dag;
  }
})(typeof window !== 'undefined' ? window : globalThis);;

// === Module: shared/core/stage2_markov.js ===
/**
 * Stage-2 Reset-Attributes Markov Chain & Post-Stage-1 Mixture Solver.
 */
(function (global) {
  'use strict';

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  var C = ns.constants || (typeof require === 'function' ? require('./constants.js') : {});
  var PMF = ns.pmf_math || (typeof require === 'function' ? require('./pmf_math.js') : {});
  var Mech = ns.mechanics || (typeof require === 'function' ? require('./mechanics.js') : {});

  var TIER_WEIGHTS = C.TIER_WEIGHTS;
  var REROLL_MODULE_COST = C.REROLL_MODULE_COST;
  var CUSTOM_LOCK_KEY_COST = C.CUSTOM_LOCK_KEY_COST;
  var CUSTOM_MODULE_PERM_LOCK_COST = C.CUSTOM_MODULE_PERM_LOCK_COST;
  var compute_effective_exchange_rate = PMF.compute_effective_exchange_rate;
  var geometric_quantile_rolls = PMF.geometric_quantile_rolls;
  var get_conditional_tier_probs = Mech.get_conditional_tier_probs;

  var _TIER_SURVIVAL_PROB = (function () {
    var out = [0.0];
    for (var t = 1; t <= 15; t++) {
      var s = 0.0;
      for (var k = t - 1; k < TIER_WEIGHTS.length; k++) s += TIER_WEIGHTS[k];
      out.push(s);
    }
    return out;
  })();

  var _AVG_RETRY_PROB = (function () {
    var out = [1.0, 1.0];
    for (var t = 2; t <= 15; t++) {
      var fail_weights = [];
      var sum_fw = 0.0;
      for (var k = 1; k < t; k++) {
        var fw = TIER_WEIGHTS[k - 1];
        fail_weights.push(fw);
        sum_fw += fw;
      }
      if (sum_fw <= 0.0) {
        out.push(1.0);
        continue;
      }
      var p_retry = 0.0;
      for (var ti = 0; ti < fail_weights.length; ti++) {
        var c_probs = get_conditional_tier_probs(ti + 1);
        var sHit = 0.0;
        for (var j = t - 1; j < c_probs.length; j++) sHit += c_probs[j];
        p_retry += (fail_weights[ti] / sum_fw) * sHit;
      }
      out.push(Math.max(0.01, Math.min(1.0, p_retry)));
    }
    return out;
  })();

  var PMF_CAP = C.PMF_CAP || { min: 240, max: 3000, mult: 3.6, pad: 80 };

  function _tier_to_class(tier, req_t) {
    if (tier >= req_t) return 3;
    if (tier <= 5) return 0;
    if (tier <= 10) return 1;
    return 2;
  }

  function _class_transition_probs(cur_tier, req_t) {
    var cp = get_conditional_tier_probs(cur_tier);
    var acc = [0.0, 0.0, 0.0, 0.0];
    for (var nxt_t = 1; nxt_t <= 15; nxt_t++) {
      var p = cp[nxt_t - 1];
      if (p > 0.0) acc[_tier_to_class(nxt_t, req_t)] += p;
    }
    var out = [];
    for (var c = 0; c < 4; c++) {
      if (acc[c] > 1e-12) out.push([c, acc[c]]);
    }
    return out;
  }

  var _CLASS_REP_TIER = [1, 6, 11];

  function _solve_stage2_mdp_dag_pmf(plan, cap) {
    var dag_nodes = plan.dag_nodes;
    var init_state = plan.init_state;
    var term_state = plan.term_state;
    var smart_perm_fees = plan.smart_perm_fees || new Map();
    var base_locks = plan.base_locks || 0;
    var zeroVec = new Float64Array(cap + 1);
    zeroVec[0] = 1.0;

    var _shift_arr = function (arr_in, hi_in, shift_i) {
      if (shift_i <= 0 || hi_in < 0) return { arr: arr_in, hi: hi_in };
      var outA = new Float64Array(cap + 1);
      var end = Math.min(hi_in, cap - shift_i);
      var n_hi = -1;
      for (var m = 0; m <= end; m++) {
        var v = arr_in[m];
        if (v > 0.0) {
          var nm = m + shift_i;
          outA[nm] = v;
          if (nm > n_hi) n_hi = nm;
        }
      }
      return { arr: outA, hi: n_hi };
    };

    var memo = new Map();
    var _eval = function (stKey, perm_cnt) {
      if (stKey === term_state) return { arr: zeroVec, hi: 0 };
      var mk = stKey + '|' + perm_cnt;
      if (memo.has(mk)) return memo.get(mk);
      var feeInfo = smart_perm_fees.get(mk);
      var add_perm_fee = feeInfo ? feeInfo.fee : 0;
      var next_perm_cnt = feeInfo ? feeInfo.next_perm : perm_cnt;
      var nd = dag_nodes.get(stKey);
      var c_mod_i = nd.c_mod_i;
      var p_stay = nd.p_stay;
      var ch_list = nd.children_list;
      var sum_cp = 0.0;
      for (var ci = 0; ci < ch_list.length; ci++) sum_cp += ch_list[ci][1];
      var child_pmf = new Float64Array(cap + 1);
      var child_hi = -1;
      if (sum_cp > 0.0) {
        for (var cj = 0; cj < ch_list.length; cj++) {
          var w_c = ch_list[cj][1] / sum_cp;
          var srcE = _eval(ch_list[cj][0], next_perm_cnt);
          if (srcE.hi < 0) continue;
          var end_m = srcE.hi > cap ? cap : srcE.hi;
          if (end_m > child_hi) child_hi = end_m;
          var src = srcE.arr;
          for (var m = 0; m <= end_m; m++) {
            var v = src[m];
            if (v > 0.0) child_pmf[m] += w_c * v;
          }
        }
      }

      var arr = new Float64Array(cap + 1);
      if (child_hi < 0 || c_mod_i > cap) {
        var emptyR = { arr: arr, hi: -1 };
        memo.set(mk, emptyR);
        return emptyR;
      }
      var p_adv_eff = Math.max(1e-6, 1.0 - p_stay);
      var main_end = Math.min(cap, child_hi + c_mod_i);
      var hi = -1;
      for (var m2 = c_mod_i; m2 <= main_end; m2++) {
        var val = p_adv_eff * child_pmf[m2 - c_mod_i] + p_stay * arr[m2 - c_mod_i];
        arr[m2] = val;
        if (val > 1e-15) hi = m2;
      }
      if (p_stay > 0.0 && main_end < cap) {
        var zero_run = 0;
        for (var m3 = main_end + 1; m3 <= cap; m3++) {
          var val3 = p_stay * arr[m3 - c_mod_i];
          if (val3 <= 1e-15) {
            zero_run += 1;
            if (zero_run >= c_mod_i) break;
          } else {
            zero_run = 0;
            arr[m3] = val3;
            hi = m3;
          }
        }
      }
      var outObj = add_perm_fee > 0 ? _shift_arr(arr, hi, add_perm_fee) : { arr: arr, hi: hi };
      memo.set(mk, outObj);
      return outObj;
    };

    if (init_state !== null && dag_nodes.has(init_state)) {
      var res0 = _eval(init_state, base_locks);
      return { pmf: res0.arr, hi: res0.hi };
    }
    var c_mod_0 = plan.c_mod_0;
    var init_children = plan.init_children;
    var s2_pmf = new Float64Array(cap + 1);
    var s2_hi = -1;
    if (c_mod_0 <= cap) {
      for (var ii = 0; ii < init_children.length; ii++) {
        var n_st = init_children[ii][0];
        var tp = init_children[ii][1];
        var src0 = _eval(n_st, base_locks);
        if (src0.hi < 0) continue;
        var end0 = Math.min(cap, src0.hi + c_mod_0);
        for (var m0 = c_mod_0; m0 <= end0; m0++) {
          var v0 = src0.arr[m0 - c_mod_0];
          if (v0 > 0.0) {
            s2_pmf[m0] += tp * v0;
            if (m0 > s2_hi) s2_hi = m0;
          }
        }
      }
    }
    return { pmf: s2_pmf, hi: s2_hi };
  }

  function _solve_stage2_plan_pmf(plan, cap) {
    var n_unmet = plan.n_unmet;
    if (n_unmet === 0) {
      var zeroOut = new Float64Array(cap + 1);
      zeroOut[0] = 1.0;
      return { pmf: zeroOut, hi: 0 };
    }
    if (plan.is_mdp_dag) {
      return _solve_stage2_mdp_dag_pmf(plan, cap);
    }

    var trans_cache = plan.trans_cache;
    var init_children = plan.init_children;
    var c_mod_0 = plan.c_mod_0;
    var smart_perm_fees = plan.smart_perm_fees || new Map();
    var base_locks = plan.base_locks || 0;
    var zeroVec = new Float64Array(cap + 1);
    zeroVec[0] = 1.0;

    var _shift_arr = function (arr_in, hi_in, shift_i) {
      if (shift_i <= 0 || hi_in < 0) return { arr: arr_in, hi: hi_in };
      var outA = new Float64Array(cap + 1);
      var end = Math.min(hi_in, cap - shift_i);
      var n_hi = -1;
      for (var m = 0; m <= end; m++) {
        var v = arr_in[m];
        if (v > 0.0) {
          var nm = m + shift_i;
          outA[nm] = v;
          if (nm > n_hi) n_hi = nm;
        }
      }
      return { arr: outA, hi: n_hi };
    };

    var pmf_retry = new Map();
    var _solve_mask_pmf = function (msk, perm_cnt) {
      if (msk === 0) return { arr: zeroVec, hi: 0 };
      var mk = (msk << 2) | perm_cnt;
      if (pmf_retry.has(mk)) return pmf_retry.get(mk);
      var feeInfo = smart_perm_fees.get(mk);
      var add_perm_fee = feeInfo ? feeInfo.fee : 0;
      var next_perm_cnt = feeInfo ? feeInfo.next_perm : perm_cnt;
      var tc = trans_cache[msk];
      var c_mod_i = tc.c_mod_i;
      var p_stay_m = tc.p_stay;
      var ch_list = tc.children_list;
      var sum_child_p = 0.0;
      for (var ci = 0; ci < ch_list.length; ci++) sum_child_p += ch_list[ci][1];
      var child_pmf = new Float64Array(cap + 1);
      var child_hi = -1;
      if (sum_child_p > 0.0) {
        for (var cj = 0; cj < ch_list.length; cj++) {
          var n_mask = ch_list[cj][0];
          var tp = ch_list[cj][1];
          var w_c = tp / sum_child_p;
          var srcEntry = _solve_mask_pmf(n_mask, next_perm_cnt);
          if (srcEntry.hi < 0) continue;
          var end_m = srcEntry.hi > cap ? cap : srcEntry.hi;
          if (end_m > child_hi) child_hi = end_m;
          var src = srcEntry.arr;
          for (var m = 0; m <= end_m; m++) {
            var v = src[m];
            if (v > 0.0) child_pmf[m] += w_c * v;
          }
        }
      }

      var arr = new Float64Array(cap + 1);
      if (child_hi < 0 || c_mod_i > cap) {
        var emptyE = { arr: arr, hi: -1 };
        pmf_retry.set(mk, emptyE);
        return emptyE;
      }

      var p_adv_eff = Math.max(1e-6, 1.0 - p_stay_m);
      var main_end = Math.min(cap, child_hi + c_mod_i);
      var hi = -1;
      for (var am = c_mod_i; am <= main_end; am++) {
        var val = p_adv_eff * child_pmf[am - c_mod_i] + p_stay_m * arr[am - c_mod_i];
        arr[am] = val;
        if (val > 1e-15) hi = am;
      }
      if (p_stay_m > 0.0 && main_end < cap) {
        var zero_run = 0;
        for (var tm = main_end + 1; tm <= cap; tm++) {
          var tval = p_stay_m * arr[tm - c_mod_i];
          if (tval <= 1e-15) {
            zero_run += 1;
            if (zero_run >= c_mod_i) break;
          } else {
            zero_run = 0;
            arr[tm] = tval;
            hi = tm;
          }
        }
      }
      var resE = add_perm_fee > 0 ? _shift_arr(arr, hi, add_perm_fee) : { arr: arr, hi: hi };
      pmf_retry.set(mk, resE);
      return resE;
    };

    var s2_pmf = new Float64Array(cap + 1);
    var s2_hi = -1;
    if (c_mod_0 <= cap) {
      for (var ic = 0; ic < init_children.length; ic++) {
        var nm_i = init_children[ic][0];
        var tp_i = init_children[ic][1];
        var srcEntryI = _solve_mask_pmf(nm_i, base_locks);
        if (srcEntryI.hi < 0) continue;
        var endI = Math.min(cap, srcEntryI.hi + c_mod_0);
        var src_i = srcEntryI.arr;
        for (var sm = c_mod_0; sm <= endI; sm++) {
          var sv = src_i[sm - c_mod_0];
          if (sv > 0.0) {
            s2_pmf[sm] += tp_i * sv;
            if (sm > s2_hi) s2_hi = sm;
          }
        }
      }
    }
    return { pmf: s2_pmf, hi: s2_hi };
  }

  /** Stage-2 Markov prototype methods attached onto SingleGearDPSolver.prototype. */
  var stage2Methods = {
    _average_retry_prob_for_tier: function (min_t) {
      if (min_t <= 1) return 1.0;
      if (min_t > 15) return _AVG_RETRY_PROB[15];
      return _AVG_RETRY_PROB[min_t | 0];
    },

    _solve_stage2_from_unmet_specs: function (unmet_specs, base_locks, compute_pmf, max_cost, return_plan) {
      if (compute_pmf === undefined) compute_pmf = true;
      if (max_cost === undefined) max_cost = null;

      var self = this;
      var n_unmet = unmet_specs.length;
      if (n_unmet === 0) {
        var cap0 = (max_cost !== null && max_cost !== undefined) ? parseInt(max_cost, 10) : 0;
        var zeroPmf = [];
        if (compute_pmf) {
          zeroPmf = new Float64Array(cap0 + 1);
          zeroPmf[0] = 1.0;
        }
        var out0 = {
          n_unmet: 0,
          expected_rolls: 0.0,
          expected_modules_rolls: 0.0,
          extra_keys_rolls: 0.0,
          next_hit_rolls: 0.0,
          next_hit_modules: 0.0,
          next_hit_p50_modules: 0,
          next_hit_p90_modules: 0,
          next_hit_p95_modules: 0,
          pmf: zeroPmf
        };
        if (return_plan) out0._pmf_plan = { n_unmet: 0 };
        return out0;
      }

      var bLocks = Math.min(2, Math.max(0, parseInt(base_locks, 10) || 0));
      var _extra_lock_key_cost = function (num_l) {
        if (self.lock_mode === 'module' || num_l <= bLocks) return 0.0;
        var cost = 0.0;
        for (var lk_pos = bLocks + 1; lk_pos <= Math.min(2, num_l); lk_pos++) {
          cost += CUSTOM_LOCK_KEY_COST[lk_pos];
        }
        return cost;
      };

      var v_retry_rolls = { 0: 0.0 };
      var v_retry_mods = { 0: 0.0 };
      var v_retry_extra_keys = { 0: 0.0 };
      var trans_cache = {};

      for (var mask = 1; mask < (1 << n_unmet); mask++) {
        var bits = [];
        for (var i = 0; i < n_unmet; i++) {
          if (mask & (1 << i)) bits.push(i);
        }
        var cur_locks = Math.min(2, bLocks + (n_unmet - bits.length));
        var c_mod = REROLL_MODULE_COST[cur_locks] || 1;
        var c_extra_key = _extra_lock_key_cost(cur_locks);

        var p_stay = 0.0;
        var sum_child_r = 0.0;
        var sum_child_m = 0.0;
        var sum_child_k = 0.0;
        var children_list = [];

        var k_len = bits.length;
        for (var h_mask = 0; h_mask < (1 << k_len); h_mask++) {
          var trans_p = 1.0;
          var next_mask = mask;
          for (var bi = 0; bi < k_len; bi++) {
            var p_s = unmet_specs[bits[bi]][1];
            if (h_mask & (1 << bi)) {
              trans_p *= p_s;
              next_mask &= ~(1 << bits[bi]);
            } else {
              trans_p *= (1.0 - p_s);
            }
          }
          if (next_mask === mask) {
            p_stay = trans_p;
          } else {
            children_list.push([next_mask, trans_p]);
            sum_child_r += trans_p * v_retry_rolls[next_mask];
            sum_child_m += trans_p * v_retry_mods[next_mask];
            sum_child_k += trans_p * v_retry_extra_keys[next_mask];
          }
        }

        var denom = Math.max(1e-6, 1.0 - p_stay);
        v_retry_rolls[mask] = (1.0 + sum_child_r) / denom;
        v_retry_mods[mask] = (c_mod + sum_child_m) / denom;
        v_retry_extra_keys[mask] = (c_extra_key + sum_child_k) / denom;
        trans_cache[mask] = { c_mod_i: c_mod, p_stay: p_stay, denom: denom, children_list: children_list };
      }

      var full_mask = (1 << n_unmet) - 1;
      var c_mod_0 = REROLL_MODULE_COST[bLocks] || 1;
      var c_extra_key_0 = _extra_lock_key_cost(bLocks);

      var exp_r = 1.0;
      var exp_m = c_mod_0;
      var exp_extra_k = c_extra_key_0;
      var init_children = [];

      for (var hm = 0; hm < (1 << n_unmet); hm++) {
        var tp0 = 1.0;
        var nm0 = full_mask;
        for (var bi0 = 0; bi0 < n_unmet; bi0++) {
          var p_init = unmet_specs[bi0][0];
          if (hm & (1 << bi0)) {
            tp0 *= p_init;
            nm0 &= ~(1 << bi0);
          } else {
            tp0 *= (1.0 - p_init);
          }
        }
        if (tp0 > 0.0) init_children.push([nm0, tp0]);
        if (nm0 > 0) {
          exp_r += tp0 * v_retry_rolls[nm0];
          exp_m += tp0 * v_retry_mods[nm0];
          exp_extra_k += tp0 * v_retry_extra_keys[nm0];
        }
      }

      var prod_miss_0 = 1.0;
      var prod_miss_r = 1.0;
      for (var si = 0; si < unmet_specs.length; si++) {
        prod_miss_0 *= (1.0 - unmet_specs[si][0]);
        prod_miss_r *= (1.0 - unmet_specs[si][1]);
      }
      var p0_any = Math.max(1e-6, Math.min(1.0, 1.0 - prod_miss_0));
      var pr_any = Math.max(1e-6, Math.min(1.0, 1.0 - prod_miss_r));
      var next_hit_rolls = 1.0 + (1.0 - p0_any) / pr_any;
      var next_hit_mods = next_hit_rolls * c_mod_0;
      var next_hit_p50_mods = geometric_quantile_rolls(p0_any, pr_any, 0.50) * c_mod_0;
      var next_hit_p90_mods = geometric_quantile_rolls(p0_any, pr_any, 0.90) * c_mod_0;
      var next_hit_p95_mods = geometric_quantile_rolls(p0_any, pr_any, 0.95) * c_mod_0;

      var smart_perm_fees = new Map();
      if (this.lock_mode === 'smart' && n_unmet >= 1) {
        var lambda_eff = compute_effective_exchange_rate(
          this.inventory_modules, this.inventory_keys, Math.max(1.0, exp_r)
        );
        var s2_smart_memo = new Map();
        var _popcnt = function (x) {
          var c = 0;
          while (x) { c += (x & 1); x >>= 1; }
          return c;
        };
        var _solve_s2_smart = function (msk, perm_cnt) {
          if (msk === 0) return { m: 0.0, k: 0.0 };
          var sid = (msk << 2) | perm_cnt;
          if (s2_smart_memo.has(sid)) return s2_smart_memo.get(sid);
          var tc = trans_cache[msk];
          var bits_rem = _popcnt(msk);
          var c_locks = Math.min(2, bLocks + (n_unmet - bits_rem));
          var r_rem = v_retry_rolls[msk];
          var add_perm = 0;
          var new_perm = perm_cnt;
          var k_roll = 0.0;
          for (var pos = perm_cnt + 1; pos <= c_locks; pos++) {
            var k_rate = CUSTOM_LOCK_KEY_COST[pos];
            var f_mod = CUSTOM_MODULE_PERM_LOCK_COST[pos];
            if (r_rem * k_rate > f_mod * lambda_eff) {
              add_perm += f_mod;
              new_perm = pos;
            } else {
              k_roll += k_rate;
            }
          }
          smart_perm_fees.set(sid, { fee: add_perm, next_perm: new_perm });
          var sm = 0.0, sk = 0.0;
          for (var ci = 0; ci < tc.children_list.length; ci++) {
            var ch = _solve_s2_smart(tc.children_list[ci][0], new_perm);
            sm += tc.children_list[ci][1] * ch.m;
            sk += tc.children_list[ci][1] * ch.k;
          }
          var sres = { m: add_perm + (tc.c_mod_i + sm) / tc.denom, k: (k_roll + sk) / tc.denom };
          s2_smart_memo.set(sid, sres);
          return sres;
        };
        exp_m = c_mod_0;
        exp_extra_k = c_extra_key_0;
        for (var ii0 = 0; ii0 < init_children.length; ii0++) {
          var nm0 = init_children[ii0][0];
          var tp0 = init_children[ii0][1];
          if (nm0 > 0) {
            var ch0 = _solve_s2_smart(nm0, bLocks);
            exp_m += tp0 * ch0.m;
            exp_extra_k += tp0 * ch0.k;
          }
        }
      }

      var plan = {
        n_unmet: n_unmet,
        c_mod_0: c_mod_0,
        base_locks: bLocks,
        smart_perm_fees: smart_perm_fees,
        trans_cache: trans_cache,
        init_children: init_children
      };
      var s2_pmf = [];
      if (compute_pmf) {
        var cap = (max_cost !== null && max_cost !== undefined)
          ? parseInt(max_cost, 10)
          : Math.min(3000, Math.max(240, Math.ceil(3.6 * exp_m + 80)));
        s2_pmf = _solve_stage2_plan_pmf(plan, cap).pmf;
      }

      var out = {
        n_unmet: n_unmet,
        expected_rolls: exp_r,
        expected_modules_rolls: exp_m,
        extra_keys_rolls: exp_extra_k,
        next_hit_rolls: next_hit_rolls,
        next_hit_modules: next_hit_mods,
        next_hit_p50_modules: next_hit_p50_mods,
        next_hit_p90_modules: next_hit_p90_mods,
        next_hit_p95_modules: next_hit_p95_mods,
        pmf: s2_pmf
      };
      if (return_plan) out._pmf_plan = plan;
      return out;
    },

    _solve_stage2_tier_mdp: function (slot_specs, base_locks, compute_pmf, max_cost) {
      if (compute_pmf === undefined) compute_pmf = true;
      if (max_cost === undefined) max_cost = null;

      var n = slot_specs.length;
      if (n === 0) {
        var cap0 = (max_cost !== null && max_cost !== undefined) ? parseInt(max_cost, 10) : 0;
        var p0 = [];
        if (compute_pmf) {
          p0 = new Float64Array(cap0 + 1);
          p0[0] = 1.0;
        }
        return {
          n_unmet: 0,
          expected_rolls: 0.0,
          expected_modules_rolls: 0.0,
          extra_keys_rolls: 0.0,
          next_hit_rolls: 0.0,
          next_hit_modules: 0.0,
          next_hit_p50_modules: 0,
          next_hit_p90_modules: 0,
          next_hit_p95_modules: 0,
          pmf: p0
        };
      }

      var self = this;
      base_locks = Math.min(2, Math.max(0, parseInt(base_locks || 0, 10)));
      var req_ts = slot_specs.map(function (sp) { return sp[1]; });
      var termVec = [];
      for (var ti = 0; ti < n; ti++) termVec.push(3);
      var term_state = termVec.join(',');

      var _extra_lock_key_cost = function (num_l) {
        if (self.lock_mode === 'module' || num_l <= base_locks) return 0.0;
        var s = 0.0;
        var lim = Math.min(2, num_l);
        for (var lk_pos = base_locks + 1; lk_pos <= lim; lk_pos++) {
          s += CUSTOM_LOCK_KEY_COST[lk_pos] || 0.0;
        }
        return s;
      };

      var slot_trans = [];
      var valid_unmet_classes = [];
      for (var si = 0; si < n; si++) {
        var rt = req_ts[si];
        var tmap = {};
        var vc = [];
        if (rt > 1) { vc.push(0); tmap[0] = _class_transition_probs(_CLASS_REP_TIER[0], rt); }
        if (rt > 6) { vc.push(1); tmap[1] = _class_transition_probs(_CLASS_REP_TIER[1], rt); }
        if (rt > 11) { vc.push(2); tmap[2] = _class_transition_probs(_CLASS_REP_TIER[2], rt); }
        slot_trans.push(tmap);
        valid_unmet_classes.push(vc);
      }

      var v_mods = new Map();
      var v_rolls = new Map();
      var v_keys = new Map();
      v_mods.set(term_state, 0.0);
      v_rolls.set(term_state, 0.0);
      v_keys.set(term_state, 0.0);
      var dag_nodes = new Map();

      var popcnt = function (x) {
        var c = 0;
        while (x) { c += (x & 1); x >>= 1; }
        return c;
      };
      var masks_by_k = [];
      for (var m = 1; m < (1 << n); m++) masks_by_k.push(m);
      masks_by_k.sort(function (a, b) { return (popcnt(a) - popcnt(b)) || (a - b); });

      for (var mi = 0; mi < masks_by_k.length; mi++) {
        var mask = masks_by_k[mi];
        var active_idxs = [];
        for (var bit = 0; bit < n; bit++) {
          if (mask & (1 << bit)) active_idxs.push(bit);
        }
        var k = active_idxs.length;
        var cur_locks = Math.min(2, base_locks + (n - k));
        var c_mod_i = REROLL_MODULE_COST[cur_locks] || 1;
        var c_mod = Number(c_mod_i);
        var c_key = _extra_lock_key_cost(cur_locks);

        var states_vec = [termVec.slice()];
        for (var ai_i = 0; ai_i < active_idxs.length; ai_i++) {
          var ai = active_idxs[ai_i];
          var vcList = valid_unmet_classes[ai];
          var next_list = [];
          for (var sv_i = 0; sv_i < states_vec.length; sv_i++) {
            for (var cvi = 0; cvi < vcList.length; cvi++) {
              var cpv = states_vec[sv_i].slice();
              cpv[ai] = vcList[cvi];
              next_list.push(cpv);
            }
          }
          states_vec = next_list;
        }

        var states_keys = states_vec.map(function (v) { return v.join(','); });
        var raw_trans = new Map();
        for (var si2 = 0; si2 < states_vec.length; si2++) {
          var stV = states_vec[si2];
          var stK = states_keys[si2];
          var outcomes = [[stV.slice(), 1.0]];
          for (var ai_j = 0; ai_j < active_idxs.length; ai_j++) {
            var aIdx = active_idxs[ai_j];
            var t_list = slot_trans[aIdx][stV[aIdx]];
            var next_out = [];
            for (var oi = 0; oi < outcomes.length; oi++) {
              var cur_vec = outcomes[oi][0];
              var cur_p = outcomes[oi][1];
              for (var tli = 0; tli < t_list.length; tli++) {
                var nv = cur_vec.slice();
                nv[aIdx] = t_list[tli][0];
                next_out.push([nv, cur_p * t_list[tli][1]]);
              }
            }
            outcomes = next_out;
          }
          raw_trans.set(stK, outcomes.map(function (o) { return [o[0].join(','), o[1]]; }));
          v_mods.set(stK, 1e6);
        }

        for (var it = 0; it < 40; it++) {
          var max_diff = 0.0;
          for (var sk_i = 0; sk_i < states_keys.length; sk_i++) {
            var stK2 = states_keys[sk_i];
            var p_stay = 0.0;
            var sum_cm = 0.0;
            var v_cur = v_mods.get(stK2);
            var rts = raw_trans.get(stK2);
            for (var ri = 0; ri < rts.length; ri++) {
              var n_st = rts[ri][0];
              var pr = rts[ri][1];
              if (n_st === stK2) {
                p_stay += pr;
              } else {
                var vn = v_mods.get(n_st);
                if (vn < v_cur - 1e-12) sum_cm += pr * vn;
                else p_stay += pr;
              }
            }
            var denom = Math.max(1e-9, 1.0 - p_stay);
            var v_new = (c_mod + sum_cm) / denom;
            var diff = Math.abs(v_new - v_cur);
            if (diff > max_diff) max_diff = diff;
            v_mods.set(stK2, v_new);
          }
          if (max_diff < 1e-11) break;
        }

        var sorted_keys = states_keys.slice().sort(function (a, b) {
          return v_mods.get(a) - v_mods.get(b);
        });
        for (var ssi = 0; ssi < sorted_keys.length; ssi++) {
          var stK3 = sorted_keys[ssi];
          var p_stay3 = 0.0;
          var children_list = [];
          var sum_r = 0.0;
          var sum_m = 0.0;
          var sum_k = 0.0;
          var v_cur3 = v_mods.get(stK3);
          var rts3 = raw_trans.get(stK3);
          for (var ri3 = 0; ri3 < rts3.length; ri3++) {
            var n_st3 = rts3[ri3][0];
            var pr3 = rts3[ri3][1];
            if (n_st3 !== stK3 && v_mods.get(n_st3) < v_cur3 - 1e-12) {
              children_list.push([n_st3, pr3]);
              sum_r += pr3 * v_rolls.get(n_st3);
              sum_m += pr3 * v_mods.get(n_st3);
              sum_k += pr3 * v_keys.get(n_st3);
            } else {
              p_stay3 += pr3;
            }
          }
          var denom3 = Math.max(1e-9, 1.0 - p_stay3);
          v_rolls.set(stK3, (1.0 + sum_r) / denom3);
          v_mods.set(stK3, (c_mod + sum_m) / denom3);
          v_keys.set(stK3, (c_key + sum_k) / denom3);
          dag_nodes.set(stK3, { c_mod_i: c_mod_i, p_stay: p_stay3, children_list: children_list });
        }
      }

      var all_unmet_init = slot_specs.every(function (sp) { return sp[0] < sp[1]; });
      var c_mod_0_i = REROLL_MODULE_COST[base_locks] || 1;
      var init_children = [];
      var init_state = null;
      var exp_r, exp_m, exp_extra_k;

      if (all_unmet_init) {
        init_state = slot_specs.map(function (sp) { return _tier_to_class(sp[0], sp[1]); }).join(',');
        exp_r = v_rolls.get(init_state);
        exp_m = v_mods.get(init_state);
        exp_extra_k = v_keys.get(init_state);
      } else {
        var outcomes_0 = [[termVec.slice(), 1.0]];
        for (var i0 = 0; i0 < n; i0++) {
          var t_list0 = _class_transition_probs(slot_specs[i0][0], slot_specs[i0][1]);
          var nxt_o = [];
          for (var oi0 = 0; oi0 < outcomes_0.length; oi0++) {
            var vec0 = outcomes_0[oi0][0];
            var pr0 = outcomes_0[oi0][1];
            for (var tli0 = 0; tli0 < t_list0.length; tli0++) {
              var nv0 = vec0.slice();
              nv0[i0] = t_list0[tli0][0];
              nxt_o.push([nv0, pr0 * t_list0[tli0][1]]);
            }
          }
          outcomes_0 = nxt_o;
        }
        exp_r = 1.0;
        exp_m = Number(c_mod_0_i);
        exp_extra_k = _extra_lock_key_cost(base_locks);
        for (var oc = 0; oc < outcomes_0.length; oc++) {
          var n_st0 = outcomes_0[oc][0].join(',');
          var pr_o = outcomes_0[oc][1];
          if (pr_o > 0.0) init_children.push([n_st0, pr_o]);
          if (n_st0 !== term_state) {
            exp_r += pr_o * v_rolls.get(n_st0);
            exp_m += pr_o * v_mods.get(n_st0);
            exp_extra_k += pr_o * v_keys.get(n_st0);
          }
        }
      }

      var smart_perm_fees = new Map();
      if (this.lock_mode === 'smart' && n >= 1) {
        var lambda_eff = compute_effective_exchange_rate(
          this.inventory_modules, this.inventory_keys, Math.max(1.0, exp_r)
        );
        var s2_smart_memo = new Map();
        var _solve_s2_smart_dag = function (stK, perm_cnt) {
          if (stK === term_state) return { m: 0.0, k: 0.0 };
          var sid = stK + '|' + perm_cnt;
          if (s2_smart_memo.has(sid)) return s2_smart_memo.get(sid);
          var nd = dag_nodes.get(stK);
          var denom_m = Math.max(1e-9, 1.0 - nd.p_stay);
          var parts = stK.split(',');
          var unmet_cnt = 0;
          for (var pi = 0; pi < parts.length; pi++) {
            if (Number(parts[pi]) < 3) unmet_cnt += 1;
          }
          var cur_locks_s = Math.min(2, base_locks + (n - unmet_cnt));
          var r_rem = v_rolls.get(stK);
          var add_perm = 0;
          var new_perm = perm_cnt;
          var k_roll = 0.0;
          for (var pos = perm_cnt + 1; pos <= cur_locks_s; pos++) {
            var k_rate = CUSTOM_LOCK_KEY_COST[pos];
            var f_mod = CUSTOM_MODULE_PERM_LOCK_COST[pos];
            if (r_rem * k_rate > f_mod * lambda_eff) {
              add_perm += f_mod;
              new_perm = pos;
            } else {
              k_roll += k_rate;
            }
          }
          smart_perm_fees.set(sid, { fee: add_perm, next_perm: new_perm });
          var sm = 0.0;
          var sk = 0.0;
          for (var ci = 0; ci < nd.children_list.length; ci++) {
            var ch = _solve_s2_smart_dag(nd.children_list[ci][0], new_perm);
            sm += nd.children_list[ci][1] * ch.m;
            sk += nd.children_list[ci][1] * ch.k;
          }
          var res_s = { m: add_perm + (nd.c_mod_i + sm) / denom_m, k: (k_roll + sk) / denom_m };
          s2_smart_memo.set(sid, res_s);
          return res_s;
        };

        if (init_state !== null) {
          var sRes = _solve_s2_smart_dag(init_state, base_locks);
          exp_m = sRes.m;
          exp_extra_k = sRes.k;
        } else {
          exp_m = Number(c_mod_0_i);
          exp_extra_k = _extra_lock_key_cost(base_locks);
          for (var ic = 0; ic < init_children.length; ic++) {
            if (init_children[ic][0] !== term_state) {
              var ch0 = _solve_s2_smart_dag(init_children[ic][0], base_locks);
              exp_m += init_children[ic][1] * ch0.m;
              exp_extra_k += init_children[ic][1] * ch0.k;
            }
          }
        }
      }

      var prod_miss_0 = 1.0;
      var prod_miss_r = 1.0;
      for (var si3 = 0; si3 < n; si3++) {
        var ct3 = slot_specs[si3][0];
        var rt3 = slot_specs[si3][1];
        var cp0 = get_conditional_tier_probs(ct3);
        var cpr = get_conditional_tier_probs(1);
        var s0 = 0.0, sr = 0.0;
        for (var t3 = rt3 - 1; t3 < 15; t3++) { s0 += cp0[t3]; sr += cpr[t3]; }
        prod_miss_0 *= (1.0 - Math.max(0.01, Math.min(1.0, s0)));
        prod_miss_r *= (1.0 - Math.max(0.01, Math.min(1.0, sr)));
      }
      var p0_any = Math.max(1e-6, Math.min(1.0, 1.0 - prod_miss_0));
      var pr_any = Math.max(1e-6, Math.min(1.0, 1.0 - prod_miss_r));
      var next_hit_rolls = 1.0 + (1.0 - p0_any) / pr_any;
      var next_hit_mods = next_hit_rolls * c_mod_0_i;
      var next_hit_p50_mods = geometric_quantile_rolls(p0_any, pr_any, 0.50) * c_mod_0_i;
      var next_hit_p90_mods = geometric_quantile_rolls(p0_any, pr_any, 0.90) * c_mod_0_i;
      var next_hit_p95_mods = geometric_quantile_rolls(p0_any, pr_any, 0.95) * c_mod_0_i;

      var plan = {
        is_mdp_dag: true,
        n_unmet: n,
        c_mod_0: c_mod_0_i,
        base_locks: base_locks,
        smart_perm_fees: smart_perm_fees,
        dag_nodes: dag_nodes,
        init_state: init_state,
        term_state: term_state,
        init_children: init_children
      };
      var s2_pmf = [];
      if (compute_pmf) {
        var cap_min = PMF_CAP.min || 240;
        var cap_max = PMF_CAP.max || 3000;
        var cap_mult = PMF_CAP.mult || 3.6;
        var cap_pad = PMF_CAP.pad || 80;
        var cap = (max_cost !== null && max_cost !== undefined)
          ? parseInt(max_cost, 10)
          : Math.min(cap_max, Math.max(cap_min, Math.ceil(cap_mult * exp_m + cap_pad)));
        s2_pmf = _solve_stage2_plan_pmf(plan, cap).pmf;
      }

      return {
        n_unmet: n,
        expected_rolls: exp_r,
        expected_modules_rolls: exp_m,
        extra_keys_rolls: exp_extra_k,
        next_hit_rolls: next_hit_rolls,
        next_hit_modules: next_hit_mods,
        next_hit_p50_modules: next_hit_p50_mods,
        next_hit_p90_modules: next_hit_p90_mods,
        next_hit_p95_modules: next_hit_p95_mods,
        pmf: s2_pmf
      };
    },

    _compute_stage2_markov: function (gear, fixed_locks, compute_pmf, max_cost) {
      if (compute_pmf === undefined) compute_pmf = true;
      if (max_cost === undefined) max_cost = null;

      var self = this;
      var fixedSet = fixed_locks instanceof Set ? fixed_locks : new Set(fixed_locks || []);
      var slot_specs = [];

      gear.lines.forEach(function (line, idx) {
        if (fixedSet.has(idx)) return;
        var attr = line.attribute;
        if (!attr) return;
        var min_t, eff_req_t;
        if (attr in self.target_attrs) {
          min_t = self.target_attrs[attr];
          eff_req_t = Math.max(min_t, (self.floor_required_tiers && self.floor_required_tiers[attr]) || 1);
        } else if (self.secondary_needed > 0 && self.secondary_pool.includes(attr)) {
          min_t = self.secondary_min_tier;
          eff_req_t = min_t;
        } else {
          return;
        }

        if (line.tier < min_t || eff_req_t >= 2) {
          var req_t = line.tier < min_t ? min_t : eff_req_t;
          slot_specs.push([line.tier, req_t]);
        }
      });

      var base_locks = Math.min(2, fixedSet.size);
      return this._solve_stage2_tier_mdp(slot_specs, base_locks, compute_pmf, max_cost);
    },

    _prepare_stage2_mixture: function (gear, lock_indices) {
      var lockSet = lock_indices instanceof Set ? lock_indices : new Set(lock_indices || []);
      var locked_attrs = new Set();
      lockSet.forEach(function (i) {
        if (gear.lines[i] && gear.lines[i].attribute) locked_attrs.add(gear.lines[i].attribute);
      });
      var needed_primary = this.target_keys.filter(function (k) { return !locked_attrs.has(k); });

      var fixed_met_locks = 0;
      var fixed_perm_met = 0;
      var locked_sec_count = 0;
      var certain_unmet_specs = [];
      var uncertain_items = [];

      var self = this;
      lockSet.forEach(function (i) {
        var line = gear.lines[i];
        var attr = line ? line.attribute : null;
        if (!attr) return;
        var is_perm = line.lock_type === 'module';
        if (attr in self.target_attrs) {
          var min_t = self.target_attrs[attr];
          var needs_lk = is_perm || !self.floor_safe_attrs.has(attr) || line.tier >= 12;
          if (line.tier >= min_t) {
            if (needs_lk) {
              fixed_met_locks += 1;
              if (is_perm) fixed_perm_met += 1;
            }
          } else {
            var cond_init = get_conditional_tier_probs(line.tier);
            var sumC = 0.0;
            for (var cj = min_t - 1; cj < cond_init.length; cj++) sumC += cond_init[cj];
            var p_init = Math.max(0.01, Math.min(1.0, sumC));
            certain_unmet_specs.push([p_init, self._average_retry_prob_for_tier(min_t)]);
          }
        } else if (self.secondary_needed > 0 && self.secondary_pool.includes(attr)) {
          locked_sec_count += 1;
          var sec_t = self.secondary_min_tier;
          var needs_lk_s = is_perm || sec_t > 1 || line.tier >= 12;
          if (line.tier >= sec_t) {
            if (needs_lk_s) {
              fixed_met_locks += 1;
              if (is_perm) fixed_perm_met += 1;
            }
          } else {
            var cond_init_s = get_conditional_tier_probs(line.tier);
            var sumS = 0.0;
            for (var sj = sec_t - 1; sj < cond_init_s.length; sj++) sumS += cond_init_s[sj];
            var p_init_s = Math.max(0.01, Math.min(1.0, sumS));
            certain_unmet_specs.push([p_init_s, self._average_retry_prob_for_tier(sec_t)]);
          }
        }
      });

      for (var pi = 0; pi < needed_primary.length; pi++) {
        var attrP = needed_primary[pi];
        var min_t_p = this.target_attrs[attrP];
        var needs_lk_p = !this.floor_safe_attrs.has(attrP) || min_t_p >= 12;
        if (min_t_p <= 1) {
          if (needs_lk_p) fixed_met_locks += 1;
        } else {
          var surv = min_t_p <= 15 ? _TIER_SURVIVAL_PROB[min_t_p] : 0.0;
          var fail_prob = Math.max(0.0, Math.min(1.0, 1.0 - surv));
          var p_retry_p = this._average_retry_prob_for_tier(min_t_p);
          uncertain_items.push([fail_prob, p_retry_p, p_retry_p, needs_lk_p]);
        }
      }

      var rem_sec = Math.max(0, this.secondary_needed - locked_sec_count);
      for (var s = 0; s < rem_sec; s++) {
        var sec_t_u = this.secondary_min_tier;
        if (sec_t_u > 1) {
          var surv_s = sec_t_u <= 15 ? _TIER_SURVIVAL_PROB[sec_t_u] : 0.0;
          var fail_prob_s = Math.max(0.0, Math.min(1.0, 1.0 - surv_s));
          var p_retry_u = this._average_retry_prob_for_tier(sec_t_u);
          uncertain_items.push([fail_prob_s, p_retry_u, p_retry_u, true]);
        }
      }

      if (uncertain_items.length > 3) uncertain_items = uncertain_items.slice(0, 3);
      var n_unc = uncertain_items.length;
      var grouped = new Map();

      for (var u_mask = 0; u_mask < (1 << n_unc); u_mask++) {
        var prob_u = 1.0;
        var unmet_specs_u = certain_unmet_specs.slice();
        var met_locks_u = fixed_met_locks;
        for (var bi = 0; bi < n_unc; bi++) {
          var item = uncertain_items[bi];
          var fp = item[0], p_i = item[1], p_r = item[2], needs_lk_u = item[3];
          if (u_mask & (1 << bi)) {
            prob_u *= fp;
            unmet_specs_u.push([p_i, p_r]);
          } else {
            prob_u *= (1.0 - fp);
            if (needs_lk_u) met_locks_u += 1;
          }
        }
        if (prob_u <= 1e-12) continue;

        var base_locks_u = Math.min(2, met_locks_u);
        var sorted_specs = unmet_specs_u.slice().sort(function (a, b) {
          return (a[0] - b[0]) || (a[1] - b[1]);
        });
        var gkey = base_locks_u + '|' + sorted_specs.map(function (sp) { return sp[0] + ',' + sp[1]; }).join(';');
        var prev = grouped.get(gkey);
        if (prev) prev.prob += prob_u;
        else grouped.set(gkey, { base_locks: base_locks_u, specs: sorted_specs, prob: prob_u });
      }

      var exp_s2_rolls = 0.0;
      var exp_s2_mods = 0.0;
      var exp_s2_keys = 0.0;
      var plan_weights = [];

      grouped.forEach(function (grp) {
        var res_u = self._solve_stage2_from_unmet_specs(grp.specs, grp.base_locks, false, null, true);
        var prob_g = grp.prob;
        exp_s2_rolls += prob_g * res_u.expected_rolls;
        exp_s2_mods += prob_g * res_u.expected_modules_rolls;

        var keys_u = 0.0;
        if (self.lock_mode !== 'module' && res_u.expected_rolls > 0.0) {
          var base_k_cost = 0.0;
          for (var pos = fixed_perm_met + 1; pos <= grp.base_locks; pos++) {
            base_k_cost += CUSTOM_LOCK_KEY_COST[pos] || 0;
          }
          if (self.lock_mode === 'key' || res_u.expected_rolls <= 3.0) {
            keys_u = base_k_cost * res_u.expected_rolls + res_u.extra_keys_rolls;
          } else {
            keys_u = res_u.extra_keys_rolls;
          }
        }
        exp_s2_keys += prob_g * keys_u;
        plan_weights.push({ prob: prob_g, plan: res_u._pmf_plan });
      });

      return {
        expected_rolls: exp_s2_rolls,
        expected_modules: exp_s2_mods,
        expected_keys: exp_s2_keys,
        plan_weights: plan_weights
      };
    },

    _eval_stage2_mixture_pmf: function (s2_meta, max_cost) {
      var cap = Math.max(0, parseInt(max_cost || 0, 10) || 0);
      var mix_pmf = new Float64Array(cap + 1);
      var pws = s2_meta.plan_weights;
      for (var i = 0; i < pws.length; i++) {
        var prob_g = pws[i].prob;
        var out_g = _solve_stage2_plan_pmf(pws[i].plan, cap);
        if (out_g.hi < 0) continue;
        var end_m = out_g.hi > cap ? cap : out_g.hi;
        var pmf_g = out_g.pmf;
        for (var m = 0; m <= end_m; m++) {
          var v = pmf_g[m];
          if (v > 0.0) mix_pmf[m] += prob_g * v;
        }
      }
      return mix_pmf;
    },

    _compute_post_stage1_stage2_mixture: function (gear, lock_indices, compute_pmf, max_cost) {
      if (compute_pmf === undefined) compute_pmf = false;
      if (max_cost === undefined) max_cost = null;

      var meta = this._prepare_stage2_mixture(gear, lock_indices);
      var mix_pmf = [];
      if (compute_pmf) {
        var cap = (max_cost !== null && max_cost !== undefined) ? parseInt(max_cost, 10) : 0;
        mix_pmf = this._eval_stage2_mixture_pmf(meta, cap);
      }

      return {
        expected_rolls: meta.expected_rolls,
        expected_modules: meta.expected_modules,
        expected_keys: meta.expected_keys,
        pmf: mix_pmf
      };
    }
  };

  if (ns.ev_locks && ns.ev_locks.SingleGearDPSolver) {
    Object.assign(ns.ev_locks.SingleGearDPSolver.prototype, stage2Methods);
  }

  var stage2Markov = { methods: stage2Methods };
  ns.stage2_markov = stage2Markov;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = stage2Markov;
  }
})(typeof window !== 'undefined' ? window : globalThis);;

// === Module: shared/core/s2_policy.js ===
/**
 * Stage-2 (Reset Attributes) Keep-Old vs Apply-New policy model for UI guidance (v2.1).
 * 1:1 mirror of core/s2_policy.py.
 */
(function (global) {
  'use strict';

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  var C = ns.constants || (typeof require === 'function' ? require('./constants.js') : {});
  var Mech = ns.mechanics || (typeof require === 'function' ? require('./mechanics.js') : {});

  var REROLL_MODULE_COST = C.REROLL_MODULE_COST;
  var ATTRIBUTE_SHORT_CN = C.ATTRIBUTE_SHORT_CN || {};
  var get_conditional_tier_probs = Mech.get_conditional_tier_probs;

  var REP_TIER = [1, 6, 11];
  var EPS = 1e-9;
  var HIGH_REQ_TIER = 11;
  var CLASS_NAMES = ['L', 'M', 'H', 'S'];

  function tier_class(tier, req_t) {
    if (tier >= req_t) return 3;
    if (tier <= 5) return 0;
    if (tier <= 10) return 1;
    return 2;
  }

  function _class_probs(cur_tier, req_t) {
    var cp = get_conditional_tier_probs(cur_tier);
    var acc = [0.0, 0.0, 0.0, 0.0];
    for (var t = 1; t <= 15; t++) {
      var p = cp[t - 1];
      if (p > 0.0) acc[tier_class(t, req_t)] += p;
    }
    return acc;
  }

  function _roll_cost(num_locks) {
    var k = Math.min(2, Math.max(0, parseInt(num_locks, 10) || 0));
    return Number(REROLL_MODULE_COST[k] || 1);
  }

  function _key(st) { return st.join(','); }
  function _countMet(st) { var c = 0; for (var i = 0; i < st.length; i++) if (st[i] === 3) c++; return c; }

  function S2PolicyModel(req_tiers, base_locks) {
    this.req = req_tiers.map(function (r) { return Math.max(1, Math.min(15, parseInt(r, 10) || 11)); });
    this.n = this.req.length;
    this.base = Math.min(2, Math.max(0, parseInt(base_locks, 10) || 0));
    this.valid = [];
    this.rep_probs = [];
    for (var i = 0; i < this.n; i++) {
      var rt = this.req[i];
      var vc = [];
      var pm = {};
      var los = [1, 6, 11];
      for (var c = 0; c < 3; c++) {
        if (rt > los[c]) {
          vc.push(c);
          pm[c] = _class_probs(REP_TIER[c], rt);
        }
      }
      vc.push(3);
      this.valid.push(vc);
      this.rep_probs.push(pm);
    }
    this.v_opt = {};
    this.v_greedy = {};
    this._solve();
  }

  S2PolicyModel.prototype._states = function () {
    var out = [[]];
    for (var i = 0; i < this.n; i++) {
      var nxt = [];
      for (var s = 0; s < out.length; s++) {
        for (var v = 0; v < this.valid[i].length; v++) nxt.push(out[s].concat([this.valid[i][v]]));
      }
      out = nxt;
    }
    return out;
  };

  S2PolicyModel.prototype.state_cost = function (st) {
    return _roll_cost(this.base + _countMet(st));
  };

  S2PolicyModel.prototype._outcomes = function (st) {
    var res = [{ v: [], p: 1.0 }];
    for (var i = 0; i < st.length; i++) {
      var c = st[i];
      if (c === 3) {
        res = res.map(function (o) { return { v: o.v.concat([3]), p: o.p }; });
        continue;
      }
      var probs = this.rep_probs[i][c];
      var nxt = [];
      for (var r = 0; r < res.length; r++) {
        for (var c2 = 0; c2 < 4; c2++) {
          var q = probs[c2];
          if (q > 1e-12) nxt.push({ v: res[r].v.concat([c2]), p: res[r].p * q });
        }
      }
      res = nxt;
    }
    return res;
  };

  S2PolicyModel.prototype._solve = function () {
    var self = this;
    var states = this._states();
    var byUnmet = {};
    var outs = {};
    states.forEach(function (st) {
      var k = st.length - _countMet(st);
      (byUnmet[k] = byUnmet[k] || []).push(st);
      outs[_key(st)] = self._outcomes(st);
    });
    var ks = Object.keys(byUnmet).map(Number).sort(function (a, b) { return a - b; });
    [[this.v_opt, false], [this.v_greedy, true]].forEach(function (pair) {
      var table = pair[0];
      var greedy = pair[1];
      ks.forEach(function (k) {
        var group = byUnmet[k];
        group.forEach(function (st) { table[_key(st)] = k === 0 ? 0.0 : 1e6; });
        if (k === 0) return;
        for (var it = 0; it < 80; it++) {
          var diff = 0.0;
          for (var g = 0; g < group.length; g++) {
            var st = group[g];
            var sk = _key(st);
            var v_cur = table[sk];
            var met_cur = _countMet(st);
            var p_keep = 0.0;
            var acc = 0.0;
            var os = outs[sk];
            for (var oi = 0; oi < os.length; oi++) {
              var nk = _key(os[oi].v);
              var pr = os[oi].p;
              if (nk === sk) { p_keep += pr; continue; }
              var vn = table[nk];
              var take = greedy ? (_countMet(os[oi].v) > met_cur) : (vn < v_cur - 1e-12);
              if (take) acc += pr * vn;
              else p_keep += pr;
            }
            var v_new = (self.state_cost(st) + acc) / Math.max(1e-9, 1.0 - p_keep);
            diff = Math.max(diff, Math.abs(v_new - v_cur));
            table[sk] = v_new;
          }
          if (diff < 1e-10) break;
        }
      });
    });
  };

  S2PolicyModel.prototype.lock_form = function (tiers) {
    var self = this;
    return tiers.map(function (t, i) { return tier_class(parseInt(t, 10), self.req[i]); });
  };

  S2PolicyModel.prototype.evaluate = function (tiers) {
    var st = this.lock_form(tiers);
    var v_lock = this.v_opt[_key(st)] || 0.0;
    var nMet = _countMet(st);
    if (nMet === 0 || nMet === this.n) {
      return { value: v_lock, lock_now: true, v_lock: v_lock, v_roll: v_lock };
    }
    var outs = [{ v: [], p: 1.0 }];
    for (var i = 0; i < tiers.length; i++) {
      var probs = _class_probs(parseInt(tiers[i], 10), this.req[i]);
      var nxt = [];
      for (var r = 0; r < outs.length; r++) {
        for (var c2 = 0; c2 < 4; c2++) {
          var q = probs[c2];
          if (q > 1e-12) nxt.push({ v: outs[r].v.concat([c2]), p: outs[r].p * q });
        }
      }
      outs = nxt;
    }
    var c0 = _roll_cost(this.base);
    var r_val = v_lock;
    for (var it = 0; it < 80; it++) {
      var acc = 0.0;
      var p_keep = 0.0;
      for (var oi = 0; oi < outs.length; oi++) {
        var vn = this.v_opt[_key(outs[oi].v)] || 0.0;
        if (vn < r_val - 1e-12) acc += outs[oi].p * vn;
        else p_keep += outs[oi].p;
      }
      var r_new = (c0 + acc) / Math.max(1e-9, 1.0 - p_keep);
      if (Math.abs(r_new - r_val) < 1e-10) { r_val = r_new; break; }
      r_val = r_new;
    }
    var lock_now = v_lock <= r_val + EPS;
    return { value: Math.min(v_lock, r_val), lock_now: lock_now, v_lock: v_lock, v_roll: r_val };
  };

  S2PolicyModel.prototype.greedy_value = function (tiers) {
    return this.v_greedy[_key(this.lock_form(tiers))] || 0.0;
  };

  var _MODEL_CACHE = new Map();

  function get_model(req_tiers, base_locks) {
    var req = req_tiers.map(function (r) { return parseInt(r, 10); });
    var base = Math.min(2, Math.max(0, parseInt(base_locks, 10) || 0));
    var key = req.join(',') + '|' + base;
    var m = _MODEL_CACHE.get(key);
    if (!m) {
      m = new S2PolicyModel(req, base);
      if (_MODEL_CACHE.size > 256) _MODEL_CACHE.clear();
      _MODEL_CACHE.set(key, m);
    }
    return m;
  }

  function _r2(x) { return Math.round(x * 100) / 100; }
  function _r1(x) { return Math.round(x * 10) / 10; }

  function decide_keep_or_apply(req_tiers, base_locks, old_tiers, new_tiers) {
    var model = get_model(req_tiers, base_locks);
    var ev_old = model.evaluate(old_tiers);
    var ev_new = model.evaluate(new_tiers);
    var apply_new = ev_new.value < ev_old.value - 1e-6;
    var new_cls = model.lock_form(new_tiers);
    var old_cls = model.lock_form(old_tiers);
    var lock_slots = [];
    var hold_unlocked = [];
    if (apply_new) {
      var met_new = [];
      new_cls.forEach(function (c, i) { if (c === 3) met_new.push(i); });
      if (ev_new.lock_now) lock_slots = met_new;
      else hold_unlocked = met_new;
    }
    var n_met_new = _countMet(new_cls);
    var reason;
    var i;
    var anyHit = false;
    var anyDown = false;
    for (i = 0; i < model.n; i++) {
      if (new_cls[i] === 3 && old_cls[i] < 3) anyHit = true;
      if (new_cls[i] === 0 && (old_cls[i] === 1 || old_cls[i] === 2)) anyDown = true;
    }
    if (!apply_new) reason = 'keep';
    else if (n_met_new === model.n) reason = 'done';
    else if (anyHit) reason = 'hit';
    else if (anyDown) reason = 'downgrade';
    else reason = 'improve';
    return {
      apply: Boolean(apply_new),
      reason: reason,
      lock_slots: lock_slots,
      hold_unlocked: hold_unlocked,
      value_old: _r2(ev_old.value),
      value_new: _r2(ev_new.value),
      saving: _r2(Math.max(0.0, ev_old.value - ev_new.value))
    };
  }

  function build_s2_policy_hints(slots, base_locks) {
    var baseInt = parseInt(base_locks, 10) || 0;
    if (!slots || slots.length === 0) {
      return {
        active: false, downgrade_active: false, delayed_lock_active: false,
        estimated_saving_modules: 0.0, slots: [], banner_text: '',
        model: { req_tiers: [], base_locks: baseInt, cur_tiers: [], slot_indices: [] }
      };
    }
    var req = slots.map(function (s) { return parseInt(s.req_tier, 10); });
    var cur = slots.map(function (s) { return parseInt(s.cur_tier, 10); });
    var model = get_model(req, base_locks);
    var ev = model.evaluate(cur);
    var greedy = model.greedy_value(cur);
    var saving = _r1(Math.max(0.0, greedy - ev.value));
    var st = model.lock_form(cur);
    var any_unmet = st.some(function (c) { return c < 3; });
    var out_slots = slots.map(function (s, i) {
      var c = st[i];
      var status = 'normal';
      var tip = '';
      if (c === 3) {
        if (any_unmet && !ev.lock_now) {
          status = 'delayed_unlock';
          tip = '暂不锁：维持低单抽成本，等同件难槽达标后再补洗';
        }
      } else if (req[i] >= HIGH_REQ_TIER) {
        if (c === 0) {
          status = 'hold_low';
          tip = '已在 T1~T5 低档：没洗到目标时点【保留】，别升到中高档';
        } else {
          status = 'seek_downgrade';
          tip = '洗出 T1~T5 时点【应用】降到低档，下一抽命中率更高';
        }
      }
      return {
        slot: parseInt(s.slot, 10), attr: s.attr, attr_short: s.attr_short || '',
        current_tier: cur[i], req_tier: req[i], tier_class: CLASS_NAMES[c],
        status: status, tip: tip
      };
    });
    var downgrade_active = out_slots.some(function (o) { return o.status === 'hold_low' || o.status === 'seek_downgrade'; });
    var delayed_active = out_slots.some(function (o) { return o.status === 'delayed_unlock'; });
    var active = (downgrade_active && saving >= 1.0) || delayed_active;
    var banner = '';
    if (active) {
      var parts = [];
      var nm = function (arr) { return arr.map(function (o) { return '#' + (o.slot + 1); }).join('、'); };
      if (delayed_active) {
        parts.push('暂不锁 ' + nm(out_slots.filter(function (o) { return o.status === 'delayed_unlock'; })) + '，先一起洗难槽');
      }
      var seek = out_slots.filter(function (o) { return o.status === 'seek_downgrade'; });
      var hold = out_slots.filter(function (o) { return o.status === 'hold_low'; });
      if (seek.length) parts.push(nm(seek) + ' 洗出 T1~T5 点【应用】');
      if (hold.length) parts.push(nm(hold) + ' 没中就点【保留】守住低档');
      banner = '卡低档提率：' + parts.join('；');
      if (saving >= 1.0) banner += '，预计省 ~' + saving.toFixed(1) + ' 石';
    }
    return {
      active: Boolean(active),
      downgrade_active: Boolean(downgrade_active),
      delayed_lock_active: Boolean(delayed_active),
      estimated_saving_modules: saving,
      slots: out_slots,
      banner_text: banner,
      model: {
        req_tiers: req, base_locks: model.base, cur_tiers: cur,
        slot_indices: slots.map(function (s) { return parseInt(s.slot, 10); })
      }
    };
  }

  /** Mixin for SingleGearDPSolver (mirror of Stage2MarkovMixin.build_s2_policy_hints). */
  function build_s2_policy_hints_for_gear(gear, fixed_locks) {
    var slots = [];
    for (var idx = 0; idx < gear.lines.length; idx++) {
      var line = gear.lines[idx];
      if (fixed_locks.has(idx) || !line || !line.attribute) continue;
      var attr = line.attribute;
      var min_t;
      var eff_req_t;
      if (attr in this.target_attrs) {
        min_t = this.target_attrs[attr];
        eff_req_t = Math.max(min_t, this.floor_required_tiers[attr] || 1);
      } else if (this.secondary_needed > 0 && this.secondary_pool.includes(attr)) {
        min_t = eff_req_t = this.secondary_min_tier;
      } else {
        continue;
      }
      var req_t = line.tier < min_t ? min_t : eff_req_t;
      slots.push({
        slot: idx, attr: attr, attr_short: ATTRIBUTE_SHORT_CN[attr] || attr,
        cur_tier: parseInt(line.tier, 10), req_tier: parseInt(req_t, 10)
      });
    }
    return build_s2_policy_hints(slots, Math.min(2, fixed_locks.size));
  }

  var s2Policy = {
    tier_class: tier_class,
    S2PolicyModel: S2PolicyModel,
    get_model: get_model,
    decide_keep_or_apply: decide_keep_or_apply,
    build_s2_policy_hints: build_s2_policy_hints,
    methods: { build_s2_policy_hints: build_s2_policy_hints_for_gear }
  };
  ns.s2_policy = s2Policy;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = s2Policy;
  }
})(typeof window !== 'undefined' ? window : globalThis);;

// === Module: shared/core/ev_locks.js ===
/**
 * SingleGearDPSolver & EV-Based Smart Hybrid Lock Evaluation.
 * Merges Stage-1 DP/DAG and Stage-2 Markov prototype methods onto SingleGearDPSolver.prototype.
 */
(function (global) {
  'use strict';

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  var C = ns.constants || (typeof require === 'function' ? require('./constants.js') : {});
  var PMF = ns.pmf_math || (typeof require === 'function' ? require('./pmf_math.js') : {});
  var S1 = ns.stage1_dag || (typeof require === 'function' ? require('./stage1_dag.js') : {});
  var S2 = ns.stage2_markov || (typeof require === 'function' ? require('./stage2_markov.js') : {});
  var S2P = ns.s2_policy || (typeof require === 'function' ? require('./s2_policy.js') : {});

  var REROLL_MODULE_COST = C.REROLL_MODULE_COST;
  var CUSTOM_LOCK_KEY_COST = C.CUSTOM_LOCK_KEY_COST;
  var CUSTOM_MODULE_PERM_LOCK_COST = C.CUSTOM_MODULE_PERM_LOCK_COST;
  var TIER_WEIGHTS = C.TIER_WEIGHTS;
  var compute_effective_exchange_rate = PMF.compute_effective_exchange_rate;
  var pmf_quantile = PMF.pmf_quantile;
  var pmf_cdf_at = PMF.pmf_cdf_at;
  var summarize_pmf_distribution = PMF.summarize_pmf_distribution;
  var geometric_quantile_rolls = PMF.geometric_quantile_rolls;
  var convolve_sparse_pmfs = PMF.convolve_sparse_pmfs;
  var compute_prob_hitting_any_target = S1.compute_prob_hitting_any_target;

  var _GEAR_ACTION_LRU = new Map();
  var _GEAR_ACTION_LRU_MAX = 128;
  // Target lines at/above this tier trigger the "high-tier discard" notice (and optional protection)
  var HIGH_TIER_PROTECT = 13;
  var ATTRIBUTE_SHORT_CN = C.ATTRIBUTE_SHORT_CN || {};

  /** Evaluates optimal reroll actions, EV lock types, and exact PMF cost budgets for one gear piece. */
  class SingleGearDPSolver {
    constructor(
      target_attrs,
      lock_mode = 'smart',
      strategy_mode = 'speed',
      secondary_pool = null,
      secondary_needed = 0,
      secondary_min_tier = 11,
      inventory_modules = null,
      inventory_keys = null,
      attr_urgencies = null,
      floor_safe_attrs = null,
      floor_required_tiers = null,
      protect_high_tier = false
    ) {
      this.target_attrs = Object.assign({}, target_attrs || {});
      this.target_keys = Object.keys(this.target_attrs);
      this.lock_mode = lock_mode || 'smart';
      this.strategy_mode = strategy_mode || 'speed';
      var self = this;
      this.secondary_pool = (secondary_pool || []).filter(function (a) { return !(a in self.target_attrs); });
      this.secondary_needed = Math.max(0, parseInt(secondary_needed, 10) || 0);
      this.secondary_min_tier = Math.max(1, Math.min(15, parseInt(secondary_min_tier, 10) || 11));
      this.inventory_modules = inventory_modules;
      this.inventory_keys = inventory_keys;
      this.attr_urgencies = Object.assign({}, attr_urgencies || {});
      this.floor_safe_attrs = new Set(floor_safe_attrs || []);
      this.floor_required_tiers = Object.assign({}, floor_required_tiers || {});
      this.protect_high_tier = Boolean(protect_high_tier);
    }

    /** Determine lock_type ('key' vs 'module') per selected slot via EV break-even analysis. */
    resolve_slot_lock_types(gear, ordered_lock_indices, action_type, stage1_rolls, stage2_rolls) {
      if (stage1_rolls === undefined) stage1_rolls = 0.0;
      if (stage2_rolls === undefined) stage2_rolls = 0.0;

      var self = this;
      var lambda_eff = compute_effective_exchange_rate(
        this.inventory_modules,
        this.inventory_keys,
        stage1_rolls + stage2_rolls
      );

      var sorted_slots = ordered_lock_indices.slice(0, 2).sort(function (a, b) {
        var permA = gear.lines[a].lock_type === 'module' ? 1 : 0;
        var permB = gear.lines[b].lock_type === 'module' ? 1 : 0;
        if (permB !== permA) return permB - permA;
        var priA = (gear.lines[a].attribute && gear.lines[a].attribute in self.target_attrs) ? 1 : 0;
        var priB = (gear.lines[b].attribute && gear.lines[b].attribute in self.target_attrs) ? 1 : 0;
        if (priB !== priA) return priB - priA;
        return self._slot_potential(b, gear.lines[b]).score - self._slot_potential(a, gear.lines[a]).score;
      });

      var resolved = {};
      sorted_slots.forEach(function (slot_idx, posIdx) {
        var pos = posIdx + 1;
        var line = gear.lines[slot_idx];
        var attr = line.attribute;
        var k_per_roll = CUSTOM_LOCK_KEY_COST[pos];
        var f_mod = CUSTOM_MODULE_PERM_LOCK_COST[pos];
        var is_pri = Boolean(attr && attr in self.target_attrs);
        var min_t = is_pri
          ? self.target_attrs[attr]
          : (self.secondary_pool.includes(attr) ? self.secondary_min_tier : 11);
        var slot_met = Boolean(attr && (is_pri || self.secondary_pool.includes(attr)) && line.tier >= min_t);
        var is_blue_black = line.tier >= 12;

        if (line.lock_type === 'module') {
          resolved[slot_idx] = {
            lock_type: 'module',
            existing_perm: true,
            lock_pos: pos,
            perm_module_fee: 0,
            key_per_roll: 0,
            n_hold: 0.0,
            lambda_eff: lambda_eff,
            gamma_flex: 1.0,
            reason: '已有永久锁 (0新增成本)'
          };
          return;
        }

        if (self.lock_mode === 'key') {
          resolved[slot_idx] = {
            lock_type: 'key',
            existing_perm: false,
            lock_pos: pos,
            perm_module_fee: 0,
            key_per_roll: k_per_roll,
            n_hold: Number((stage1_rolls + stage2_rolls).toFixed(2)),
            lambda_eff: lambda_eff,
            gamma_flex: 1.0,
            reason: '纯钥匙模式: ' + k_per_roll + ' 钥匙/抽'
          };
          return;
        }

        if (self.lock_mode === 'module') {
          if (action_type === 'reset_attributes' && !slot_met) {
            resolved[slot_idx] = {
              lock_type: 'key',
              existing_perm: false,
              lock_pos: pos,
              perm_module_fee: 0,
              key_per_roll: k_per_roll,
              n_hold: Number(stage2_rolls.toFixed(2)),
              lambda_eff: lambda_eff,
              gamma_flex: 99.0,
              reason: '未达标数值禁永锁 ➔ 钥匙暂保'
            };
          } else {
            resolved[slot_idx] = {
              lock_type: 'module',
              existing_perm: false,
              lock_pos: pos,
              perm_module_fee: f_mod,
              key_per_roll: 0,
              n_hold: Number((stage1_rolls + stage2_rolls).toFixed(2)),
              lambda_eff: lambda_eff,
              gamma_flex: 1.0,
              reason: '纯模块模式: 首付 ' + f_mod + ' 石'
            };
          }
          return;
        }

        if (action_type === 'reset_attributes' && !slot_met) {
          resolved[slot_idx] = {
            lock_type: 'key',
            existing_perm: false,
            lock_pos: pos,
            perm_module_fee: 0,
            key_per_roll: k_per_roll,
            n_hold: Number(stage2_rolls.toFixed(2)),
            lambda_eff: lambda_eff,
            gamma_flex: 99.0,
            reason: '洗数值未达T' + min_t + '护栏 ➔ 钥匙暂保'
          };
          return;
        }

        var n_hold;
        if (action_type === 'reset_attributes') {
          n_hold = stage2_rolls;
        } else {
          n_hold = (slot_met || is_blue_black) ? (stage1_rolls + stage2_rolls) : stage1_rolls;
        }

        var gamma_flex;
        if (!is_pri) gamma_flex = 2.00;
        else if (slot_idx === 2 || is_blue_black) gamma_flex = 1.00;
        else if (slot_idx === 1) gamma_flex = 1.35;
        else gamma_flex = self.strategy_mode === 'ceiling' ? Infinity : 1.60;

        var key_total_ev = n_hold * k_per_roll;
        var mod_equiv_thresh = f_mod * lambda_eff * gamma_flex;

        if (key_total_ev > mod_equiv_thresh) {
          resolved[slot_idx] = {
            lock_type: 'module',
            existing_perm: false,
            lock_pos: pos,
            perm_module_fee: f_mod,
            key_per_roll: 0,
            n_hold: Number(n_hold.toFixed(2)),
            lambda_eff: lambda_eff,
            gamma_flex: gamma_flex === Infinity ? 999.0 : gamma_flex,
            reason: '预期锁持' + n_hold.toFixed(1) + '抽, 钥匙EV≈' + key_total_ev.toFixed(0) + ' > ' + mod_equiv_thresh.toFixed(0) + '门槛 ➔ 省钥匙'
          };
        } else {
          resolved[slot_idx] = {
            lock_type: 'key',
            existing_perm: false,
            lock_pos: pos,
            perm_module_fee: 0,
            key_per_roll: k_per_roll,
            n_hold: Number(n_hold.toFixed(2)),
            lambda_eff: lambda_eff,
            gamma_flex: gamma_flex === Infinity ? 999.0 : gamma_flex,
            reason: '预期锁持' + n_hold.toFixed(1) + '抽 (≤盈亏线), 仅' + k_per_roll + '钥/抽免首付' + f_mod + '石'
          };
        }
      });

      return resolved;
    }

    _empty_cost_budget(status = 'satisfied') {
      return {
        status: status,
        short_term: {
          kind: 'satisfied',
          label: '已达标',
          expected_modules: 0.0,
          p50_modules: 0,
          p90_modules: 0,
          p95_modules: 0,
          expected_keys: 0,
          distribution: null
        },
        graduation: {
          label: '已毕业',
          expected_modules: 0.0,
          p50_modules: 0,
          p90_modules: 0,
          p95_modules: 0,
          expected_keys: 0,
          same_as_short_term: true,
          distribution: null
        },
        next_step: {
          expected_modules: 0.0,
          p90_modules: 0
        },
        meta: {
          stage1_modules: 0.0,
          stage2_modules: 0.0,
          cost_per_roll: 1,
          key_cost_per_roll: 0,
          perm_fee: 0
        }
      };
    }

    _satisfied_cost_result() {
      return {
        stage1_modules: 0.0, stage1_keys: 0,
        stage2_modules: 0.0, stage2_keys: 0,
        expected_modules: 0.0, expected_keys: 0,
        formula_modules: '0.0 + 0.0 = 0.0',
        formula_keys: '0 + 0 = 0',
        next_milestone_modules: 0.0,
        key_cost_per_roll: 0,
        perm_module_lock_cost: 0,
        lock_details: {},
        cost_budget: this._empty_cost_budget('satisfied'),
        exact_cdf_prob: 1.0,
        _grad_pmf: [1.0],
        _grad_shift: 0
      };
    }

    evaluate_lock_candidate_cost(gear, lock_indices, action_type, resolved_locks, skip_pmf) {
      if (resolved_locks === undefined) resolved_locks = null;

      var self = this;
      var lockSet = lock_indices instanceof Set ? lock_indices : new Set(lock_indices || []);
      var num_locks = lockSet.size;
      var module_cost_per_roll = REROLL_MODULE_COST[Math.min(num_locks, 2)] || 1;
      var ordered_locks = Array.from(lockSet).sort(function (a, b) {
        var permA = gear.lines[a].lock_type === 'module' ? 1 : 0;
        var permB = gear.lines[b].lock_type === 'module' ? 1 : 0;
        if (permB !== permA) return permB - permA;
        var priA = (gear.lines[a].attribute && gear.lines[a].attribute in self.target_attrs) ? 1 : 0;
        var priB = (gear.lines[b].attribute && gear.lines[b].attribute in self.target_attrs) ? 1 : 0;
        if (priB !== priA) return priB - priA;
        return self._slot_potential(b, gear.lines[b]).score - self._slot_potential(a, gear.lines[a]).score;
      });

      if (this.is_target_satisfied(gear)) {
        return this._satisfied_cost_result();
      }

      if (action_type === 'reset_attributes') {
        var s2_data = this._compute_stage2_markov(gear, lockSet, !skip_pmf);
        var s2_rolls = s2_data.expected_rolls;
        if (s2_rolls <= 0) {
          return this._satisfied_cost_result();
        }

        var lock_map = resolved_locks || this.resolve_slot_lock_types(gear, ordered_locks, 'reset_attributes', 0.0, s2_rolls);
        var perm_fee = Object.values(lock_map).reduce(function (s, info) { return s + info.perm_module_fee; }, 0);
        var key_per_roll_0 = Object.values(lock_map).reduce(function (s, info) { return s + info.key_per_roll; }, 0);

        // Unlocked satisfied target slots are solved jointly inside _compute_stage2_markov (exact concurrent Markov).
        var x_mod = 0.0;
        var x_key = 0;
        var y_mod = Number((perm_fee + s2_data.expected_modules_rolls).toFixed(1));
        var y_key = Math.round(s2_rolls * key_per_roll_0 + s2_data.extra_keys_rolls);
        var z_mod = Number((x_mod + y_mod).toFixed(1));
        var z_key = x_key + y_key;
        var shift = Math.round(perm_fee);
        if (skip_pmf) {
          var proxy_p90 = Math.round(z_mod * 2.0);
          return {
            stage1_modules: x_mod, stage1_keys: x_key,
            stage2_modules: y_mod, stage2_keys: y_key,
            expected_modules: z_mod, expected_keys: z_key,
            formula_modules: x_mod.toFixed(1) + ' + ' + y_mod.toFixed(1) + ' = ' + z_mod.toFixed(1),
            formula_keys: x_key + ' + ' + y_key + ' = ' + z_key,
            next_milestone_modules: y_mod,
            key_cost_per_roll: key_per_roll_0,
            perm_module_lock_cost: perm_fee,
            lock_details: lock_map,
            cost_budget: {
              status: 'stage2',
              short_term: { expected_modules: y_mod, p50_modules: Math.round(y_mod), p90_modules: proxy_p90, p95_modules: proxy_p90, expected_keys: y_key, distribution: null },
              graduation: { expected_modules: z_mod, p50_modules: Math.round(z_mod), p90_modules: proxy_p90, p95_modules: proxy_p90, expected_keys: z_key, same_as_short_term: true, distribution: null },
              next_step: { expected_modules: y_mod, p90_modules: proxy_p90 },
              meta: { stage1_modules: x_mod, stage2_modules: y_mod, cost_per_roll: module_cost_per_roll, key_cost_per_roll: key_per_roll_0, perm_fee: perm_fee }
            },
            exact_cdf_prob: 1.0,
            _grad_pmf: [1.0],
            _grad_shift: shift
          };
        }
        var grad_pmf = s2_data.pmf;
        var grad_p50 = pmf_quantile(grad_pmf, 0.50, shift, module_cost_per_roll);
        var grad_p90 = Math.max(grad_p50, pmf_quantile(grad_pmf, 0.90, shift, module_cost_per_roll));
        var grad_p95 = Math.max(grad_p90, pmf_quantile(grad_pmf, 0.95, shift, module_cost_per_roll));

        var st_exp_mods, st_p50, st_p90, st_p95, st_exp_keys, same_as_short;
        if (s2_data.n_unmet <= 1) {
          st_exp_mods = y_mod;
          st_p50 = grad_p50;
          st_p90 = grad_p90;
          st_p95 = grad_p95;
          st_exp_keys = y_key;
          same_as_short = true;
        } else {
          st_exp_mods = Number((perm_fee + s2_data.next_hit_modules).toFixed(1));
          st_p50 = Math.min(grad_p50, shift + Math.round(s2_data.next_hit_p50_modules));
          st_p90 = Math.min(grad_p90, Math.max(st_p50, shift + Math.round(s2_data.next_hit_p90_modules)));
          st_p95 = Math.min(grad_p95, Math.max(st_p90, shift + Math.round(s2_data.next_hit_p95_modules)));
          st_exp_keys = Math.round(s2_data.next_hit_rolls * key_per_roll_0);
          same_as_short = false;
        }

        var grad_dist = summarize_pmf_distribution(grad_pmf, shift, z_mod, 32, this.inventory_modules);

        var cost_budget = {
          status: 'stage2',
          short_term: {
            kind: 'next_tier_hit',
            label: '下1条达标',
            expected_modules: st_exp_mods,
            p50_modules: st_p50,
            p90_modules: st_p90,
            p95_modules: st_p95,
            expected_keys: st_exp_keys,
            distribution: same_as_short ? grad_dist : null
          },
          graduation: {
            label: '本件毕业',
            expected_modules: z_mod,
            p50_modules: grad_p50,
            p90_modules: grad_p90,
            p95_modules: grad_p95,
            expected_keys: z_key,
            same_as_short_term: same_as_short,
            distribution: grad_dist
          },
          next_step: { expected_modules: st_exp_mods, p90_modules: st_p90 },
          meta: {
            stage1_modules: x_mod,
            stage2_modules: y_mod,
            cost_per_roll: module_cost_per_roll,
            key_cost_per_roll: key_per_roll_0,
            perm_fee: perm_fee
          }
        };
        var exact_cdf = (this.inventory_modules !== null && this.inventory_modules !== undefined)
          ? pmf_cdf_at(grad_pmf, this.inventory_modules, shift)
          : 1.0;

        return {
          stage1_modules: x_mod, stage1_keys: x_key,
          stage2_modules: y_mod, stage2_keys: y_key,
          expected_modules: z_mod, expected_keys: z_key,
          formula_modules: x_mod.toFixed(1) + ' + ' + y_mod.toFixed(1) + ' = ' + z_mod.toFixed(1),
          formula_keys: x_key + ' + ' + y_key + ' = ' + z_key,
          next_milestone_modules: y_mod,
          key_cost_per_roll: key_per_roll_0,
          perm_module_lock_cost: perm_fee,
          lock_details: lock_map,
          cost_budget: cost_budget,
          exact_cdf_prob: exact_cdf,
          _grad_pmf: grad_pmf,
          _grad_shift: shift
        };
      }

      var locked_attrs = new Set();
      lockSet.forEach(function (i) {
        if (gear.lines[i] && gear.lines[i].attribute) locked_attrs.add(gear.lines[i].attribute);
      });
      var needed_primary = new Set(this.target_keys.filter(function (a) { return !locked_attrs.has(a); }));
      var unlocked_slots = [0, 1, 2].filter(function (i) { return !lockSet.has(i); });

      var s1_graph = this._solve_stage1_dp_graph(gear, lockSet);
      var stage1_rolls = s1_graph.expected_rolls;

      var s2_meta = this._prepare_stage2_mixture(gear, lockSet);
      var total_s2_rolls = s2_meta.expected_rolls;
      var stage2_reset_modules = s2_meta.expected_modules;
      var stage2_reset_keys = s2_meta.expected_keys;

      var lock_map_c = resolved_locks || this.resolve_slot_lock_types(gear, ordered_locks, 'change_effects', stage1_rolls, total_s2_rolls);
      var perm_fee_c = Object.values(lock_map_c).reduce(function (s, info) { return s + info.perm_module_fee; }, 0);
      var key_per_roll_0_c = Object.values(lock_map_c).reduce(function (s, info) { return s + info.key_per_roll; }, 0);

      var x_mod_raw = perm_fee_c + s1_graph.roll_modules_total;
      var x_key_raw = (stage1_rolls * key_per_roll_0_c) + s1_graph.roll_keys_extra;
      if (skip_pmf) {
        var xm_f = Number(x_mod_raw.toFixed(1));
        var xk_f = Math.round(x_key_raw);
        var ym_f = Number(stage2_reset_modules.toFixed(1));
        var yk_f = Math.round(stage2_reset_keys);
        var zm_f = Number((xm_f + ym_f).toFixed(1));
        var zk_f = xk_f + yk_f;
        var sh_f = Math.round(perm_fee_c);
        var pp90_f = Math.round(zm_f * 2.0);
        return {
          stage1_modules: xm_f, stage1_keys: xk_f,
          stage2_modules: ym_f, stage2_keys: yk_f,
          expected_modules: zm_f, expected_keys: zk_f,
          formula_modules: xm_f.toFixed(1) + ' + ' + ym_f.toFixed(1) + ' = ' + zm_f.toFixed(1),
          formula_keys: xk_f + ' + ' + yk_f + ' = ' + zk_f,
          next_milestone_modules: xm_f,
          key_cost_per_roll: key_per_roll_0_c,
          perm_module_lock_cost: perm_fee_c,
          lock_details: lock_map_c,
          cost_budget: {
            status: 'stage1',
            short_term: { expected_modules: xm_f, p50_modules: Math.round(xm_f), p90_modules: Math.round(xm_f * 2.0), p95_modules: Math.round(xm_f * 2.0), expected_keys: xk_f, distribution: null },
            graduation: { expected_modules: zm_f, p50_modules: Math.round(zm_f), p90_modules: pp90_f, p95_modules: pp90_f, expected_keys: zk_f, same_as_short_term: (ym_f <= 0.0 && zm_f === xm_f), distribution: null },
            next_step: { expected_modules: xm_f, p90_modules: pp90_f },
            meta: { stage1_modules: xm_f, stage2_modules: ym_f, cost_per_roll: module_cost_per_roll, key_cost_per_roll: key_per_roll_0_c, perm_fee: perm_fee_c }
          },
          exact_cdf_prob: 1.0,
          _grad_pmf: [1.0],
          _grad_shift: sh_f
        };
      }

      var exp_total_roll_mods = s1_graph.roll_modules_total + stage2_reset_modules;
      var cap = Math.min(3000, Math.max(240, Math.ceil(3.6 * exp_total_roll_mods + 80)));
      var s2_pmf = this._eval_stage2_mixture_pmf(s2_meta, cap);
      var dualRes = this._eval_stage1_dual_pmf(s1_graph, s2_pmf, cap);
      var s1_pmf = dualRes.s1_pmf;
      var grad_pmf_c = dualRes.grad_pmf;

      var roi_slots;
      if (num_locks === 0 && this.strategy_mode === 'ceiling') {
        var filtered = unlocked_slots.filter(function (s) { return s > 0; });
        roi_slots = filtered.length > 0 ? filtered : unlocked_slots;
      } else {
        roi_slots = unlocked_slots;
      }
      var needed_for_roi = new Set(needed_primary);
      if (needed_for_roi.size === 0 && this.secondary_needed > 0) {
        for (var si = 0; si < this.secondary_pool.length; si++) {
          var sa = this.secondary_pool[si];
          if (!locked_attrs.has(sa)) needed_for_roi.add(sa);
        }
      }
      var p_next_roi = Math.max(0.01, compute_prob_hitting_any_target(needed_for_roi, roi_slots, locked_attrs));
      var next_milestone_mods = perm_fee_c + (1.0 / p_next_roi) * module_cost_per_roll;

      var x_mod_c = Number(x_mod_raw.toFixed(1));
      var x_key_c = Math.round(x_key_raw);
      var y_mod_c = Number(stage2_reset_modules.toFixed(1));
      var y_key_c = Math.round(stage2_reset_keys);
      var z_mod_c = Number((x_mod_c + y_mod_c).toFixed(1));
      var z_key_c = x_key_c + y_key_c;

      var shift_c = Math.round(perm_fee_c);
      var s1_p50 = pmf_quantile(s1_pmf, 0.50, shift_c, module_cost_per_roll);
      var s1_p90 = Math.max(s1_p50, pmf_quantile(s1_pmf, 0.90, shift_c, module_cost_per_roll));
      var s1_p95 = Math.max(s1_p90, pmf_quantile(s1_pmf, 0.95, shift_c, module_cost_per_roll));

      var grad_p50_c = Math.max(s1_p50, pmf_quantile(grad_pmf_c, 0.50, shift_c, module_cost_per_roll));
      var grad_p90_c = Math.max(s1_p90, grad_p50_c, pmf_quantile(grad_pmf_c, 0.90, shift_c, module_cost_per_roll));
      var grad_p95_c = Math.max(s1_p95, grad_p90_c, pmf_quantile(grad_pmf_c, 0.95, shift_c, module_cost_per_roll));

      var next_step_p_adv = Math.max(1e-6, Math.min(1.0, s1_graph.first_step_hit_prob));
      var next_step_exp_mods = Number((perm_fee_c + (1.0 / next_step_p_adv) * module_cost_per_roll).toFixed(1));
      var next_step_p90 = shift_c + geometric_quantile_rolls(next_step_p_adv, next_step_p_adv, 0.90) * module_cost_per_roll;

      var st_dist = summarize_pmf_distribution(s1_pmf, shift_c, x_mod_c, 32, this.inventory_modules);
      var grad_dist_c = summarize_pmf_distribution(grad_pmf_c, shift_c, z_mod_c, 32, this.inventory_modules);

      var cost_budget_c = {
        status: 'stage1',
        short_term: {
          kind: 'stage1_complete',
          label: '词条成型',
          expected_modules: x_mod_c,
          p50_modules: s1_p50,
          p90_modules: s1_p90,
          p95_modules: s1_p95,
          expected_keys: x_key_c,
          distribution: st_dist
        },
        graduation: {
          label: '本件毕业',
          expected_modules: z_mod_c,
          p50_modules: grad_p50_c,
          p90_modules: grad_p90_c,
          p95_modules: grad_p95_c,
          expected_keys: z_key_c,
          same_as_short_term: (y_mod_c <= 0.0 && z_mod_c === x_mod_c),
          distribution: grad_dist_c
        },
        next_step: { expected_modules: next_step_exp_mods, p90_modules: next_step_p90 },
        meta: {
          stage1_modules: x_mod_c,
          stage2_modules: y_mod_c,
          cost_per_roll: module_cost_per_roll,
          key_cost_per_roll: key_per_roll_0_c,
          perm_fee: perm_fee_c
        }
      };
      var exact_cdf_c = (this.inventory_modules !== null && this.inventory_modules !== undefined)
        ? pmf_cdf_at(grad_pmf_c, this.inventory_modules, shift_c)
        : 1.0;

      return {
        stage1_modules: x_mod_c, stage1_keys: x_key_c,
        stage2_modules: y_mod_c, stage2_keys: y_key_c,
        expected_modules: z_mod_c, expected_keys: z_key_c,
        formula_modules: x_mod_c.toFixed(1) + ' + ' + y_mod_c.toFixed(1) + ' = ' + z_mod_c.toFixed(1),
        formula_keys: x_key_c + ' + ' + y_key_c + ' = ' + z_key_c,
        next_milestone_modules: Number(next_milestone_mods.toFixed(1)),
        key_cost_per_roll: key_per_roll_0_c,
        perm_module_lock_cost: perm_fee_c,
        lock_details: lock_map_c,
        cost_budget: cost_budget_c,
        exact_cdf_prob: exact_cdf_c,
        _grad_pmf: grad_pmf_c,
        _grad_shift: shift_c
      };
    }

    _solver_cache_key(gear) {
      var linesSig = gear.lines.map(function (l) {
        return (l.attribute || '') + ':' + (l.tier | 0) + ':' + (l.lock_type || 'none');
      }).join('|');
      var targetSig = this.target_keys.map(function (k) { return k + '=' + this.target_attrs[k]; }, this).join(',');
      var urgSig = Object.keys(this.attr_urgencies).sort().map(function (k) {
        return k + '=' + this.attr_urgencies[k];
      }, this).join(',');
      var safeSig = Array.from(this.floor_safe_attrs).sort().join(',');
      var freqSig = Object.keys(this.floor_required_tiers).sort().map(function (k) {
        return k + '=' + this.floor_required_tiers[k];
      }, this).join(',');
      return [
        linesSig,
        targetSig,
        this.lock_mode,
        this.strategy_mode,
        this.secondary_pool.join(','),
        this.secondary_needed,
        this.secondary_min_tier,
        urgSig,
        safeSig,
        freqSig,
        this.inventory_modules === null || this.inventory_modules === undefined ? 'null' : String(this.inventory_modules),
        this.inventory_keys === null || this.inventory_keys === undefined ? 'null' : String(this.inventory_keys),
        this.protect_high_tier ? 'pht' : 'free'
      ].join('#');
    }

    get_best_action_for_gear(gear, skip_pmf) {
      var cacheKey = this._solver_cache_key(gear);
      if (_GEAR_ACTION_LRU.has(cacheKey)) {
        var hit = _GEAR_ACTION_LRU.get(cacheKey);
        _GEAR_ACTION_LRU.delete(cacheKey);
        _GEAR_ACTION_LRU.set(cacheKey, hit);
        return Object.assign({}, hit);
      }

      var result;
      if (this.is_target_satisfied(gear)) {
        result = {
          is_satisfied: true,
          stage1_modules: 0.0, stage1_keys: 0,
          stage2_modules: 0.0, stage2_keys: 0,
          expected_modules: 0.0, expected_keys: 0,
          formula_modules: '0.0 + 0.0 = 0.0',
          formula_keys: '0 + 0 = 0',
          next_milestone_modules: 0.0,
          recommended_action: 'none',
          lock_indices: [],
          lock_types: {},
          lock_details: {},
          cost_per_roll: 0,
          key_cost_per_roll: 0,
          perm_module_lock_cost: 0,
          cost_budget: this._empty_cost_budget('satisfied'),
          exact_cdf_prob: 1.0,
          allow_unlock_perm: [],
          rationale: '该部位已达成目标要求，无需继续洗练。'
        };
      } else {
        var act = this.are_attributes_present(gear) ? 'reset_attributes' : 'change_effects';
        var high_tier_discard = null;
        var ranked_locks = this._rank_keeper_lines(gear, act);
        var locks_set = new Set(ranked_locks);
        var allow_unlock_perm = [];
        var mandatory_unlock_perm = new Set();
        var _selfEv = this;
        var _is_assigned_target = function (line) {
          var attr = line && line.attribute;
          return Boolean(
            attr && (
              (attr in _selfEv.target_attrs) ||
              (_selfEv.secondary_needed > 0 && _selfEv.secondary_pool.includes(attr))
            )
          );
        };

        var cost_data;
        var _cmpTuples = function (a, b) {
          for (var ti = 0; ti < Math.min(a.length, b.length); ti++) {
            if (a[ti] !== b[ti]) return a[ti] - b[ti];
          }
          return a.length - b.length;
        };

        if (act === 'change_effects') {
          var all_perm_indices = [];
          gear.lines.forEach(function (l, idx) {
            if (l && l.lock_type === 'module') all_perm_indices.push(idx);
          });
          var max_nontarget_locks = Math.max(0, 3 - (this.target_keys.length + this.secondary_needed));

          var candidate_slots = [];
          gear.lines.forEach(function (l, idx) {
            if (l && l.attribute && (_is_assigned_target(l) || l.lock_type === 'module')) {
              candidate_slots.push(idx);
            }
          });
          if (this.strategy_mode === 'ceiling') {
            candidate_slots = candidate_slots.filter(function (idx) {
              return !(idx === 0 && gear.lines[idx].lock_type !== 'module' && gear.lines[idx].tier < 12);
            });
          }

          var legal_subsets = [];
          var n_c = candidate_slots.length;
          for (var m = 0; m < (1 << n_c); m++) {
            var subArr = [];
            for (var b = 0; b < n_c; b++) {
              if ((m >> b) & 1) subArr.push(candidate_slots[b]);
            }
            if (subArr.length > 2) continue;
            var nt_cnt = 0;
            for (var ni = 0; ni < subArr.length; ni++) {
              if (!_is_assigned_target(gear.lines[subArr[ni]])) nt_cnt += 1;
            }
            if (nt_cnt > max_nontarget_locks) continue;
            subArr.sort(function (a, b) { return a - b; });
            legal_subsets.push({ arr: subArr, set: new Set(subArr) });
          }
          if (legal_subsets.length === 0) {
            legal_subsets.push({ arr: [], set: new Set() });
          }

          var lambda_eff = compute_effective_exchange_rate(this.inventory_modules, this.inventory_keys, 20.0);
          var high_idx = candidate_slots.filter(function (idx) {
            return _is_assigned_target(gear.lines[idx]) && gear.lines[idx].tier >= HIGH_TIER_PROTECT;
          }).sort(function (a, b) { return a - b; });
          var _keptHigh = function (set) {
            var c = 0;
            for (var hi = 0; hi < high_idx.length; hi++) if (set.has(high_idx[hi])) c += 1;
            return c;
          };
          var max_kept_high = 0;
          for (var mk = 0; mk < legal_subsets.length; mk++) max_kept_high = Math.max(max_kept_high, _keptHigh(legal_subsets[mk].set));
          var best_choice = null;
          var best_keep_choice = null;
          for (var ci = 0; ci < legal_subsets.length; ci++) {
            var subObj = legal_subsets[ci];
            var cand_cost = this.evaluate_lock_candidate_cost(gear, subObj.set, 'change_effects', null, skip_pmf);
            var dropped_perm_cnt = 0;
            for (var pi = 0; pi < all_perm_indices.length; pi++) {
              if (!subObj.set.has(all_perm_indices[pi])) dropped_perm_cnt += 1;
            }
            var eff_score = cand_cost.expected_modules + (cand_cost.expected_keys / Math.max(1.0, lambda_eff)) + 1.5 * dropped_perm_cnt;
            var candP90 = cand_cost.cost_budget && cand_cost.cost_budget.graduation
              ? cand_cost.cost_budget.graduation.p90_modules
              : 0;
            var rank_key = [
              Math.round(eff_score * 10000) / 10000,
              cand_cost.expected_modules,
              candP90,
              dropped_perm_cnt,
              subObj.arr.length
            ].concat(subObj.arr);
            if (best_choice === null || _cmpTuples(rank_key, best_choice.rank_key) < 0) {
              best_choice = { rank_key: rank_key, set: subObj.set, arr: subObj.arr, cost: cand_cost };
            }
            if (high_idx.length > 0 && _keptHigh(subObj.set) === max_kept_high) {
              if (best_keep_choice === null || _cmpTuples(rank_key, best_keep_choice.rank_key) < 0) {
                best_keep_choice = { rank_key: rank_key, set: subObj.set, arr: subObj.arr, cost: cand_cost };
              }
            }
          }
          var free_choice = best_choice;
          var dropped_high = high_idx.filter(function (idx) { return !free_choice.set.has(idx); });
          var protectedHT = Boolean(this.protect_high_tier && dropped_high.length > 0 && best_keep_choice !== null);
          if (protectedHT) best_choice = best_keep_choice;
          if (dropped_high.length > 0 && best_keep_choice !== null && best_keep_choice.arr.join(',') !== free_choice.arr.join(',')) {
            high_tier_discard = {
              active: true,
              protected: protectedHT,
              slots: dropped_high.map(function (idx) {
                var at = gear.lines[idx].attribute;
                return { slot: idx, attr: at, attr_short: ATTRIBUTE_SHORT_CN[at] || at, tier: parseInt(gear.lines[idx].tier, 10) };
              }),
              free_locks: free_choice.arr.slice(),
              keep_locks: best_keep_choice.arr.slice(),
              free_expected_modules: free_choice.cost.expected_modules,
              keep_expected_modules: best_keep_choice.cost.expected_modules,
              saving_modules: Math.round((best_keep_choice.cost.expected_modules - free_choice.cost.expected_modules) * 10) / 10
            };
          }
          locks_set = best_choice.set;
          cost_data = best_choice.cost;
          allow_unlock_perm = all_perm_indices
            .filter(function (idx) { return !locks_set.has(idx); })
            .sort(function (a, b) { return a - b; });
        } else {
          cost_data = this.evaluate_lock_candidate_cost(gear, locks_set, act, null, skip_pmf);
          if (locks_set.size >= 1) {
          var orig_locks_r = new Set(locks_set);
          var orig_arr_r = Array.from(orig_locks_r).sort(function (a, b) { return a - b; });
          var droppableSet = new Set(orig_arr_r.filter(function (idx) {
            return gear.lines[idx].lock_type !== 'module' && gear.lines[idx].tier < 11;
          }));
          if (droppableSet.size > 0) {
            var _cmpTuplesR = function (a, b) {
              for (var ti = 0; ti < Math.min(a.length, b.length); ti++) {
                if (a[ti] !== b[ti]) return a[ti] - b[ti];
              }
              return a.length - b.length;
            };
            var cand_by_key_r = {};
            var maxMaskR = (1 << orig_arr_r.length) - 1;
            for (var maskR = 0; maskR < maxMaskR; maskR++) {
              var subArrR = [];
              for (var bitR = 0; bitR < orig_arr_r.length; bitR++) {
                if ((maskR >> bitR) & 1) subArrR.push(orig_arr_r[bitR]);
              }
              var subSetR = new Set(subArrR);
              var allDroppableR = orig_arr_r.every(function (d) {
                return subSetR.has(d) || droppableSet.has(d);
              });
              if (allDroppableR) {
                cand_by_key_r[subArrR.join(',')] = { keyArr: subArrR, set: subSetR };
              }
            }
            var candEntriesR = Object.values(cand_by_key_r).sort(function (a, b) {
              return (a.keyArr.length - b.keyArr.length) || _cmpTuplesR(a.keyArr, b.keyArr);
            });
            var best_choice_r = null;
            var base_p90_r = cost_data.cost_budget && cost_data.cost_budget.graduation
              ? cost_data.cost_budget.graduation.p90_modules
              : 0;
            for (var cri = 0; cri < candEntriesR.length; cri++) {
              var entryR = candEntriesR[cri];
              var cand_cost_r = this.evaluate_lock_candidate_cost(gear, entryR.set, 'reset_attributes');
              var cand_p90_r = cand_cost_r.cost_budget && cand_cost_r.cost_budget.graduation
                ? cand_cost_r.cost_budget.graduation.p90_modules
                : 0;
              if (
                cand_cost_r.expected_modules + 1.5 < cost_data.expected_modules &&
                cand_p90_r <= base_p90_r
              ) {
                var rank_key_r = [
                  cand_cost_r.expected_modules,
                  cand_p90_r,
                  entryR.set.size
                ].concat(entryR.keyArr);
                if (best_choice_r === null || _cmpTuplesR(rank_key_r, best_choice_r.rank_key) < 0) {
                  best_choice_r = { rank_key: rank_key_r, set: entryR.set, cost: cand_cost_r };
                }
              }
            }
            if (best_choice_r !== null) {
              locks_set = best_choice_r.set;
              cost_data = best_choice_r.cost;
            }
          }
          }
        }

        var lock_details = cost_data.lock_details || {};
        var lock_types = {};
        var entries = Object.entries(lock_details);
        for (var i = 0; i < entries.length; i++) {
          lock_types[Number(entries[i][0])] = entries[i][1].lock_type;
        }

        result = {
          is_satisfied: false,
          stage1_modules: cost_data.stage1_modules,
          stage1_keys: cost_data.stage1_keys,
          stage2_modules: cost_data.stage2_modules,
          stage2_keys: cost_data.stage2_keys,
          expected_modules: cost_data.expected_modules,
          expected_keys: cost_data.expected_keys,
          formula_modules: cost_data.formula_modules,
          formula_keys: cost_data.formula_keys,
          next_milestone_modules: cost_data.next_milestone_modules,
          recommended_action: act,
          lock_indices: Array.from(locks_set).sort(function (a, b) { return a - b; }),
          lock_types: lock_types,
          lock_details: lock_details,
          allow_unlock_perm: allow_unlock_perm,
          cost_per_roll: REROLL_MODULE_COST[Math.min(locks_set.size, 2)] || 1,
          key_cost_per_roll: cost_data.key_cost_per_roll,
          perm_module_lock_cost: cost_data.perm_module_lock_cost,
          cost_budget: cost_data.cost_budget,
          exact_cdf_prob: cost_data.exact_cdf_prob,
          _grad_pmf: cost_data._grad_pmf,
          _grad_shift: cost_data._grad_shift || 0,
          high_tier_discard: high_tier_discard
        };
        if (act === 'reset_attributes' && !skip_pmf) {
          result.s2_policy_hints = this.build_s2_policy_hints(gear, new Set(locks_set));
        }
      }

      if (!skip_pmf) {
        _GEAR_ACTION_LRU.set(cacheKey, result);
        if (_GEAR_ACTION_LRU.size > _GEAR_ACTION_LRU_MAX) {
          var oldestKey = _GEAR_ACTION_LRU.keys().next().value;
          _GEAR_ACTION_LRU.delete(oldestKey);
        }
      }
      return Object.assign({}, result);
    }
  }

  Object.assign(SingleGearDPSolver.prototype, S1.methods || {}, S2.methods || {}, S2P.methods || {});

  var evLocks = { SingleGearDPSolver: SingleGearDPSolver };
  ns.ev_locks = evLocks;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = evLocks;
  }
})(typeof window !== 'undefined' ? window : globalThis);;

// === Module: shared/core/potential.js ===
/**
 * Piece Potential Scoring, Ceiling Analysis & Endgame Speed Warning Helpers.
 * Attached onto OverloadOptimizer.prototype.
 */
(function (global) {
  'use strict';

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  var C = ns.constants || (typeof require === 'function' ? require('./constants.js') : {});
  var PMF = ns.pmf_math || (typeof require === 'function' ? require('./pmf_math.js') : {});

  var PIECES = C.PIECES;
  var PIECE_NAMES_CN = C.PIECE_NAMES_CN;
  var ATTRIBUTE_SHORT_CN = C.ATTRIBUTE_SHORT_CN;
  var ATTRIBUTE_PRIORITIES = C.ATTRIBUTE_PRIORITIES;
  var SLOT_POSITION_VALUES = C.SLOT_POSITION_VALUES;
  var REAR_DUAL_SYNERGY_BONUS = C.REAR_DUAL_SYNERGY_BONUS;
  var compute_slot_potential_score = PMF.compute_slot_potential_score;
  var get_potential_grade = PMF.get_potential_grade;

  /** Potential & ceiling analysis prototype methods for OverloadOptimizer. */
  var potentialMethods = {
    compute_piece_potentials: function (global_stats) {
      if (global_stats === undefined) global_stats = null;
      var stats = global_stats || this.get_global_stats();
      var urgencies = this._get_attr_urgencies(stats);
      var primary_list = Object.keys(this.target_counts);
      var sec_list = this.is_secondary_enabled ? this.secondary_attrs : [];
      var potentials = {};
      var self = this;

      for (var pi = 0; pi < PIECES.length; pi++) {
        var p = PIECES[pi];
        var gear = this.gear_set[p];
        var total_s = 0.0;
        var slot_details = [];
        var has_inversion = false;
        var pri_on_s2 = false;
        var pri_on_s3 = false;

        gear.lines.forEach(function (line, idx) {
          var attr = line.attribute;
          var min_t = 11;
          if (attr && attr in self.min_tiers) min_t = self.min_tiers[attr];
          else if (attr && sec_list.includes(attr)) min_t = self.secondary_min_tier;
          var urg = (attr && attr in urgencies) ? urgencies[attr] : 1.0;

          var pot = compute_slot_potential_score(idx, attr, line.tier, primary_list, sec_list, min_t, urg);
          total_s += pot.score;
          if (pot.inversion_penalty) has_inversion = true;
          if (idx === 1 && pot.is_primary) pri_on_s2 = true;
          if (idx === 2 && pot.is_primary) pri_on_s3 = true;

          var chance_str = ['100%', '50%', '30%'][idx];
          var attr_short = ATTRIBUTE_SHORT_CN[attr] || attr || '空槽';
          var line_text;
          if (!attr) line_text = (idx + 1) + '槽(' + chance_str + '): 空 0分';
          else if (pot.inversion_penalty) line_text = (idx + 1) + '槽(' + chance_str + ') ' + attr_short + ' T' + line.tier + ': ' + pot.score.toFixed(0) + '分 倒挂×0.35';
          else if (pot.score > 0) line_text = (idx + 1) + '槽(' + chance_str + ') ' + attr_short + ' T' + line.tier + ': ' + pot.score.toFixed(0) + '分';
          else line_text = (idx + 1) + '槽(' + chance_str + ') ' + attr_short + ' T' + line.tier + ': 0分 (非目标)';

          slot_details.push({
            slot: idx,
            attr: attr,
            attr_short: attr_short,
            tier: line.tier,
            score: Number(pot.score.toFixed(1)),
            is_primary: pot.is_primary,
            is_secondary: pot.is_secondary,
            inversion_penalty: pot.inversion_penalty,
            text: line_text
          });
        });

        var rear_bonus = (pri_on_s2 && pri_on_s3) ? REAR_DUAL_SYNERGY_BONUS : 0.0;
        var final_score = Math.round(total_s + rear_bonus);
        var gradePair = get_potential_grade(final_score);
        var grade = gradePair[0];
        var grade_class = gradePair[1];

        potentials[p] = {
          piece: p,
          piece_name: PIECE_NAMES_CN[p],
          score: final_score,
          grade: grade,
          grade_class: grade_class,
          rear_bonus: rear_bonus,
          has_inversion: has_inversion,
          slots: slot_details
        };
      }

      return potentials;
    },

    compute_ceiling_analysis: function (global_stats, potentials) {
      if (!potentials) potentials = this.compute_piece_potentials(global_stats);
      var analysis = {};
      var total_ceiling_score = 0.0;

      var self = this;
      for (var pi = 0; pi < PIECES.length; pi++) {
        var p = PIECES[pi];
        var gear = this.gear_set[p];
        var score = 0.0;
        var slot_insights = [];
        var has_inversion_warning = false;

        gear.lines.forEach(function (line, s_idx) {
          var s_name = (s_idx + 1) + ' 槽';
          var s_chance = ['100%', '50%', '30%'][s_idx];
          var s_mult = SLOT_POSITION_VALUES[s_idx];

          if (!line.attribute) {
            var desc = s_name + ' (' + s_chance + '): 空';
            if (s_idx === 2) desc += ' (待开核心后槽)';
            slot_insights.push({ slot: s_idx, slot_name: s_name, text: desc, status: 'empty' });
            return;
          }

          var prio = ATTRIBUTE_PRIORITIES[line.attribute] || 10;
          var tier_mult = 1.0 + (line.tier - 11) * 0.15;
          score += s_mult * prio * Math.max(0.5, tier_mult);
          var attr_short = ATTRIBUTE_SHORT_CN[line.attribute] || line.attribute;

          var is_primary_target = line.attribute in self.target_counts;
          if (s_idx === 2) {
            if (is_primary_target) {
              slot_insights.push({ slot: s_idx, slot_name: s_name, text: s_name + ' (' + s_chance + '): ' + attr_short + ' T' + line.tier + ' 极品后置 (必锁)', status: 'god_tier' });
            } else {
              slot_insights.push({ slot: s_idx, slot_name: s_name, text: s_name + ' (' + s_chance + '): ' + attr_short + ' T' + line.tier, status: 'good' });
            }
          } else if (s_idx === 1) {
            if (is_primary_target) {
              slot_insights.push({ slot: s_idx, slot_name: s_name, text: s_name + ' (' + s_chance + '): ' + attr_short + ' T' + line.tier + ' 优良可用', status: 'good' });
            } else {
              slot_insights.push({ slot: s_idx, slot_name: s_name, text: s_name + ' (' + s_chance + '): ' + attr_short + ' T' + line.tier, status: 'normal' });
            }
          } else {
            if (is_primary_target && line.tier < 12) {
              has_inversion_warning = true;
              slot_insights.push({ slot: s_idx, slot_name: s_name, text: s_name + ' (' + s_chance + '): ' + attr_short + ' T' + line.tier + ' 白字勿锁 (防前置倒挂)', status: 'inversion' });
            } else if (line.tier >= 12) {
              slot_insights.push({ slot: s_idx, slot_name: s_name, text: s_name + ' (' + s_chance + '): ' + attr_short + ' T' + line.tier + ' 蓝黑极品', status: 'god_tier' });
            } else {
              slot_insights.push({ slot: s_idx, slot_name: s_name, text: s_name + ' (' + s_chance + '): ' + attr_short + ' T' + line.tier, status: 'normal' });
            }
          }
        });

        var pot_piece = potentials[p];
        var gradeLabel = pot_piece.grade === 'SSS'
          ? '天选毕业'
          : (pot_piece.grade === 'S' || pot_piece.grade === 'A') ? '潜力优良' : '待洗胚子';

        analysis[p] = {
          piece: p,
          piece_name: PIECE_NAMES_CN[p],
          ceiling_score: Number(score.toFixed(1)),
          potential_score: pot_piece.score,
          grade: pot_piece.grade + ' (' + gradeLabel + ')',
          grade_short: pot_piece.grade,
          has_inversion_warning: has_inversion_warning || pot_piece.has_inversion,
          insights: slot_insights
        };
        total_ceiling_score += pot_piece.score;
      }

      return { total_score: Number(total_ceiling_score.toFixed(1)), pieces: analysis };
    },

    _compute_speed_endgame_warning: function (is_all_satisfied) {
      if (is_all_satisfied === undefined) is_all_satisfied = false;
      var total_lines = Object.values(this.target_counts).reduce(function (a, b) { return a + (Number(b) || 0); }, 0);
      var avg_tier = 0.0;
      if (total_lines > 0) {
        var weighted_sum = 0;
        var entries = Object.entries(this.target_counts);
        for (var i = 0; i < entries.length; i++) {
          var attr = entries[i][0];
          var cnt = entries[i][1];
          var cNum = Number(cnt) || 0;
          var tNum = Number(this.min_tiers[attr] || 11) || 11;
          weighted_sum += cNum * tNum;
        }
        avg_tier = Number((weighted_sum / total_lines).toFixed(2));
      }
      var active = (
        this.strategy_mode === 'speed' &&
        total_lines >= 8 &&
        avg_tier >= 10.0 &&
        !is_all_satisfied
      );
      var reason = active
        ? '当前目标共 ' + total_lines + ' 条主词条、均阶 T' + avg_tier.toFixed(1) + '（≥8条且≥T10 属高配终局目标）。【速成达标】虽可更快凑数，但可能锁住低上限的 1 槽白字或次优后槽，不利于后期提阶毕业；建议切换为【极限上限】。'
        : '';
      return {
        active: active,
        total_primary_lines: total_lines,
        avg_target_tier: avg_tier,
        reason: reason
      };
    },

    _default_piece_budget: function (status) {
      if (status === undefined) status = 'no_targets';
      var is_sat = status === 'satisfied';
      var st_label = is_sat ? '已达标' : '无待洗目标';
      var gr_label = is_sat ? '已毕业' : '无待洗目标';
      return {
        status: status,
        short_term: {
          kind: is_sat ? 'satisfied' : 'none',
          label: st_label,
          expected_modules: 0.0,
          p50_modules: 0,
          p90_modules: 0,
          p95_modules: 0,
          expected_keys: 0,
          distribution: null
        },
        graduation: {
          label: gr_label,
          expected_modules: 0.0,
          p50_modules: 0,
          p90_modules: 0,
          p95_modules: 0,
          expected_keys: 0,
          same_as_short_term: true,
          distribution: null
        },
        next_step: {
          expected_modules: 0.0,
          p90_modules: 0
        },
        meta: {
          stage1_modules: 0.0,
          stage2_modules: 0.0,
          cost_per_roll: 1,
          key_cost_per_roll: 0,
          perm_fee: 0
        }
      };
    }
  };

  if (ns.optimizer && ns.optimizer.OverloadOptimizer) {
    Object.assign(ns.optimizer.OverloadOptimizer.prototype, potentialMethods);
  }

  var potential = { methods: potentialMethods };
  ns.potential = potential;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = potential;
  }
})(typeof window !== 'undefined' ? window : globalThis);;

// === Module: shared/core/allocator.js ===
/**
 * Global Stats, Attribute Urgencies, Combinatorial Piece Allocation & Sum-Reduction Helpers.
 * Attached onto OverloadOptimizer.prototype.
 */
(function (global) {
  'use strict';

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  var C = ns.constants || (typeof require === 'function' ? require('./constants.js') : {});
  var PMF = ns.pmf_math || (typeof require === 'function' ? require('./pmf_math.js') : {});

  var PIECES = C.PIECES;
  var PIECE_NAMES_CN = C.PIECE_NAMES_CN;
  var ATTRIBUTE_SHORT_CN = C.ATTRIBUTE_SHORT_CN;
  var ATTRIBUTE_NAMES_CN = C.ATTRIBUTE_NAMES_CN;
  var ATTRIBUTE_WEIGHTS = C.ATTRIBUTE_WEIGHTS;
  var ATTRIBUTE_PRIORITIES = C.ATTRIBUTE_PRIORITIES;
  var TIER_VALUES = C.TIER_VALUES;
  var min_tier_for_value = PMF.min_tier_for_value;

  /** Target-allocation prototype methods for OverloadOptimizer. */
  var allocatorMethods = {
    _count_piece_secondary: function (gear, min_tier) {
      if (min_tier === undefined) min_tier = 1;
      var self = this;
      return gear.lines.filter(function (l) {
        return l && l.attribute && self.secondary_attrs.includes(l.attribute) && !(l.attribute in self.target_counts) && l.tier >= min_tier;
      }).length;
    },

    get_global_stats: function () {
      var counts = {};
      var sums = {};
      var targetKeys = Object.keys(this.target_counts);
      for (var ki = 0; ki < targetKeys.length; ki++) {
        var k = targetKeys[ki];
        counts[k] = 0;
        sums[k] = 0.0;
      }

      for (var pi = 0; pi < PIECES.length; pi++) {
        var p = PIECES[pi];
        var gear = this.gear_set[p];
        for (var li = 0; li < gear.lines.length; li++) {
          var line = gear.lines[li];
          if (line.attribute && line.attribute in this.target_counts) {
            var min_t = this.min_tiers[line.attribute] || 11;
            if (line.tier >= min_t) counts[line.attribute]++;
            sums[line.attribute] += line.value;
          }
        }
      }

      var target_sums = {};
      var sum_deficits = {};
      var count_deficits = {};
      var satisfied_by_sum = {};

      var targetEntries = Object.entries(this.target_counts);
      for (var ti = 0; ti < targetEntries.length; ti++) {
        var attr = targetEntries[ti][0];
        var req_cnt = targetEntries[ti][1];
        var min_t_req = this.min_tiers[attr] || 11;
        var t_val = (TIER_VALUES[attr] || Array(15).fill(0.0))[min_t_req - 1];
        var t_sum = Number((req_cnt * t_val).toFixed(2));
        target_sums[attr] = t_sum;

        var curr_sum = Number((sums[attr] || 0.0).toFixed(2));
        var is_sat = curr_sum >= (t_sum - 1e-4);
        satisfied_by_sum[attr] = is_sat;

        var s_def = is_sat ? 0.0 : Math.max(0.0, Number((t_sum - curr_sum).toFixed(2)));
        sum_deficits[attr] = s_def;

        var curr_cnt = counts[attr] || 0;
        count_deficits[attr] = is_sat ? 0 : Math.max(0, req_cnt - curr_cnt);
      }

      var is_primary_satisfied = Object.keys(satisfied_by_sum).length > 0
        ? Object.values(satisfied_by_sum).every(Boolean)
        : true;

      var sec_counts = {};
      var present_sec_counts = {};
      for (var si = 0; si < this.secondary_attrs.length; si++) {
        var sa = this.secondary_attrs[si];
        sec_counts[sa] = 0;
        present_sec_counts[sa] = 0;
      }
      var total_sec_count = 0;
      var present_sec_count = 0;
      var sec_items = [];
      var self = this;
      if (this.is_secondary_enabled) {
        for (var pIdx = 0; pIdx < PIECES.length; pIdx++) {
          var pKey = PIECES[pIdx];
          this.gear_set[pKey].lines.forEach(function (line, s_idx) {
            if (line.attribute && self.secondary_attrs.includes(line.attribute) && !(line.attribute in self.target_counts)) {
              present_sec_counts[line.attribute] = (present_sec_counts[line.attribute] || 0) + 1;
              present_sec_count++;
              var is_met = line.tier >= self.secondary_min_tier;
              if (is_met) {
                sec_counts[line.attribute] = (sec_counts[line.attribute] || 0) + 1;
                total_sec_count++;
              }
              sec_items.push({
                piece: pKey,
                piece_name: PIECE_NAMES_CN[pKey] || pKey,
                slot: s_idx + 1,
                attr: line.attribute,
                attr_short: ATTRIBUTE_SHORT_CN[line.attribute] || line.attribute,
                tier: line.tier,
                met: is_met
              });
            }
          });
        }
      }

      var sec_slots_remaining = this.is_secondary_enabled ? Math.max(0, this.secondary_capacity - present_sec_count) : 0;
      var sec_upgrade_needed = this.is_secondary_enabled ? Math.max(0, Math.min(this.secondary_capacity, present_sec_count) - total_sec_count) : 0;
      var sec_satisfied = this.is_secondary_enabled ? (total_sec_count >= this.secondary_capacity) : true;
      var is_all_satisfied = Object.keys(this.target_counts).length > 0 ? (is_primary_satisfied && sec_satisfied) : false;

      var rounded_sums = {};
      var sumEntries = Object.entries(sums);
      for (var ri = 0; ri < sumEntries.length; ri++) rounded_sums[sumEntries[ri][0]] = Number(sumEntries[ri][1].toFixed(2));

      return {
        current_counts: counts,
        target_counts: this.target_counts,
        target_tiers: this.min_tiers,
        target_sums: target_sums,
        total_sums: rounded_sums,
        sum_deficits: sum_deficits,
        deficits: count_deficits,
        satisfied_by_sum: satisfied_by_sum,
        is_primary_satisfied: is_primary_satisfied,
        secondary_attrs: this.secondary_attrs,
        secondary_min_tier: this.secondary_min_tier,
        is_secondary_enabled: this.is_secondary_enabled,
        secondary_capacity: this.secondary_capacity,
        secondary_counts: sec_counts,
        total_secondary_count: total_sec_count,
        present_secondary_counts: present_sec_counts,
        present_secondary_count: present_sec_count,
        secondary_items: sec_items,
        secondary_slots_remaining: sec_slots_remaining,
        secondary_upgrade_needed: sec_upgrade_needed,
        secondary_satisfied: sec_satisfied,
        is_all_satisfied: is_all_satisfied
      };
    },

    _get_attr_urgencies: function (global_stats) {
      var urgencies = {};
      var satisfied_by_sum = global_stats.satisfied_by_sum || {};
      var keys = Object.keys(this.target_counts);
      for (var i = 0; i < keys.length; i++) {
        var attr = keys[i];
        var wt = ATTRIBUTE_WEIGHTS[attr] !== undefined ? ATTRIBUTE_WEIGHTS[attr] : 12;
        if (satisfied_by_sum[attr]) urgencies[attr] = 0.85;
        else if (wt === 10) urgencies[attr] = 1.15;
        else urgencies[attr] = 1.05;
      }
      return urgencies;
    },

    allocate_targets_to_pieces: function (global_stats) {
      var self = this;
      if (!global_stats) global_stats = this.get_global_stats();
      var satisfied_by_sum = global_stats.satisfied_by_sum || {};
      var is_primary_satisfied = Boolean(global_stats.is_primary_satisfied);

      var piece_targets = { head: {}, torso: {}, arms: {}, legs: {} };
      var total_primary = Math.min(12, Object.values(this.target_counts).reduce(function (a, b) { return a + b; }, 0));

      for (var pi = 0; pi < PIECES.length; pi++) {
        var p = PIECES[pi];
        var gear = this.gear_set[p];
        for (var li = 0; li < gear.lines.length; li++) {
          var line = gear.lines[li];
          if (line.attribute && line.attribute in this.target_counts) {
            var min_t = this.min_tiers[line.attribute] || 11;
            if (Object.keys(piece_targets[p]).length < 3) {
              piece_targets[p][line.attribute] = min_t;
            }
          }
        }
      }

      if (this.is_secondary_enabled) {
        for (var pi2 = 0; pi2 < PIECES.length; pi2++) {
          var p2 = PIECES[pi2];
          var gear2 = this.gear_set[p2];
          for (var li2 = 0; li2 < gear2.lines.length; li2++) {
            var line2 = gear2.lines[li2];
            if (line2.attribute && this.secondary_attrs.includes(line2.attribute) && line2.tier >= this.secondary_min_tier) {
              if (Object.keys(piece_targets[p2]).length < 3 && !(line2.attribute in piece_targets[p2])) {
                piece_targets[p2][line2.attribute] = this.secondary_min_tier;
              }
            }
          }
        }
      }

      var remaining_needed = {};
      var targetEntries = Object.entries(this.target_counts);
      for (var te = 0; te < targetEntries.length; te++) {
        var attrK = targetEntries[te][0];
        var countV = targetEntries[te][1];
        if (satisfied_by_sum[attrK]) {
          remaining_needed[attrK] = 0;
        } else {
          var present = PIECES.filter(function (pk) { return attrK in piece_targets[pk]; }).length;
          remaining_needed[attrK] = Math.max(0, countV - present);
        }
      }

      var piece_capacity = {};
      for (var ci = 0; ci < PIECES.length; ci++) {
        var pc = PIECES[ci];
        var claimed = Object.keys(piece_targets[pc]).length;
        if (total_primary <= 8) piece_capacity[pc] = Math.max(claimed, 2);
        else if (total_primary < 12 && claimed >= 2) piece_capacity[pc] = claimed;
        else piece_capacity[pc] = 3;
      }

      var loop_guard = 12;
      while (Object.values(piece_capacity).reduce(function (a, b) { return a + b; }, 0) < total_primary && loop_guard > 0) {
        loop_guard--;
        var changed = false;
        for (var bi = 0; bi < PIECES.length; bi++) {
          var pb = PIECES[bi];
          if (piece_capacity[pb] < 3) {
            piece_capacity[pb]++;
            changed = true;
            if (Object.values(piece_capacity).reduce(function (a, b) { return a + b; }, 0) >= total_primary) break;
          }
        }
        if (!changed) break;
      }

      var _evictionKey = function (pKey, exAttr) {
        var g = self.gear_set[pKey];
        var matching = [];
        g.lines.forEach(function (l, idx) {
          if (l.attribute === exAttr) matching.push([idx, l]);
        });
        var isModLocked = matching.some(function (pair) { return pair[1].lock_type === 'module'; }) ? 1 : 0;
        var isPresent = matching.length > 0 ? 1 : 0;
        var maxSlotIdx = matching.length > 0 ? Math.max.apply(null, matching.map(function (pair) { return pair[0]; })) : -1;
        var maxTier = matching.length > 0 ? Math.max.apply(null, matching.map(function (pair) { return pair[1].tier; })) : 0;
        var prio = ATTRIBUTE_PRIORITIES[exAttr] !== undefined ? ATTRIBUTE_PRIORITIES[exAttr] : 10;
        return [isModLocked, isPresent, maxSlotIdx, maxTier, prio, PIECES.indexOf(pKey), exAttr];
      };
      var _cmpKeys = function (a, b) {
        for (var i = 0; i < 6; i++) {
          if (a[i] !== b[i]) return a[i] - b[i];
        }
        return a[6] < b[6] ? -1 : (a[6] > b[6] ? 1 : 0);
      };

      var remEntries = Object.entries(remaining_needed);
      for (var ri = 0; ri < remEntries.length; ri++) {
        var attr = remEntries[ri][0];
        var count = remEntries[ri][1];
        var min_t_a = this.min_tiers[attr] || 11;
        for (var iter = 0; iter < count; iter++) {
          var candidates = [];
          for (var pj = 0; pj < PIECES.length; pj++) {
            var pCand = PIECES[pj];
            if (attr in piece_targets[pCand] || Object.keys(piece_targets[pCand]).length >= piece_capacity[pCand]) continue;
            var load = Object.keys(piece_targets[pCand]).length;
            var present_cnt = this.gear_set[pCand].lines.filter(function (l) {
              return l.attribute && l.attribute in self.target_counts;
            }).length;
            candidates.push({ load: load, present_cnt: present_cnt, pIdx: pj, p: pCand });
          }

          if (candidates.length > 0) {
            candidates.sort(function (a, b) {
              return (a.load - b.load) || (a.present_cnt - b.present_cnt) || (a.pIdx - b.pIdx);
            });
            piece_targets[candidates[0].p][attr] = min_t_a;
            continue;
          }

          var fallback = PIECES.filter(function (pf) { return !(attr in piece_targets[pf]) && Object.keys(piece_targets[pf]).length < 3; });
          if (fallback.length > 0) {
            fallback.sort(function (a, b) { return Object.keys(piece_targets[a]).length - Object.keys(piece_targets[b]).length; });
            piece_targets[fallback[0]][attr] = min_t_a;
            continue;
          }

          // Tier 1: Evict surplus primary attribute claimed beyond its global quota
          var tier1 = [];
          for (var p1i = 0; p1i < PIECES.length; p1i++) {
            var p1 = PIECES[p1i];
            if (attr in piece_targets[p1]) continue;
            var p1Keys = Object.keys(piece_targets[p1]);
            for (var ek = 0; ek < p1Keys.length; ek++) {
              var ex_attr = p1Keys[ek];
              if (!(ex_attr in this.target_counts)) continue;
              var claimed_cnt = PIECES.filter(function (q) { return ex_attr in piece_targets[q]; }).length;
              if (claimed_cnt > this.target_counts[ex_attr]) {
                tier1.push({ key: _evictionKey(p1, ex_attr), p: p1, ex_attr: ex_attr });
              }
            }
          }
          if (tier1.length > 0) {
            tier1.sort(function (a, b) { return _cmpKeys(a.key, b.key); });
            var chosen1 = tier1[0];
            delete piece_targets[chosen1.p][chosen1.ex_attr];
            piece_targets[chosen1.p][attr] = min_t_a;
            continue;
          }

          // Tier 2: Evict non-protected secondary claim to make room for primary target
          var tier2 = [];
          for (var p2i = 0; p2i < PIECES.length; p2i++) {
            var p2k = PIECES[p2i];
            if (attr in piece_targets[p2k]) continue;
            var gear2k = this.gear_set[p2k];
            var s3 = gear2k.lines[2] || null;
            var p2Keys = Object.keys(piece_targets[p2k]);
            for (var sk = 0; sk < p2Keys.length; sk++) {
              var sec_attr = p2Keys[sk];
              if (!this.secondary_attrs.includes(sec_attr) || (sec_attr in this.target_counts)) continue;
              var is_protected_s3 = Boolean(
                s3 &&
                s3.attribute === sec_attr &&
                (s3.lock_type === 'module' || s3.tier >= this.secondary_min_tier)
              );
              if (!is_protected_s3) {
                tier2.push({ key: _evictionKey(p2k, sec_attr), p: p2k, sec_attr: sec_attr });
              }
            }
          }
          if (tier2.length > 0) {
            tier2.sort(function (a, b) { return _cmpKeys(a.key, b.key); });
            var chosen2 = tier2[0];
            delete piece_targets[chosen2.p][chosen2.sec_attr];
            piece_targets[chosen2.p][attr] = min_t_a;
            continue;
          }

          // Tier 3: 1-step augmenting swap moving another primary target onto a <3 piece
          var tier3 = [];
          for (var p3i = 0; p3i < PIECES.length; p3i++) {
            var p3 = PIECES[p3i];
            if (attr in piece_targets[p3]) continue;
            var p3Keys = Object.keys(piece_targets[p3]);
            for (var mk = 0; mk < p3Keys.length; mk++) {
              var move_attr = p3Keys[mk];
              if (!(move_attr in this.target_counts)) continue;
              for (var qi = 0; qi < PIECES.length; qi++) {
                var q = PIECES[qi];
                if (Object.keys(piece_targets[q]).length < 3 && !(move_attr in piece_targets[q])) {
                  tier3.push({
                    key: _evictionKey(p3, move_attr),
                    qLoad: Object.keys(piece_targets[q]).length,
                    qIdx: PIECES.indexOf(q),
                    p: p3,
                    move_attr: move_attr,
                    q: q
                  });
                }
              }
            }
          }
          if (tier3.length > 0) {
            tier3.sort(function (a, b) { return _cmpKeys(a.key, b.key) || (a.qLoad - b.qLoad) || (a.qIdx - b.qIdx); });
            var chosen3 = tier3[0];
            piece_targets[chosen3.q][chosen3.move_attr] = piece_targets[chosen3.p][chosen3.move_attr];
            delete piece_targets[chosen3.p][chosen3.move_attr];
            piece_targets[chosen3.p][attr] = min_t_a;
            continue;
          }

          // Tier 4: Last-resort eviction of any secondary claim (e.g. 12-primary targets)
          var tier4 = [];
          for (var p4i = 0; p4i < PIECES.length; p4i++) {
            var p4 = PIECES[p4i];
            if (attr in piece_targets[p4]) continue;
            var p4Keys = Object.keys(piece_targets[p4]);
            for (var s4k = 0; s4k < p4Keys.length; s4k++) {
              var sec_attr4 = p4Keys[s4k];
              if (this.secondary_attrs.includes(sec_attr4) && !(sec_attr4 in this.target_counts)) {
                tier4.push({ key: _evictionKey(p4, sec_attr4), p: p4, sec_attr: sec_attr4 });
              }
            }
          }
          if (tier4.length > 0) {
            tier4.sort(function (a, b) { return _cmpKeys(a.key, b.key); });
            var chosen4 = tier4[0];
            delete piece_targets[chosen4.p][chosen4.sec_attr];
            piece_targets[chosen4.p][attr] = min_t_a;
          }
        }
      }

      // Prune over-claimed primary attributes only when > target_cnt pieces hit 3 targets
      var tcEntries = Object.entries(this.target_counts);
      for (var tci = 0; tci < tcEntries.length; tci++) {
        var tcAttr = tcEntries[tci][0];
        var tcCnt = tcEntries[tci][1];
        var threeLineOwners = PIECES.filter(function (p) {
          return (tcAttr in piece_targets[p]) && Object.keys(piece_targets[p]).length >= 3;
        });
        while (threeLineOwners.length > tcCnt) {
          var pruneCandidates = [];
          for (var oi = 0; oi < threeLineOwners.length; oi++) {
            var op = threeLineOwners[oi];
            var targetKeysP = Object.keys(piece_targets[op]);
            var presentSetP = new Set();
            self.gear_set[op].lines.forEach(function (l) {
              if (l.attribute) presentSetP.add(l.attribute);
            });
            var allPresent = targetKeysP.every(function (tk) { return presentSetP.has(tk); });
            if (!allPresent) {
              pruneCandidates.push({ key: _evictionKey(op, tcAttr), p: op });
            }
          }
          if (pruneCandidates.length === 0) break;
          pruneCandidates.sort(function (a, b) { return _cmpKeys(a.key, b.key); });
          var worstP = pruneCandidates[0].p;
          delete piece_targets[worstP][tcAttr];
          threeLineOwners = threeLineOwners.filter(function (op) { return op !== worstP; });
        }
      }

      if (is_primary_satisfied && this.is_secondary_enabled) {
        var remaining_sec = Math.max(0, this.secondary_capacity - (global_stats.total_secondary_count || 0));
        if (remaining_sec > 0) {
          for (var psi = 0; psi < PIECES.length; psi++) {
            var ps = PIECES[psi];
            if (remaining_sec <= 0) break;
            if (Object.keys(piece_targets[ps]).length < 3) {
              for (var sai = 0; sai < this.secondary_attrs.length; sai++) {
                var secA = this.secondary_attrs[sai];
                if (!(secA in piece_targets[ps]) && Object.keys(piece_targets[ps]).length < 3) {
                  piece_targets[ps][secA] = this.secondary_min_tier;
                  remaining_sec--;
                  break;
                }
              }
            }
          }
        }
      }

      return piece_targets;
    },

    compute_effective_piece_targets: function (piece_targets, global_stats) {
      var self = this;
      var effective_tiers = { head: {}, torso: {}, arms: {}, legs: {} };
      var target_details = { head: [], torso: [], arms: [], legs: [] };
      var secondary_needed_by_piece = { head: 0, torso: 0, arms: 0, legs: 0 };

      var total_sums = global_stats.total_sums || {};
      var target_sums = global_stats.target_sums || {};
      var satisfied_by_sum = global_stats.satisfied_by_sum || {};
      var is_primary_satisfied = Boolean(global_stats.is_primary_satisfied);
      var rem_sec_global = this.is_secondary_enabled
        ? Math.max(0, this.secondary_capacity - (global_stats.total_secondary_count || 0))
        : 0;

      for (var pi = 0; pi < PIECES.length; pi++) {
        var p = PIECES[pi];
        var gear = this.gear_set[p];
        var raw_targets = piece_targets[p] || {};
        var pri_targets_on_p = {};
        var sec_assigned_on_p = [];

        var rawEntries = Object.entries(raw_targets);
        for (var re = 0; re < rawEntries.length; re++) {
          var attr = rawEntries[re][0];
          var base_t = rawEntries[re][1];
          var is_sec = this.secondary_attrs.includes(attr) && !(attr in this.target_counts);
          if (is_sec) {
            sec_assigned_on_p.push(attr);
            continue;
          }

          var t_sum = target_sums[attr] || 0.0;
          var glob_sum = total_sums[attr] || 0.0;
          var base_val = (TIER_VALUES[attr] || Array(15).fill(0.0))[base_t - 1];
          var matching_lines = gear.lines.filter(function (l) { return l.attribute === attr; });
          var curr_val = Number(matching_lines.reduce(function (s, l) { return s + l.value; }, 0.0).toFixed(2));
          var curr_tier = matching_lines.length > 0 ? Math.max.apply(null, matching_lines.map(function (l) { return l.tier; })) : 0;

          var eff_t, eff_val, status;
          if (satisfied_by_sum[attr]) {
            if (matching_lines.length > 0) {
              var other_sum_sat = Number((glob_sum - curr_val).toFixed(2));
              var exact_rem_sat = Math.max(0.0, Number((t_sum - other_sum_sat).toFixed(2)));
              var eff_val_sat = Number(Math.min(base_val, exact_rem_sat).toFixed(2));
              eff_t = eff_val_sat > 1e-4 ? min_tier_for_value(attr, eff_val_sat) : 1;
            } else {
              eff_t = base_t;
            }
            eff_val = 0.0;
            status = 'satisfied';
          } else {
            var other_sum = Number((glob_sum - curr_val).toFixed(2));
            var exact_rem_needed = Math.max(0.0, Number((t_sum - other_sum).toFixed(2)));
            eff_val = Number(Math.min(base_val, exact_rem_needed).toFixed(2));
            eff_t = eff_val > 0 ? min_tier_for_value(attr, eff_val) : 1;
            if (matching_lines.length > 0) {
              status = (curr_tier >= eff_t || curr_val >= eff_val - 1e-4) ? 'satisfied' : 'upgrade';
            } else {
              status = 'missing';
            }
          }

          pri_targets_on_p[attr] = eff_t;
          effective_tiers[p][attr] = eff_t;
          target_details[p].push({
            attr: attr,
            attr_short: ATTRIBUTE_SHORT_CN[attr] || attr,
            attr_name: ATTRIBUTE_NAMES_CN[attr] || attr,
            min_tier: eff_t,
            base_min_tier: base_t,
            min_value: eff_val,
            base_min_value: base_val,
            current_tier: curr_tier,
            current_value: curr_val,
            status: status,
            is_secondary: false,
            is_reduced_by_sum: (eff_t < base_t && eff_val > 0)
          });
        }

        if (this.is_secondary_enabled) {
          var present_sec_met = gear.lines.filter(function (l) {
            return l.attribute && self.secondary_attrs.includes(l.attribute) && !(l.attribute in self.target_counts) && l.tier >= self.secondary_min_tier;
          }).length;
          var present_sec_any = gear.lines.filter(function (l) {
            return l.attribute && self.secondary_attrs.includes(l.attribute) && !(l.attribute in self.target_counts);
          }).length;

          var need_sec_cnt = 0;
          var pri_count = Object.keys(pri_targets_on_p).length;
          if (is_primary_satisfied && rem_sec_global > 0 && pri_count < 3) {
            var room = 3 - pri_count;
            var max_sec_on_piece = Math.min(room, this.secondary_attrs.length);
            if (present_sec_any > present_sec_met) need_sec_cnt = Math.min(max_sec_on_piece, present_sec_any);
            else need_sec_cnt = Math.min(max_sec_on_piece, Math.max(sec_assigned_on_p.length, present_sec_met + 1));
          } else if (
            !is_primary_satisfied &&
            pri_count <= 2 &&
            gear.lines.some(function (l) {
              return l.attribute && self.secondary_attrs.includes(l.attribute) && !(l.attribute in self.target_counts) && l.tier >= self.secondary_min_tier;
            })
          ) {
            // D.12a: protect met secondary on ANY slot (1/2/3), aligned with allocate_targets_to_pieces any-slot claiming
            need_sec_cnt = 1;
          }

          secondary_needed_by_piece[p] = need_sec_cnt;
          if (need_sec_cnt > 0) {
            var sec_names = this.secondary_attrs.slice(0, 3).map(function (a) { return ATTRIBUTE_SHORT_CN[a] || a; }).join('/');
            var matching_sec = gear.lines.filter(function (l) {
              return l.attribute && self.secondary_attrs.includes(l.attribute) && !(l.attribute in self.target_counts);
            });
            var best_sec = matching_sec.length > 0
              ? matching_sec.reduce(function (best, cur) { return (cur.tier > best.tier ? cur : best); }, matching_sec[0])
              : null;
            // D.12b: min_value follows the held best secondary's attribute (fallback to first secondary attr when none held)
            var sec_min_v = (TIER_VALUES[(best_sec && best_sec.attribute) || this.secondary_attrs[0]] || Array(15).fill(0.0))[this.secondary_min_tier - 1];
            var sec_status = 'missing';
            if (present_sec_met >= need_sec_cnt) sec_status = 'satisfied';
            else if (present_sec_any >= need_sec_cnt) sec_status = 'upgrade';

            target_details[p].push({
              attr: 'secondary_pool',
              attr_short: '副(' + sec_names + ')',
              attr_name: '副词条池 (' + sec_names + ')',
              min_tier: this.secondary_min_tier,
              base_min_tier: this.secondary_min_tier,
              min_value: sec_min_v,
              base_min_value: sec_min_v,
              current_tier: best_sec ? best_sec.tier : 0,
              current_value: best_sec ? best_sec.value : 0.0,
              status: sec_status,
              is_secondary: true,
              is_reduced_by_sum: false
            });
          }
        }
      }

      if (this.is_secondary_enabled && is_primary_satisfied && rem_sec_global > 0) {
        var secCandidates = [];
        var alreadyMetMap = {};
        var deltaMap = {};
        PIECES.forEach(function (p, orderIdx) {
          var gear = self.gear_set[p];
          var roomP = Math.max(0, 3 - Object.keys(effective_tiers[p]).length);
          var presentMetP = gear.lines.filter(function (l) {
            return l.attribute && self.secondary_attrs.includes(l.attribute) && !(l.attribute in self.target_counts) && l.tier >= self.secondary_min_tier;
          }).length;
          var presentAnyP = gear.lines.filter(function (l) {
            return l.attribute && self.secondary_attrs.includes(l.attribute) && !(l.attribute in self.target_counts);
          }).length;
          var alreadyMet = Math.min(roomP, presentMetP);
          alreadyMetMap[p] = alreadyMet;
          var delta = Math.max(0, secondary_needed_by_piece[p] - alreadyMet);
          deltaMap[p] = delta;
          if (delta > 0) {
            var hasUnmet = presentAnyP > presentMetP ? 1 : 0;
            var rawTargets = piece_targets[p] || {};
            var hasAssigned = Object.keys(rawTargets).some(function (a) {
              return self.secondary_attrs.includes(a) && !(a in self.target_counts);
            }) ? 1 : 0;
            secCandidates.push({ has_unmet: hasUnmet, has_assigned: hasAssigned, room_p: roomP, order: orderIdx, p: p });
          }
        });

        if (secCandidates.length > 0) {
          secCandidates.sort(function (a, b) {
            return (
              (b.has_unmet - a.has_unmet) ||
              (b.has_assigned - a.has_assigned) ||
              (b.room_p - a.room_p) ||
              (a.order - b.order)
            );
          });
          var remBudget = rem_sec_global;
          for (var ci2 = 0; ci2 < secCandidates.length; ci2++) {
            var cand = secCandidates[ci2];
            var pCand = cand.p;
            var give = Math.min(remBudget, deltaMap[pCand]);
            remBudget -= give;
            var newNeed = alreadyMetMap[pCand] + give;
            if (newNeed !== secondary_needed_by_piece[pCand]) {
              secondary_needed_by_piece[pCand] = newNeed;
              if (newNeed <= 0) {
                target_details[pCand] = target_details[pCand].filter(function (d) { return !d.is_secondary; });
              }
            }
          }
        }
      }

      return [effective_tiers, target_details, secondary_needed_by_piece];
    },

    compute_floor_safe_attrs: function (piece_targets, global_stats) {
      var total_sums = global_stats.total_sums || {};
      var target_sums = global_stats.target_sums || {};
      var satisfied_by_sum = global_stats.satisfied_by_sum || {};
      var floor_safe = { head: new Set(), torso: new Set(), arms: new Set(), legs: new Set() };

      for (var pi = 0; pi < PIECES.length; pi++) {
        var p = PIECES[pi];
        var gear = this.gear_set[p];
        var raw_targets = piece_targets[p] || {};
        var keys = Object.keys(raw_targets);
        for (var ki = 0; ki < keys.length; ki++) {
          var attr = keys[ki];
          if (this.secondary_attrs.includes(attr) && !(attr in this.target_counts)) continue;
          if (!satisfied_by_sum[attr]) continue;
          var t_sum = target_sums[attr] || 0.0;
          var glob_sum = total_sums[attr] || 0.0;
          var curr_val = Number(
            gear.lines.filter(function (l) { return l.attribute === attr; }).reduce(function (s, l) { return s + l.value; }, 0.0).toFixed(2)
          );
          var other_sum = Number((glob_sum - curr_val).toFixed(2));
          var floor_val = (TIER_VALUES[attr] || Array(15).fill(0.0))[0];
          if (other_sum + floor_val >= t_sum - 1e-4) {
            floor_safe[p].add(attr);
          }
        }
      }

      return floor_safe;
    },

    compute_floor_required_tiers: function (piece_targets, global_stats) {
      var total_sums = global_stats.total_sums || {};
      var target_sums = global_stats.target_sums || {};
      var satisfied_by_sum = global_stats.satisfied_by_sum || {};
      var floor_req = { head: {}, torso: {}, arms: {}, legs: {} };

      for (var pi = 0; pi < PIECES.length; pi++) {
        var p = PIECES[pi];
        var gear = this.gear_set[p];
        var raw_targets = piece_targets[p] || {};
        var keys = Object.keys(raw_targets);
        for (var ki = 0; ki < keys.length; ki++) {
          var attr = keys[ki];
          if (this.secondary_attrs.includes(attr) && !(attr in this.target_counts)) continue;
          if (!satisfied_by_sum[attr]) continue;
          var t_sum = target_sums[attr] || 0.0;
          var glob_sum = total_sums[attr] || 0.0;
          var curr_val = Number(
            gear.lines.filter(function (l) { return l.attribute === attr; }).reduce(function (s, l) { return s + l.value; }, 0.0).toFixed(2)
          );
          var other_sum = Number((glob_sum - curr_val).toFixed(2));
          var exact_needed = Math.max(0.0, Number((t_sum - other_sum).toFixed(2)));
          var req_t = exact_needed > 1e-4 ? min_tier_for_value(attr, exact_needed) : 1;
          floor_req[p][attr] = req_t;
        }
      }

      return floor_req;
    },

    _project_global_stats_for_allocation: function (piece_targets, global_stats, baseline_targets) {
      var proj_total_sums = Object.assign({}, global_stats.total_sums || {});
      var target_sums = Object.assign({}, global_stats.target_sums || {});
      var self = this;
      var changed = false;

      for (var pi = 0; pi < PIECES.length; pi++) {
        var p = PIECES[pi];
        var gear = this.gear_set[p];
        var baseP = (baseline_targets && baseline_targets[p]) ? baseline_targets[p] : {};
        var candP = piece_targets[p] || {};
        var candPriSet = new Set(Object.keys(candP).filter(function (a) { return a in self.target_counts; }));
        var basePriSet = new Set(Object.keys(baseP).filter(function (a) { return a in self.target_counts; }));
        var presentAttrsP = new Set();
        gear.lines.forEach(function (l) {
          if (l && l.attribute) presentAttrsP.add(l.attribute);
        });
        var will_change_effects = false;
        candPriSet.forEach(function (a) {
          if (!presentAttrsP.has(a)) will_change_effects = true;
        });
        var is_three_pri = candPriSet.size >= 3;

        for (var li = 0; li < gear.lines.length; li++) {
          var line = gear.lines[li];
          var attr = line && line.attribute;
          if (!attr || !(attr in this.target_counts)) continue;
          if (!candPriSet.has(attr)) {
            var is_relocated = Boolean(baseline_targets) && basePriSet.has(attr);
            if (is_relocated || is_three_pri) {
              var nextVal = Math.max(0.0, (proj_total_sums[attr] || 0.0) - (line.value || 0.0));
              proj_total_sums[attr] = Number(nextVal.toFixed(2));
              changed = true;
            }
          } else if (will_change_effects && li === 0 && line.lock_type !== 'module' && line.tier < 12) {
            var nextVal2 = Math.max(0.0, (proj_total_sums[attr] || 0.0) - (line.value || 0.0));
            proj_total_sums[attr] = Number(nextVal2.toFixed(2));
            changed = true;
          }
        }
      }

      if (!changed) return global_stats;

      var proj_satisfied_by_sum = {};
      var proj_sum_deficits = {};
      var tEntries = Object.entries(target_sums);
      for (var te = 0; te < tEntries.length; te++) {
        var attrK = tEntries[te][0];
        var t_sum = tEntries[te][1];
        var curr = Number((proj_total_sums[attrK] || 0.0).toFixed(2));
        var is_sat = (curr >= t_sum - 1e-4);
        proj_satisfied_by_sum[attrK] = is_sat;
        proj_sum_deficits[attrK] = is_sat ? 0.0 : Math.max(0.0, Number((t_sum - curr).toFixed(2)));
      }

      var proj = Object.assign({}, global_stats);
      proj.total_sums = proj_total_sums;
      proj.satisfied_by_sum = proj_satisfied_by_sum;
      proj.sum_deficits = proj_sum_deficits;
      proj.is_primary_satisfied = Object.keys(proj_satisfied_by_sum).length > 0
        ? Object.values(proj_satisfied_by_sum).every(Boolean)
        : true;
      return proj;
    },

    _allocation_primary_sig: function (piece_targets) {
      var self = this;
      return PIECES.map(function (p) {
        var keys = Object.keys(piece_targets[p] || {}).filter(function (a) { return a in self.target_counts; }).sort();
        return p + ':' + keys.join(',');
      }).join('|');
    },

    _generate_global_allocation_candidates: function (baseline_targets, global_stats, baseline_satisfied_pieces) {
      if (global_stats && global_stats.is_primary_satisfied) return [];
      var self = this;
      var MAX_CANDIDATES = 48;
      var movable_attrs = Object.entries(this.target_counts)
        .filter(function (kv) { return kv[1] >= 1 && kv[1] < 4; })
        .map(function (kv) { return kv[0]; });
      if (movable_attrs.length === 0) return [];

      var baseline_sig = this._allocation_primary_sig(baseline_targets);
      var satSet = baseline_satisfied_pieces instanceof Set
        ? baseline_satisfied_pieces
        : new Set(baseline_satisfied_pieces || []);

      var fixed_pri = {};
      var baseline_sec = {};
      PIECES.forEach(function (p) {
        var baseP = baseline_targets[p] || {};
        fixed_pri[p] = new Set();
        baseline_sec[p] = {};
        Object.entries(baseP).forEach(function (kv) {
          var a = kv[0];
          var t = kv[1];
          if ((a in self.target_counts) && self.target_counts[a] >= 4) {
            fixed_pri[p].add(a);
          } else if (self.secondary_attrs.includes(a) && !(a in self.target_counts)) {
            baseline_sec[p][a] = t;
          }
        });
      });

      var cmpTuple = function (a, b) {
        for (var i = 0; i < Math.min(a.length, b.length); i++) {
          if (a[i] !== b[i]) return a[i] - b[i];
        }
        return a.length - b.length;
      };

      var attr_subset_options = {};
      for (var mi = 0; mi < movable_attrs.length; mi++) {
        var attr = movable_attrs[mi];
        var req_c = this.target_counts[attr];
        var baseline_owners = new Set(PIECES.filter(function (p) { return baseline_targets[p] && (attr in baseline_targets[p]); }));
        var pinned = PIECES.filter(function (p) {
          if (!baseline_targets[p] || !(attr in baseline_targets[p])) return false;
          if (satSet.has(p)) return true;
          var reqT = baseline_targets[p][attr];
          var lines = self.gear_set[p] ? self.gear_set[p].lines : [];
          for (var li = 0; li < lines.length; li++) {
            var ln = lines[li];
            if (ln && ln.attribute === attr && ln.tier >= 12) return true;
          }
          return false;
        });
        if (pinned.length >= req_c) {
          attr_subset_options[attr] = [pinned];
          continue;
        }
        var pinnedSet = new Set(pinned);
        var need_extra = req_c - pinned.length;
        var free_pool = PIECES.filter(function (p) { return !pinnedSet.has(p); });
        var raw_subsets = [];

        var _comb = function (start, cur) {
          if (cur.length === need_extra) {
            var curSet = new Set(cur);
            var chosen = PIECES.filter(function (p) { return pinnedSet.has(p) || curSet.has(p); });
            var overlap = chosen.filter(function (p) { return baseline_owners.has(p); }).length;
            var phys_has = chosen.filter(function (p) {
              return self.gear_set[p].lines.some(function (l) { return l && l.attribute === attr; });
            }).length;
            var open_slot_score = chosen.reduce(function (acc, p) {
              var g = self.gear_set[p];
              return acc + ((g.lines[1] && !g.lines[1].attribute) ? 2 : 0) + ((g.lines[2] && !g.lines[2].attribute) ? 1 : 0);
            }, 0);
            var idxTuple = chosen.map(function (p) { return PIECES.indexOf(p); });
            raw_subsets.push({
              rank: [-overlap, -phys_has, -open_slot_score].concat(idxTuple),
              chosen: chosen
            });
            return;
          }
          for (var i = start; i < free_pool.length; i++) {
            cur.push(free_pool[i]);
            _comb(i + 1, cur);
            cur.pop();
          }
        };
        _comb(0, []);
        raw_subsets.sort(function (a, b) { return cmpTuple(a.rank, b.rank); });
        attr_subset_options[attr] = raw_subsets.map(function (it) { return it.chosen; });
      }

      movable_attrs.sort(function (a, b) {
        var optA = attr_subset_options[a];
        var optB = attr_subset_options[b];
        if (optA.length !== optB.length) return optA.length - optB.length;
        var firstA = optA[0] && optA[0][0] ? PIECES.indexOf(optA[0][0]) : 0;
        var firstB = optB[0] && optB[0][0] ? PIECES.indexOf(optB[0][0]) : 0;
        if (firstA !== firstB) return firstA - firstB;
        return a < b ? -1 : (a > b ? 1 : 0);
      });

      var seen_sigs = new Set([baseline_sig]);
      var candidates = [];
      var loads = {};
      var assigned_sets = {};
      PIECES.forEach(function (p) {
        loads[p] = fixed_pri[p].size;
        assigned_sets[p] = new Set(fixed_pri[p]);
      });

      var _backtrack = function (idx) {
        if (candidates.length >= MAX_CANDIDATES) return;
        if (idx === movable_attrs.length) {
          var sig = PIECES.map(function (p) {
            return p + ':' + Array.from(assigned_sets[p]).sort().join(',');
          }).join('|');
          if (seen_sigs.has(sig)) return;
          seen_sigs.add(sig);

          var alloc = {};
          PIECES.forEach(function (p) {
            var pObj = {};
            Array.from(assigned_sets[p]).sort().forEach(function (a) {
              pObj[a] = self.min_tiers[a] || 11;
            });
            if (self.is_secondary_enabled && Object.keys(pObj).length < 3) {
              var secEntries = Object.entries(baseline_sec[p]);
              for (var si = 0; si < secEntries.length; si++) {
                var secA = secEntries[si][0];
                var secT = secEntries[si][1];
                if (!(secA in pObj) && Object.keys(pObj).length < 3) {
                  pObj[secA] = secT;
                }
              }
            }
            alloc[p] = pObj;
          });
          candidates.push(alloc);
          return;
        }

        var attrK = movable_attrs[idx];
        var subsets = attr_subset_options[attrK];
        for (var si = 0; si < subsets.length; si++) {
          if (candidates.length >= MAX_CANDIDATES) return;
          var sub = subsets[si];
          var full = sub.some(function (p) { return loads[p] >= 3; });
          if (full) continue;
          for (var pi = 0; pi < sub.length; pi++) {
            loads[sub[pi]]++;
            assigned_sets[sub[pi]].add(attrK);
          }
          _backtrack(idx + 1);
          for (var pi2 = 0; pi2 < sub.length; pi2++) {
            assigned_sets[sub[pi2]].delete(attrK);
            loads[sub[pi2]]--;
          }
        }
      };

      _backtrack(0);
      return candidates;
    }
  };

  if (ns.optimizer && ns.optimizer.OverloadOptimizer) {
    Object.assign(ns.optimizer.OverloadOptimizer.prototype, allocatorMethods);
  }

  var allocator = { methods: allocatorMethods };
  ns.allocator = allocator;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = allocator;
  }
})(typeof window !== 'undefined' ? window : globalThis);;

// === Module: shared/core/optimizer.js ===
/**
 * Global 4-Piece OverloadOptimizer & Decision Tree Builder.
 * Merges potential and allocator prototype methods onto OverloadOptimizer.prototype.
 */
(function (global) {
  'use strict';

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  var C = ns.constants || (typeof require === 'function' ? require('./constants.js') : {});
  var PMF = ns.pmf_math || (typeof require === 'function' ? require('./pmf_math.js') : {});
  var Mech = ns.mechanics || (typeof require === 'function' ? require('./mechanics.js') : {});
  var EV = ns.ev_locks || (typeof require === 'function' ? require('./ev_locks.js') : {});
  var Pot = ns.potential || (typeof require === 'function' ? require('./potential.js') : {});
  var Alloc = ns.allocator || (typeof require === 'function' ? require('./allocator.js') : {});

  var convolve_sparse_pmfs = PMF.convolve_sparse_pmfs;
  var pmf_cdf_at = PMF.pmf_cdf_at;
  var pmf_quantile = PMF.pmf_quantile;

  var PIECES = C.PIECES;
  var PIECE_NAMES_CN = C.PIECE_NAMES_CN;
  var ATTRIBUTE_NAMES_CN = C.ATTRIBUTE_NAMES_CN;
  var ATTRIBUTE_SHORT_CN = C.ATTRIBUTE_SHORT_CN;
  var ATTRIBUTE_PRIORITIES = C.ATTRIBUTE_PRIORITIES;
  var TIER_VALUES = C.TIER_VALUES;
  var ASYMMETRIC_BNB_CFG = C.ASYMMETRIC_BNB_CFG || {};
  var LineState = Mech.LineState;
  var GearState = Mech.GearState;
  var SingleGearDPSolver = EV.SingleGearDPSolver;

  /** Coordinates 4-piece overload reroll recommendation, lock selection, and budget breakdown. */
  class OverloadOptimizer {
    constructor(
      gear_set,
      target_counts,
      min_tiers = null,
      lock_mode = 'smart',
      strategy_mode = 'speed',
      secondary_attrs = null,
      secondary_min_tier = 11,
      inventory_modules = null,
      inventory_keys = null,
      protect_high_tier = false
    ) {
      var protectHT = protect_high_tier;
      var targets = target_counts;
      var minT = min_tiers;
      var lockM = lock_mode;
      var stratM = strategy_mode;
      var secAttrs = secondary_attrs;
      var secTier = secondary_min_tier;
      var invMods = inventory_modules;
      var invKeys = inventory_keys;

      if (target_counts && typeof target_counts === 'object' && ('target_counts' in target_counts || 'targets' in target_counts)) {
        targets = target_counts.target_counts || target_counts.targets || {};
        minT = target_counts.min_tiers || {};
        lockM = target_counts.lock_mode || lock_mode;
        stratM = target_counts.strategy_mode || strategy_mode;
        secAttrs = target_counts.secondary_attrs || secondary_attrs;
        secTier = target_counts.secondary_min_tier || secondary_min_tier;
        if (target_counts.inventory) {
          invMods = target_counts.inventory.modules;
          invKeys = target_counts.inventory.keys;
        } else {
          if ('inventory_modules' in target_counts) invMods = target_counts.inventory_modules;
          if ('inventory_keys' in target_counts) invKeys = target_counts.inventory_keys;
        }
        if ('protect_high_tier' in target_counts) protectHT = target_counts.protect_high_tier;
      }

      this.gear_set = {};
      for (var pi = 0; pi < PIECES.length; pi++) {
        var p = PIECES[pi];
        var pData = gear_set && gear_set[p];
        if (pData && typeof pData.clone === 'function') {
          this.gear_set[p] = pData.clone();
        } else if (pData && Array.isArray(pData.lines)) {
          var lines = pData.lines.map(function (ld) {
            return (ld && typeof ld.clone === 'function') ? ld.clone() : LineState.from_dict(ld);
          });
          this.gear_set[p] = new GearState(lines);
        } else {
          this.gear_set[p] = new GearState();
        }
      }

      var rawCounts = {};
      var totalReq = 0;
      var tEntries = Object.entries(targets || {});
      for (var te = 0; te < tEntries.length; te++) {
        var cntNum = parseInt(tEntries[te][1], 10) || 0;
        if (cntNum > 0) {
          rawCounts[tEntries[te][0]] = cntNum;
          totalReq += cntNum;
        }
      }

      this.target_counts = {};
      if (totalReq > 12) {
        var alloc = 0;
        var rEntries = Object.entries(rawCounts);
        for (var re = 0; re < rEntries.length; re++) {
          var avail = Math.max(0, Math.min(rEntries[re][1], 12 - alloc));
          if (avail > 0) {
            this.target_counts[rEntries[re][0]] = avail;
            alloc += avail;
          }
          if (alloc >= 12) break;
        }
      } else {
        this.target_counts = rawCounts;
      }

      this.min_tiers = {};
      if (minT && typeof minT === 'object') {
        var mEntries = Object.entries(minT);
        for (var me = 0; me < mEntries.length; me++) {
          this.min_tiers[mEntries[me][0]] = Math.max(1, Math.min(15, parseInt(mEntries[me][1], 10) || 11));
        }
      }
      var tKeys = Object.keys(this.target_counts);
      for (var tk = 0; tk < tKeys.length; tk++) {
        if (!(tKeys[tk] in this.min_tiers)) this.min_tiers[tKeys[tk]] = 11;
      }
      this.lock_mode = ['smart', 'key', 'module'].includes(lockM) ? lockM : 'smart';
      this.strategy_mode = stratM || 'speed';
      this.inventory_modules = invMods;
      this.inventory_keys = invKeys;
      this.protect_high_tier = Boolean(protectHT);

      var totalPrimary = Object.values(this.target_counts).reduce(function (a, b) { return a + b; }, 0);
      var self = this;
      var cleanSec = (secAttrs || []).filter(function (a) { return a in ATTRIBUTE_NAMES_CN && !(a in self.target_counts); });
      this.secondary_attrs = cleanSec;
      this.secondary_min_tier = Math.max(1, Math.min(15, parseInt(secTier, 10) || 11));
      this.is_secondary_enabled = (totalPrimary < 12 && this.secondary_attrs.length > 0);
      this.secondary_capacity = this.is_secondary_enabled ? Math.max(0, 12 - totalPrimary) : 0;
    }

    _compute_global_p50_p90(global_pmf_pairs, total_ev) {
      if (!global_pmf_pairs || global_pmf_pairs.length === 0) return [0, 0];
      if (global_pmf_pairs.length === 1) {
        var pair0 = global_pmf_pairs[0];
        var pmf0 = pair0.pmf || pair0[0];
        var s0 = parseInt(pair0.shift !== undefined ? pair0.shift : (pair0[1] || 0), 10) || 0;
        var p50_1 = pmf_quantile(pmf0, 0.50, s0);
        var p90_1 = Math.max(p50_1, pmf_quantile(pmf0, 0.90, s0));
        return [p50_1, p90_1];
      }
      var cap = Math.min(3000, Math.max(400, Math.ceil(Number(total_ev || 0.0) * 3.5 + 120)));
      var conv = convolve_sparse_pmfs(global_pmf_pairs, cap);
      var p50 = pmf_quantile(conv.pmf, 0.50, conv.shift);
      var p90 = Math.max(p50, pmf_quantile(conv.pmf, 0.90, conv.shift));
      return [p50, p90];
    }

    _select_sufficient_unmet_subset(unmet_pieces, proj_stats, eff_targets_map, sec_needed_map, piece_actions, piece_lock_maps, pieces_analysis) {
      if (!unmet_pieces || unmet_pieces.length <= 1) return unmet_pieces ? unmet_pieces.slice() : [];
      var self = this;
      var target_sums = proj_stats.target_sums || {};
      var target_attrs = Object.keys(target_sums);
      var n_u = unmet_pieces.length;
      var best_rank = null;
      var best_sub = null;

      var _cmpRank = function (a, b) {
        for (var i = 0; i < Math.min(a.length, b.length); i++) {
          if (a[i] !== b[i]) return a[i] - b[i];
        }
        return a.length - b.length;
      };

      for (var mask = 1; mask < (1 << n_u); mask++) {
        var sub = [];
        for (var bi = 0; bi < n_u; bi++) {
          if ((mask >> bi) & 1) sub.push(unmet_pieces[bi]);
        }
        var subSet = new Set(sub);
        var valid = true;

        for (var ai = 0; ai < target_attrs.length; ai++) {
          var attr = target_attrs[ai];
          var t_sum = target_sums[attr];
          var sim_sum = 0.0;
          for (var qi = 0; qi < PIECES.length; qi++) {
            var q = PIECES[qi];
            var gear_q = self.gear_set[q];
            var curr_v = Number(
              gear_q.lines.filter(function (l) { return l && l.attribute === attr; })
                .reduce(function (s, l) { return s + l.value; }, 0.0).toFixed(2)
            );
            if (!subSet.has(q)) {
              sim_sum += curr_v;
            } else if (attr in eff_targets_map[q]) {
              var t_v = (TIER_VALUES[attr] || Array(15).fill(0.0))[eff_targets_map[q][attr] - 1];
              sim_sum += piece_actions[q] === 'reset_attributes' ? Math.max(curr_v, t_v) : t_v;
            } else if (piece_actions[q] === 'change_effects') {
              var kept_v = 0.0;
              gear_q.lines.forEach(function (l, idx) {
                if (l && l.attribute === attr && (String(idx) in piece_lock_maps[q])) kept_v += l.value;
              });
              sim_sum += Number(kept_v.toFixed(2));
            } else if (piece_actions[q] === 'reset_attributes') {
              var t1_v = (TIER_VALUES[attr] || Array(15).fill(0.0))[0];
              var kept_r = 0.0;
              gear_q.lines.forEach(function (l, idx) {
                if (l && l.attribute === attr) {
                  kept_r += (String(idx) in piece_lock_maps[q]) ? l.value : t1_v;
                }
              });
              sim_sum += Number(kept_r.toFixed(2));
            } else {
              sim_sum += curr_v;
            }
          }
          if (sim_sum < t_sum - 1e-4) {
            valid = false;
            break;
          }
        }

        if (valid && this.is_secondary_enabled) {
          var sim_sec = 0;
          for (var sqi = 0; sqi < PIECES.length; sqi++) {
            var sq = PIECES[sqi];
            var sgear_q = self.gear_set[sq];
            var present_met = self._count_piece_secondary(sgear_q, self.secondary_min_tier);
            if (!subSet.has(sq)) {
              sim_sec += present_met;
            } else if (piece_actions[sq] === 'reset_attributes') {
              sim_sec += Math.max(present_met, sec_needed_map[sq]);
            } else {
              sim_sec += sec_needed_map[sq];
            }
          }
          if (sim_sec < this.secondary_capacity) valid = false;
        }

        if (!valid) continue;
        var sum_mods = sub.reduce(function (s, p) { return s + pieces_analysis[p].plan.expected_modules; }, 0.0);
        var sum_keys = sub.reduce(function (s, p) { return s + pieces_analysis[p].plan.expected_keys; }, 0);
        // B.6 piece-order bias: on exact cost ties, prefer subsets with lower total potential; piece index order remains the final stable tiebreak
        var pot_sum = sub.reduce(function (s, p) { var po = pieces_analysis[p].potential; return s + Number((po && po.score) || 0); }, 0.0);
        var rank_key = [Number(sum_mods.toFixed(4)), sum_keys, sub.length, Number(pot_sum.toFixed(4))].concat(
          sub.map(function (p) { return PIECES.indexOf(p); })
        );
        if (best_rank === null || _cmpRank(rank_key, best_rank) < 0) {
          best_rank = rank_key;
          best_sub = sub;
        }
      }

      return best_sub !== null ? best_sub : unmet_pieces.slice();
    }

    _evaluate_allocation(piece_targets, global_stats, piece_potentials, sec_pool, baseline_targets, override_eff_targets_map) {
      var self = this;
      var proj_stats = this._project_global_stats_for_allocation(piece_targets, global_stats, baseline_targets);
      var effRes = this.compute_effective_piece_targets(piece_targets, proj_stats);
      var eff_targets_map = effRes[0];
      var target_details_map = effRes[1];
      var sec_needed_map = effRes[2];
      if (override_eff_targets_map) {
        for (var ovi = 0; ovi < PIECES.length; ovi++) {
          var pOv = PIECES[ovi];
          var ovMap = override_eff_targets_map[pOv] || eff_targets_map[pOv];
          eff_targets_map[pOv] = Object.assign({}, ovMap);
          var tdList = target_details_map[pOv] || [];
          for (var tdi0 = 0; tdi0 < tdList.length; tdi0++) {
            var td0 = tdList[tdi0];
            if (td0.is_secondary) continue;
            var ak = td0.attr;
            if ((ak in ovMap) && ovMap[ak] !== td0.min_tier) {
              var newT = Number(ovMap[ak]);
              td0.min_tier = newT;
              td0.min_value = TIER_VALUES[ak][newT - 1];
              td0.is_asymmetric_adjusted = true;
              if (td0.current_tier >= newT) td0.status = 'satisfied';
              else if (td0.current_tier > 0) td0.status = 'upgrade';
              else td0.status = 'missing';
            }
          }
        }
      }
      var floor_safe_map = this.compute_floor_safe_attrs(piece_targets, proj_stats);
      var floor_req_map = this.compute_floor_required_tiers(piece_targets, proj_stats);
      var urgencies = this._get_attr_urgencies(proj_stats);

      var pieces_analysis = {};
      var piece_cost_budgets = {};
      var piece_lock_maps = {};
      var piece_actions = {};
      var satisfied_pieces = new Set();
      var pinned_pieces = new Set();
      var unmet_pieces = [];
      var raw_pmf_map = {};

      for (var pi = 0; pi < PIECES.length; pi++) {
        var p = PIECES[pi];
        var gear = this.gear_set[p];
        var targets_for_p = eff_targets_map[p];
        var sec_needed_p = sec_needed_map[p];
        // v1.4.0 smart_pinned: only pin pieces whose assigned primary lines are all
        // permanently locked, already >= required tier, or blue/black (>= T12).
        var pri_assigned = Object.keys(piece_targets[p] || {}).filter(function (a) { return a in self.target_counts; });
        var line_by_attr = {};
        gear.lines.forEach(function (l) {
          if (l && l.attribute) line_by_attr[l.attribute] = l;
        });
        if (pri_assigned.length > 0 && pri_assigned.every(function (a) {
          var ln = line_by_attr[a];
          if (!ln) return false;
          var reqT = (a in targets_for_p) ? targets_for_p[a] : ((piece_targets[p] && piece_targets[p][a]) || 11);
          return ln.lock_type === 'module' || ln.tier >= reqT || ln.tier >= 12;
        })) {
          pinned_pieces.add(p);
        }

        var solver = new SingleGearDPSolver(
          targets_for_p,
          this.lock_mode,
          this.strategy_mode,
          sec_pool,
          sec_needed_p,
          this.secondary_min_tier,
          this.inventory_modules,
          this.inventory_keys,
          urgencies,
          floor_safe_map[p],
          floor_req_map[p],
          this.protect_high_tier
        );
        var plan = solver.get_best_action_for_gear(gear);

        var curr_sat = solver.count_satisfied_targets(gear);
        var target_sat = Object.keys(targets_for_p).length + sec_needed_p;
        var needed_gain = Math.max(0, target_sat - curr_sat);

        var piece_val_gain = 0.0;
        var piece_weighted_val_gain = 0.0;
        for (var tdi = 0; tdi < target_details_map[p].length; tdi++) {
          var td = target_details_map[p][tdi];
          if (td.is_secondary) continue;
          var t_attr = td.attr;
          var t_val = td.min_value;
          var curr_attr_val = td.current_value;
          var glob_def = proj_stats.sum_deficits[t_attr] || 0.0;
          if (glob_def > 0 && t_val > 0) {
            var val_gap = Math.min(glob_def, Math.max(0.0, t_val - curr_attr_val));
            var attr_w = (ATTRIBUTE_PRIORITIES[t_attr] || 50) / 100.0;
            piece_val_gain += val_gap;
            piece_weighted_val_gain += val_gap * attr_w;
          }
        }

        if (needed_gain === 0 && piece_weighted_val_gain > 0.1 && plan.recommended_action !== 'none') {
          needed_gain = 1;
        }

        var eff_cost = plan.next_milestone_modules !== undefined
          ? plan.next_milestone_modules
          : (plan.recommended_action === 'change_effects' ? plan.stage1_modules : plan.stage2_modules);

        var roi = 0.0;
        if (plan.recommended_action === 'reset_attributes' && eff_cost <= 0.0) {
          roi = 0.0;
        } else if (this.strategy_mode === 'ceiling' && piece_weighted_val_gain > 0) {
          roi = piece_weighted_val_gain / Math.max(0.5, eff_cost);
        } else if (needed_gain > 0) {
          roi = needed_gain / Math.max(0.5, eff_cost);
        }

        if (needed_gain > 0 && plan.recommended_action !== 'none') {
          unmet_pieces.push(p);
          if (plan._grad_pmf && plan._grad_pmf.length > 0) {
            raw_pmf_map[p] = { pmf: plan._grad_pmf, shift: plan._grad_shift || 0 };
          }
        }

        delete plan._grad_pmf;
        delete plan._grad_shift;

        if (target_sat === 0) {
          piece_cost_budgets[p] = this._default_piece_budget('no_targets');
        } else if (plan.is_satisfied || (needed_gain === 0 && plan.recommended_action === 'none')) {
          piece_cost_budgets[p] = this._default_piece_budget('satisfied');
          satisfied_pieces.add(p);
          pinned_pieces.add(p);
        } else {
          piece_cost_budgets[p] = plan.cost_budget || this._default_piece_budget('satisfied');
        }

        var p_action = plan.recommended_action || 'none';
        piece_actions[p] = p_action;
        var p_locks = Array.from(plan.lock_indices || []);
        var p_lock_types = Object.assign({}, plan.lock_types || {});
        var allow_unlock_p = new Set(plan.allow_unlock_perm || []);
        if (p_action === 'change_effects') {
          gear.lines.forEach(function (line, idx) {
            if (line && line.lock_type === 'module' && !allow_unlock_p.has(idx)) {
              if (!p_locks.includes(idx) && p_locks.length < 2) {
                p_locks.push(idx);
                p_lock_types[idx] = 'module';
              } else if (p_locks.includes(idx)) {
                p_lock_types[idx] = 'module';
              }
            }
          });
        }
        p_locks.sort(function (a, b) { return a - b; });
        var p_lock_map = {};
        for (var pli = 0; pli < p_locks.length; pli++) {
          var lIdx = p_locks[pli];
          p_lock_map[String(lIdx)] = p_lock_types[lIdx] || 'key';
        }
        piece_lock_maps[p] = p_lock_map;
        var kept_set = new Set(p_locks);
        for (var kti = 0; kti < target_details_map[p].length; kti++) {
          var tdItem = target_details_map[p][kti];
          var is_kept = (tdItem.is_secondary || tdItem.attr === 'secondary_pool')
            ? Array.from(kept_set).some(function (idx) {
                return gear.lines[idx] &&
                  gear.lines[idx].attribute &&
                  self.secondary_attrs.includes(gear.lines[idx].attribute) &&
                  !(gear.lines[idx].attribute in self.target_counts);
              })
            : Array.from(kept_set).some(function (idx) {
                return gear.lines[idx] && gear.lines[idx].attribute === tdItem.attr;
              });
          tdItem.is_unkept = Boolean(
            p_action === 'change_effects' &&
            (tdItem.status === 'upgrade' || tdItem.status === 'satisfied') &&
            !is_kept
          );
        }

        pieces_analysis[p] = {
          piece: p,
          piece_name: PIECE_NAMES_CN[p],
          assigned_targets: targets_for_p,
          target_details: target_details_map[p],
          potential: piece_potentials[p],
          currently_satisfied: curr_sat,
          needed_gain: needed_gain,
          piece_val_gain: Number(piece_val_gain.toFixed(2)),
          piece_weighted_val_gain: Number(piece_weighted_val_gain.toFixed(2)),
          plan: plan,
          roi: roi
        };
      }

      var active_subset = this._select_sufficient_unmet_subset(
        unmet_pieces, proj_stats, eff_targets_map, sec_needed_map,
        piece_actions, piece_lock_maps, pieces_analysis
      );
      var total_rem_mods = active_subset.reduce(function (s, p) { return s + pieces_analysis[p].plan.expected_modules; }, 0.0);
      var total_rem_keys = active_subset.reduce(function (s, p) { return s + pieces_analysis[p].plan.expected_keys; }, 0);
      var global_pmf_pairs = [];
      for (var asi = 0; asi < active_subset.length; asi++) {
        var ap = active_subset[asi];
        if (raw_pmf_map[ap]) global_pmf_pairs.push(raw_pmf_map[ap]);
      }

      return {
        piece_targets: piece_targets,
        eff_targets_map: eff_targets_map,
        sec_needed_map: sec_needed_map,
        floor_safe_map: floor_safe_map,
        floor_req_map: floor_req_map,
        proj_stats: proj_stats,
        target_details_map: target_details_map,
        pieces_analysis: pieces_analysis,
        piece_cost_budgets: piece_cost_budgets,
        piece_lock_maps: piece_lock_maps,
        piece_actions: piece_actions,
        satisfied_pieces: satisfied_pieces,
        pinned_pieces: pinned_pieces,
        total_rem_mods: total_rem_mods,
        total_rem_keys: total_rem_keys,
        global_pmf_pairs: global_pmf_pairs
      };
    }

    _optimize_asymmetric_tiers_bnb(chosen_eval, orig_ev, orig_p90, global_stats, piece_potentials, sec_pool, baseline_targets) {
      var cfg = ASYMMETRIC_BNB_CFG || {};
      var max_rounds = cfg.max_rounds !== undefined ? cfg.max_rounds : 2;
      var max_tier_cap = cfg.max_tier_cap !== undefined ? cfg.max_tier_cap : 14;
      var tier_bump_cap = cfg.tier_bump_cap !== undefined ? cfg.tier_bump_cap : 2;
      var min_ev_abs = cfg.min_ev_saving !== undefined ? cfg.min_ev_saving : 5.0;
      var min_ev_ratio = cfg.min_ev_saving_ratio !== undefined ? cfg.min_ev_saving_ratio : 0.08;

      var piece_targets = chosen_eval.piece_targets;
      var proj_stats = chosen_eval.proj_stats;
      var eff_targets_map = {};
      for (var pi0 = 0; pi0 < PIECES.length; pi0++) {
        eff_targets_map[PIECES[pi0]] = Object.assign({}, chosen_eval.eff_targets_map[PIECES[pi0]]);
      }
      var sec_needed_map = chosen_eval.sec_needed_map;
      var floor_safe_map = chosen_eval.floor_safe_map;
      var floor_req_map = chosen_eval.floor_req_map;
      var urgencies = this._get_attr_urgencies(proj_stats);
      var target_sums = proj_stats.target_sums || {};
      var sum_deficits = proj_stats.sum_deficits || {};
      var total_sums = proj_stats.total_sums || {};

      var deficit_attrs = Object.keys(this.target_counts).filter(function (a) {
        if ((sum_deficits[a] || 0.0) <= 1e-4) return false;
        var cnt = 0;
        for (var i = 0; i < PIECES.length; i++) {
          if (a in eff_targets_map[PIECES[i]]) cnt++;
        }
        return cnt >= 2;
      });
      if (deficit_attrs.length === 0) return null;

      var bnb_ev_cache = {};
      var _bnbCacheKey = function (pName, tMap) {
        var ks = Object.keys(tMap).sort();
        var parts = [];
        for (var ki = 0; ki < ks.length; ki++) parts.push(ks[ki] + ':' + tMap[ks[ki]]);
        return pName + '|' + parts.join(',');
      };
      for (var _pi = 0; _pi < PIECES.length; _pi++) {
        var _p = PIECES[_pi];
        var _pa = chosen_eval.pieces_analysis[_p];
        if (_pa) bnb_ev_cache[_bnbCacheKey(_p, eff_targets_map[_p])] = Number(_pa.plan.expected_modules);
      }

      var any_changed = false;
      for (var rd = 0; rd < max_rounds; rd++) {
        var round_changed = false;
        for (var ai = 0; ai < deficit_attrs.length; ai++) {
          var attr = deficit_attrs[ai];
          var active_pieces = PIECES.filter(function (p) { return attr in eff_targets_map[p]; });
          if (active_pieces.length < 2) continue;
          var base_t = Number(this.min_tiers[attr] || 11);
          var t_vals = TIER_VALUES[attr];

          var active_curr_sum = 0.0;
          var curr_tiers = {};
          for (var api = 0; api < active_pieces.length; api++) {
            var pA = active_pieces[api];
            var gearA = this.gear_set[pA];
            var ct = 0, cv = 0.0;
            for (var li = 0; li < gearA.lines.length; li++) {
              if (gearA.lines[li] && gearA.lines[li].attribute === attr) {
                ct = gearA.lines[li].tier;
                cv = gearA.lines[li].value;
                break;
              }
            }
            curr_tiers[pA] = ct;
            active_curr_sum += cv;
          }

          var fixed_sum = (total_sums[attr] || 0.0) - active_curr_sum;
          var need_sum = Math.max(0.0, (target_sums[attr] || 0.0) - fixed_sum);
          if (need_sum <= 1e-4) continue;

          var cost_tables = {};
          var val_tables = {};
          var tier_ranges = [];
          var orig_cost_attr = 0.0;

          for (var api2 = 0; api2 < active_pieces.length; api2++) {
            var pB = active_pieces[api2];
            var gearB = this.gear_set[pB];
            var ctB = curr_tiers[pB];
            var orig_t = Number(eff_targets_map[pB][attr]);
            var lo_t = Math.max(1, ctB);
            var hi_t = Math.max(lo_t, orig_t, Math.min(max_tier_cap, base_t + tier_bump_cap));
            var c_map = {};
            var v_map = {};
            var keys = [];
            var candTierSet = {};
            candTierSet[lo_t] = true;
            candTierSet[Math.max(lo_t, orig_t)] = true;
            for (var _t = Math.max(lo_t, orig_t - 3); _t <= hi_t; _t++) candTierSet[_t] = true;
            var candTiers = Object.keys(candTierSet).map(Number).sort(function (a, b) { return a - b; });
            for (var cti = 0; cti < candTiers.length; cti++) {
              var t = candTiers[cti];
              var tmp_targets = Object.assign({}, eff_targets_map[pB]);
              tmp_targets[attr] = t;
              var ckey = _bnbCacheKey(pB, tmp_targets);
              if (ckey in bnb_ev_cache) {
                c_map[t] = bnb_ev_cache[ckey];
              } else {
                var solver = new SingleGearDPSolver(
                  tmp_targets, this.lock_mode, this.strategy_mode,
                  sec_pool, sec_needed_map[pB], this.secondary_min_tier,
                  this.inventory_modules, this.inventory_keys,
                  urgencies, floor_safe_map[pB], floor_req_map[pB],
                  this.protect_high_tier
                );
                var plan = solver.get_best_action_for_gear(gearB, true);
                var evVal = Number(plan.expected_modules);
                bnb_ev_cache[ckey] = evVal;
                c_map[t] = evVal;
              }
              v_map[t] = Number(t_vals[Math.max(t, ctB) - 1]);
              keys.push(t);
            }
            cost_tables[pB] = c_map;
            val_tables[pB] = v_map;
            orig_cost_attr += (c_map[Math.max(lo_t, orig_t)] || 0.0);
            keys.sort(function (x, y) { return (c_map[x] - c_map[y]) || (x - y); });
            tier_ranges.push(keys);
          }

          var m = active_pieces.length;
          var suf_max_val = new Array(m + 1).fill(0.0);
          var suf_min_cost = new Array(m + 1).fill(0.0);
          for (var si = m - 1; si >= 0; si--) {
            var pS = active_pieces[si];
            var maxV = 0.0, minC = Infinity;
            var ks = tier_ranges[si];
            for (var ki = 0; ki < ks.length; ki++) {
              var tk = ks[ki];
              if (val_tables[pS][tk] > maxV) maxV = val_tables[pS][tk];
              if (cost_tables[pS][tk] < minC) minC = cost_tables[pS][tk];
            }
            suf_max_val[si] = suf_max_val[si + 1] + maxV;
            suf_min_cost[si] = suf_min_cost[si + 1] + minC;
          }

          var best_cost = orig_cost_attr;
          var best_assign = null;
          var cur_assign = new Array(m).fill(0);

          var _dfs = function (idx, cur_c, rem_v) {
            if (rem_v > suf_max_val[idx] + 1e-4) return;
            if (cur_c + suf_min_cost[idx] >= best_cost - 1e-6) return;
            if (idx === m) {
              if (rem_v <= 1e-4 && cur_c < best_cost - 1e-6) {
                best_cost = cur_c;
                best_assign = cur_assign.slice();
              }
              return;
            }
            var pI = active_pieces[idx];
            var cM = cost_tables[pI];
            var vM = val_tables[pI];
            var nxtMin = suf_min_cost[idx + 1];
            var tr = tier_ranges[idx];
            for (var ti = 0; ti < tr.length; ti++) {
              var tCand = tr[ti];
              var tc = cM[tCand];
              if (cur_c + tc + nxtMin >= best_cost - 1e-6) break;
              cur_assign[idx] = tCand;
              _dfs(idx + 1, cur_c + tc, Math.max(0.0, rem_v - vM[tCand]));
            }
          };

          _dfs(0, 0.0, need_sum);
          if (best_assign && (orig_cost_attr - best_cost) >= Math.max(min_ev_abs, orig_cost_attr * min_ev_ratio)) {
            for (var bi = 0; bi < m; bi++) {
              var pU = active_pieces[bi];
              if (eff_targets_map[pU][attr] !== best_assign[bi]) {
                eff_targets_map[pU][attr] = best_assign[bi];
                round_changed = true;
                any_changed = true;
              }
            }
          }
        }
        if (!round_changed) break;
      }

      if (!any_changed) return null;

      var cand_eval = this._evaluate_allocation(
        piece_targets, global_stats, piece_potentials, sec_pool,
        baseline_targets, eff_targets_map
      );
      var cand_ev = Number(cand_eval.total_rem_mods.toFixed(1));
      var ev_saving = Number((orig_ev - cand_ev).toFixed(1));
      if (ev_saving < Math.max(min_ev_abs, orig_ev * min_ev_ratio)) return null;
      var candQ = this._compute_global_p50_p90(cand_eval.global_pmf_pairs, cand_ev);
      var cand_p50 = candQ[0], cand_p90 = candQ[1];
      if (cand_p90 > orig_p90) return null;
      return { eval: cand_eval, ev: cand_ev, p50: cand_p50, p90: cand_p90 };
    }

    compute_next_best_action() {
      var self = this;
      var global_stats = this.get_global_stats();
      var piece_potentials = this.compute_piece_potentials(global_stats);
      var ceiling_analysis = this.compute_ceiling_analysis(global_stats, piece_potentials);

      if (Object.keys(this.target_counts).length === 0) {
        return {
          status: 'no_targets',
          recommended_piece: null,
          recommended_piece_name: '请先设定目标',
          action_type: 'none',
          action_name: '未设置主目标词条',
          locks: [],
          unlocks: [],
          recommended_lock_map: {},
          recommended_lock_details: [],
          piece_lock_maps: { head: {}, torso: {}, arms: {}, legs: {} },
          piece_actions: { head: 'none', torso: 'none', arms: 'none', legs: 'none' },
          recommended_targets: [],
          piece_targets_details: { head: [], torso: [], arms: [], legs: [] },
          piece_potentials: piece_potentials,
          piece_cost_budgets: {
            head: this._default_piece_budget('no_targets'),
            torso: this._default_piece_budget('no_targets'),
            arms: this._default_piece_budget('no_targets'),
            legs: this._default_piece_budget('no_targets')
          },
          speed_endgame_warning: this._compute_speed_endgame_warning(false),
          cost_per_roll: 0,
          key_cost_per_roll: 0,
          perm_module_lock_cost: 0,
          stage1_modules: 0.0,
          stage1_keys: 0,
          stage2_modules: 0.0,
          stage2_keys: 0,
          expected_modules: 0.0,
          expected_keys: 0,
          short_term_modules: 0.0,
          short_term_p90_modules: 0,
          short_term_p95_modules: 0,
          graduation_p90_modules: 0,
          graduation_p95_modules: 0,
          piece_exact_cdf_prob: 1.0,
          total_remaining_modules: 0.0,
          total_remaining_keys: 0,
          total_remaining_p50_modules: 0,
          total_remaining_p90_modules: 0,
          global_reallocation: { active: false, moves: [], summary: '' },
          formula_modules: '0.0 + 0.0 = 0.0',
          formula_keys: '0 + 0 = 0',
          lock_mode: this.lock_mode,
          strategy_mode: this.strategy_mode,
          rationale: '请先在【洗练目标】区域选择一个或多个主词条与条数，系统将立即为您推演最优路径。',
          decision_tree: [],
          s2_policy_hints: null,
          high_tier_discard: null,
          protect_high_tier: this.protect_high_tier,
          global_stats: global_stats,
          ceiling_analysis: ceiling_analysis,
          pieces_analysis: {}
        };
      }

      if (global_stats.is_all_satisfied) {
        return {
          status: 'completed',
          recommended_piece: null,
          recommended_piece_name: '全部位已达标',
          action_type: 'none',
          action_name: '已完成全部目标',
          locks: [],
          unlocks: [],
          recommended_lock_map: {},
          recommended_lock_details: [],
          piece_lock_maps: { head: {}, torso: {}, arms: {}, legs: {} },
          piece_actions: { head: 'none', torso: 'none', arms: 'none', legs: 'none' },
          recommended_targets: [],
          piece_targets_details: { head: [], torso: [], arms: [], legs: [] },
          piece_potentials: piece_potentials,
          piece_cost_budgets: {
            head: this._default_piece_budget('satisfied'),
            torso: this._default_piece_budget('satisfied'),
            arms: this._default_piece_budget('satisfied'),
            legs: this._default_piece_budget('satisfied')
          },
          speed_endgame_warning: this._compute_speed_endgame_warning(true),
          cost_per_roll: 0,
          key_cost_per_roll: 0,
          perm_module_lock_cost: 0,
          stage1_modules: 0.0,
          stage1_keys: 0,
          stage2_modules: 0.0,
          stage2_keys: 0,
          expected_modules: 0.0,
          expected_keys: 0,
          short_term_modules: 0.0,
          short_term_p90_modules: 0,
          short_term_p95_modules: 0,
          graduation_p90_modules: 0,
          graduation_p95_modules: 0,
          piece_exact_cdf_prob: 1.0,
          total_remaining_modules: 0.0,
          total_remaining_keys: 0,
          total_remaining_p50_modules: 0,
          total_remaining_p90_modules: 0,
          global_reallocation: { active: false, moves: [], summary: '' },
          formula_modules: '0.0 + 0.0 = 0.0',
          formula_keys: '0 + 0 = 0',
          lock_mode: this.lock_mode,
          strategy_mode: this.strategy_mode,
          rationale: '恭喜！您设定的所有装备词条目标均已全部达成，无需继续消耗模块与钥匙。',
          decision_tree: [],
          s2_policy_hints: null,
          high_tier_discard: null,
          protect_high_tier: this.protect_high_tier,
          global_stats: global_stats,
          ceiling_analysis: ceiling_analysis,
          pieces_analysis: {}
        };
      }

      var sec_pool = this.is_secondary_enabled ? this.secondary_attrs : [];
      var baseline_targets = this.allocate_targets_to_pieces(global_stats);
      var baseline_eval = this._evaluate_allocation(baseline_targets, global_stats, piece_potentials, sec_pool);
      var baseline_ev = Number(baseline_eval.total_rem_mods.toFixed(1));
      var baseline_keys = Math.round(baseline_eval.total_rem_keys);
      var baseQ = this._compute_global_p50_p90(baseline_eval.global_pmf_pairs, baseline_ev);
      var baseline_p50 = baseQ[0];
      var baseline_p90 = baseQ[1];

      var chosen_eval = baseline_eval;
      var chosen_ev = baseline_ev;
      var chosen_p50 = baseline_p50;
      var chosen_p90 = baseline_p90;
      var global_reallocation = { active: false, moves: [], summary: '' };

      var candidates = this._generate_global_allocation_candidates(baseline_targets, global_stats, baseline_eval.pinned_pieces);
      if (candidates.length > 0) {
        var best_cand = null;
        for (var ci = 0; ci < candidates.length; ci++) {
          var cand_targets = candidates[ci];
          var cand_sig = this._allocation_primary_sig(cand_targets);
          var cand_eval = this._evaluate_allocation(cand_targets, global_stats, piece_potentials, sec_pool, baseline_targets);
          var cand_ev = Number(cand_eval.total_rem_mods.toFixed(1));
          var cand_keys = Math.round(cand_eval.total_rem_keys);
          var ev_saving = Number((baseline_ev - cand_ev).toFixed(1));
          if (ev_saving < 3.0) continue;
          if (this.lock_mode === 'key' && cand_keys > baseline_keys && ev_saving < 5.0) continue;
          var candQ = this._compute_global_p50_p90(cand_eval.global_pmf_pairs, cand_ev);
          var cand_p50 = candQ[0];
          var cand_p90 = candQ[1];
          if (cand_p90 > baseline_p90) continue;
          var p90_saving = baseline_p90 - cand_p90;
          if (!(ev_saving >= Math.min(10.0, Math.max(5.0, baseline_ev * 0.06)) || (ev_saving >= 3.0 && p90_saving >= 20))) continue;

          var isBetter = false;
          if (!best_cand) {
            isBetter = true;
          } else if (cand_ev !== best_cand.ev) {
            isBetter = cand_ev < best_cand.ev;
          } else if (cand_p90 !== best_cand.p90) {
            isBetter = cand_p90 < best_cand.p90;
          } else if (cand_keys !== best_cand.keys) {
            isBetter = cand_keys < best_cand.keys;
          } else {
            isBetter = cand_sig < best_cand.sig;
          }
          if (isBetter) {
            best_cand = {
              eval: cand_eval,
              ev: cand_ev,
              p50: cand_p50,
              p90: cand_p90,
              keys: cand_keys,
              sig: cand_sig,
              ev_saving: ev_saving,
              p90_saving: p90_saving
            };
          }
        }

        if (best_cand) {
          chosen_eval = best_cand.eval;
          chosen_ev = best_cand.ev;
          chosen_p50 = best_cand.p50;
          chosen_p90 = best_cand.p90;
          var chosen_targets = chosen_eval.piece_targets;
          var moves = [];
          var tKeysList = Object.keys(this.target_counts);
          for (var tki = 0; tki < tKeysList.length; tki++) {
            var attrM = tKeysList[tki];
            var from_ps = PIECES.filter(function (p) { return (attrM in (baseline_targets[p] || {})) && !(attrM in (chosen_targets[p] || {})); });
            var to_ps = PIECES.filter(function (p) { return !(attrM in (baseline_targets[p] || {})) && (attrM in (chosen_targets[p] || {})); });
            var pairLen = Math.min(from_ps.length, to_ps.length);
            for (var pmi = 0; pmi < pairLen; pmi++) {
              moves.push({
                attr: attrM,
                attr_short: ATTRIBUTE_SHORT_CN[attrM] || attrM,
                from_piece: from_ps[pmi],
                from_piece_name: PIECE_NAMES_CN[from_ps[pmi]],
                to_piece: to_ps[pmi],
                to_piece_name: PIECE_NAMES_CN[to_ps[pmi]]
              });
            }
          }
          var moveStr = moves.map(function (m) {
            return '将【' + m.attr_short + '】从' + m.from_piece_name + '挪至' + m.to_piece_name;
          }).join('、');
          var summaryStr = moveStr
            ? (moveStr + '，全套总期望省 ~' + best_cand.ev_saving + ' 石' + (best_cand.p90_saving > 0 ? ('（P90 降 ' + best_cand.p90_saving + ' 石：' + baseline_p90 + '→' + chosen_p90 + ' 石）') : ''))
            : ('全套重分配总期望省 ~' + best_cand.ev_saving + ' 石');
          global_reallocation = {
            active: true,
            ev_saving: best_cand.ev_saving,
            p90_saving: best_cand.p90_saving,
            baseline_ev: baseline_ev,
            optimized_ev: chosen_ev,
            baseline_p90: baseline_p90,
            optimized_p90: chosen_p90,
            moves: moves,
            summary: summaryStr
          };
        }
      }

      // v1.4.0 Lightweight Per-Attribute Alternating Branch & Bound for Asymmetric Tier Allocation
      var bnbEnabledModes = (ASYMMETRIC_BNB_CFG && ASYMMETRIC_BNB_CFG.enabled_modes) || ['speed'];
      if (bnbEnabledModes.indexOf(this.strategy_mode) !== -1) {
        var bnbRes = this._optimize_asymmetric_tiers_bnb(
          chosen_eval, chosen_ev, chosen_p90, global_stats, piece_potentials, sec_pool,
          global_reallocation.active ? baseline_targets : null
        );
        if (bnbRes) {
          chosen_eval = bnbRes.eval;
          chosen_ev = bnbRes.ev;
          chosen_p50 = bnbRes.p50;
          chosen_p90 = bnbRes.p90;
        }
      }

      var pieces_analysis = chosen_eval.pieces_analysis;
      var piece_cost_budgets = chosen_eval.piece_cost_budgets;
      var piece_lock_maps = chosen_eval.piece_lock_maps;
      var piece_actions = chosen_eval.piece_actions;
      var target_details_map = chosen_eval.target_details_map;
      var total_rem_mods = chosen_eval.total_rem_mods;
      var total_rem_keys = chosen_eval.total_rem_keys;
      var global_pmf_pairs = chosen_eval.global_pmf_pairs;

      var chosen_proj_stats = chosen_eval.proj_stats || global_stats;
      var pieces_with_sub2_satisfied = PIECES.filter(function (p) {
        return pieces_analysis[p].currently_satisfied < Math.min(2, Object.keys(pieces_analysis[p].assigned_targets).length);
      });

      var best_p = null;
      var best_score = -9999.0;

      for (var bi = 0; bi < PIECES.length; bi++) {
        var bp = PIECES[bi];
        var analysis = pieces_analysis[bp];
        if (
          analysis.needed_gain === 0 ||
          analysis.plan.recommended_action === 'none' ||
          (analysis.plan.recommended_action === 'reset_attributes' && analysis.plan.expected_modules <= 0.0)
        ) continue;

        var bPlan = analysis.plan;
        var bGear = this.gear_set[bp];

        var present_target_count = bGear.lines.filter(function (l) {
          return l.attribute && l.attribute in self.target_counts;
        }).length;
        var is_blank_piece = (present_target_count === 0);
        var blank_pieces_exist = PIECES.some(function (other_p) {
          return other_p !== bp && self.gear_set[other_p].lines.filter(function (l) {
            return l.attribute && l.attribute in self.target_counts;
          }).length === 0;
        });

        var washes_away_target = false;
        var washes_away_satisfied_attr = false;
        var washes_away_secondary_attr = false;
        if (bPlan.recommended_action === 'change_effects') {
          bGear.lines.forEach(function (line, l_idx) {
            if (line.attribute && line.attribute in self.target_counts) {
              if (!bPlan.lock_indices.includes(l_idx)) {
                washes_away_target = true;
                if (chosen_proj_stats.satisfied_by_sum[line.attribute]) {
                  var t_sum = (chosen_proj_stats.target_sums || {})[line.attribute] || 0.0;
                  var glob_total = (chosen_proj_stats.total_sums || {})[line.attribute] || 0.0;
                  if ((glob_total - line.value) < t_sum - 1e-4) {
                    washes_away_satisfied_attr = true;
                  }
                }
              }
            } else if (line.attribute && self.is_secondary_enabled && self.secondary_attrs.includes(line.attribute)) {
              if (line.tier >= self.secondary_min_tier && !bPlan.lock_indices.includes(l_idx)) {
                washes_away_secondary_attr = true;
              }
            }
          });
        }

        var needed_primary_on_p = Object.keys(analysis.assigned_targets).filter(function (a) {
          return (a in self.target_counts) && !bGear.lines.some(function (l) { return l.attribute === a; });
        }).length;

        var score;
        if (bPlan.recommended_action === 'reset_attributes') {
          var mode_bonus = this.strategy_mode === 'speed' ? 35.0 : 40.0;
          score = analysis.roi * 100.0 + mode_bonus + analysis.piece_val_gain * 0.5;
        } else if (this.strategy_mode === 'speed') {
          score = analysis.roi * 100.0;
          var is_two_lock_fishing = (
            bPlan.recommended_action === 'change_effects' &&
            bPlan.lock_indices.length === 2 &&
            !bPlan.lock_indices.includes(2)
          );
          if (is_two_lock_fishing && pieces_with_sub2_satisfied.some(function (op) { return op !== bp; })) score -= 500.0;
          if (bPlan.lock_indices.includes(2)) score += 50.0;
          else if (bPlan.lock_indices.includes(1)) score += 35.0;

          if (bPlan.lock_indices.includes(2) && this.is_secondary_enabled) {
            if (this.secondary_attrs.includes(bGear.lines[2].attribute)) score += 35.0;
          }
          if (
            bPlan.lock_indices.includes(1) &&
            this.secondary_attrs.includes(bGear.lines[1].attribute) &&
            !bPlan.lock_indices.includes(2) &&
            needed_primary_on_p > 0
          ) {
            score -= 250.0;
          }
          if (is_blank_piece) score += 80.0;
          else if (bPlan.recommended_action === 'change_effects' && bPlan.lock_indices.length === 0) score += 10.0;
        } else {
          score = analysis.roi * 50.0;
          if (bPlan.lock_indices.includes(2)) score += 80.0;
          if (bPlan.lock_indices.includes(1)) score += 45.0;
          if (bPlan.lock_indices.includes(0) && !bPlan.lock_indices.includes(2)) score -= 60.0;
          if ('elemental_damage' in analysis.assigned_targets && !bGear.lines.some(function (l) { return l.attribute === 'elemental_damage'; })) score += 40.0;
          else if ('atk' in analysis.assigned_targets && !bGear.lines.some(function (l) { return l.attribute === 'atk'; })) score += 20.0;
          if (is_blank_piece) score += 60.0;

          var is_two_lock_fishing_c = (
            bPlan.recommended_action === 'change_effects' &&
            bPlan.lock_indices.length === 2 &&
            !bPlan.lock_indices.includes(2)
          );
          if (is_two_lock_fishing_c && pieces_with_sub2_satisfied.some(function (op) { return op !== bp; })) score -= 600.0;
        }

        if (washes_away_satisfied_attr) score -= 1000.0;
        if (washes_away_target && blank_pieces_exist) score -= 500.0;
        if (washes_away_secondary_attr && blank_pieces_exist) score -= 300.0;

        if (score > best_score) {
          best_score = score;
          best_p = bp;
        }
      }

      if (!best_p) {
        best_p = PIECES.find(function (p) { return pieces_analysis[p].needed_gain > 0; }) || PIECES[0];
      }

      var best_analysis = pieces_analysis[best_p];
      var best_plan = best_analysis.plan;
      var chosen_gear = this.gear_set[best_p];

      var recommended_locks = best_plan.lock_indices.slice();
      var lock_types_raw = Object.assign({}, best_plan.lock_types || {});
      var lock_details_raw = Object.assign({}, best_plan.lock_details || {});

      var best_allow_unlock = new Set(best_plan.allow_unlock_perm || []);
      if (best_plan.recommended_action === 'change_effects') {
        chosen_gear.lines.forEach(function (line, idx) {
          if (line.lock_type === 'module' && !best_allow_unlock.has(idx)) {
            if (!recommended_locks.includes(idx) && recommended_locks.length < 2) {
              recommended_locks.push(idx);
              lock_types_raw[idx] = 'module';
              if (!(idx in lock_details_raw)) {
                lock_details_raw[idx] = {
                  lock_type: 'module',
                  existing_perm: true,
                  lock_pos: recommended_locks.length,
                  perm_module_fee: 0,
                  key_per_roll: 0,
                  n_hold: 0.0,
                  reason: '已有永久锁 (0新增成本)'
                };
              }
            } else if (recommended_locks.includes(idx)) {
              lock_types_raw[idx] = 'module';
              if (!(idx in lock_details_raw)) {
                lock_details_raw[idx] = {
                  lock_type: 'module',
                  existing_perm: true,
                  lock_pos: recommended_locks.length,
                  perm_module_fee: 0,
                  key_per_roll: 0,
                  n_hold: 0.0,
                  reason: '已有永久锁 (0新增成本)'
                };
              }
            }
          }
        });
      }
      recommended_locks.sort(function (a, b) { return a - b; });

      var recommended_unlocks = [];
      chosen_gear.lines.forEach(function (line, idx) {
        var isLocked = Boolean(line.is_locked || (line.lock_type && line.lock_type !== 'none'));
        if (
          !recommended_locks.includes(idx) &&
          isLocked &&
          (line.lock_type !== 'module' || best_plan.recommended_action === 'reset_attributes' || best_allow_unlock.has(idx))
        ) {
          recommended_unlocks.push(idx);
        }
      });

      var recommended_lock_map = {};
      var recommended_lock_details = [];
      for (var rli = 0; rli < recommended_locks.length; rli++) {
        var idxL = recommended_locks[rli];
        var lineL = chosen_gear.lines[idxL];
        var infoL = lock_details_raw[idxL] || {};
        var ltype = infoL.lock_type || lock_types_raw[idxL] || 'key';
        recommended_lock_map[String(idxL)] = ltype;
        recommended_lock_details.push({
          slot: idxL,
          attr: lineL.attribute,
          attr_short: ATTRIBUTE_SHORT_CN[lineL.attribute] || lineL.attribute || '空槽',
          tier: lineL.tier,
          lock_type: ltype,
          existing_perm: Boolean(infoL.existing_perm),
          perm_module_fee: infoL.perm_module_fee || 0,
          key_per_roll: infoL.key_per_roll || 0,
          n_hold: infoL.n_hold || 0.0,
          reason: infoL.reason || ''
        });
      }

      var action_name = best_plan.recommended_action === 'change_effects'
        ? '【变更效果】(Change Effects)'
        : (best_plan.recommended_action === 'reset_attributes' ? '【重新设置数值】(Reset Attributes)' : '暂无可执行操作');
      var cost_per_roll = best_plan.cost_per_roll;
      var key_cost_per_roll = best_plan.key_cost_per_roll || 0;
      var module_perm_fee = best_plan.perm_module_lock_cost || 0;

      var mode_title = this.strategy_mode === 'speed' ? '**速成达标**' : '**极限上限**';
      var action_short = best_plan.recommended_action === 'change_effects' ? '变更效果' : '重设数值';
      var rationale_lines = [
        mode_title + '：当前最推荐洗练【' + PIECE_NAMES_CN[best_p] + '】执行 **' + action_short + '**。'
      ];

      if (global_reallocation && global_reallocation.active && global_reallocation.summary) {
        rationale_lines.push('**全局跨件改派**：' + global_reallocation.summary + '。');
      }

      if (global_stats.is_primary_satisfied && !global_stats.is_all_satisfied) {
        rationale_lines.push('**副词条补充阶段**：主词条总和已全部达成！正在为【' + PIECE_NAMES_CN[best_p] + '】补充副词条冲刺 12 词条。');
      }

      if (best_plan.recommended_action === 'reset_attributes') {
        rationale_lines.push('**直接洗数值**：该件目标词条已齐，重设数值不重阶且无洗掉词条风险。');
        var modUnlocks = recommended_unlocks.filter(function (u) { return chosen_gear.lines[u] && chosen_gear.lines[u].lock_type === 'module'; });
        if (modUnlocks.length > 0) {
          var uDescs = modUnlocks.map(function (u) {
            var l = chosen_gear.lines[u];
            return (u + 1) + '槽 ' + (ATTRIBUTE_SHORT_CN[l.attribute] || l.attribute || '') + 'T' + l.tier;
          });
          rationale_lines.push('**需先解除未达标模块锁**：' + uDescs.join('、') + ' 尚未达标，请先解除锁定后再重设数值。');
        }
        if (recommended_lock_details.length > 0) {
          var descsR = recommended_lock_details.map(function (ld) {
            return (ld.slot + 1) + '槽 ' + ld.attr_short + 'T' + ld.tier + ' ➔ ' + (ld.lock_type === 'module' ? '模块锁' : '钥匙锁') + ' (' + ld.reason + ')';
          });
          rationale_lines.push('**EV 混锁建议**：' + descsR.join('；') + '。');
        }
        var recLockSetR = new Set(recommended_lock_details.map(function (ld) { return ld.slot; }));
        var lowMetUnlocked = [];
        chosen_gear.lines.forEach(function (line, idx) {
          if (
            !recLockSetR.has(idx) &&
            line.lock_type !== 'module' &&
            (line.attribute in best_analysis.assigned_targets) &&
            line.tier >= best_analysis.assigned_targets[line.attribute] &&
            line.tier < 11
          ) {
            lowMetUnlocked.push((idx + 1) + '槽 ' + (ATTRIBUTE_SHORT_CN[line.attribute] || line.attribute || '') + 'T' + line.tier);
          }
        });
        if (lowMetUnlocked.length > 0) {
          rationale_lines.push('**低阶已达标槽不锁**：' + lowMetUnlocked.join('、') + ' 虽已满足当前总和/门槛，但锁住会拉高每抽耗石；不锁顺带重随可显著省石并顺手拉高阶数。');
        }
      } else {
        var modUnlocksCe = recommended_unlocks.filter(function (u) { return chosen_gear.lines[u] && chosen_gear.lines[u].lock_type === 'module'; });
        if (recommended_lock_details.length > 0) {
          var descsC = recommended_lock_details.map(function (ld) {
            return (ld.slot + 1) + '槽 ' + ld.attr_short + 'T' + ld.tier + ' ➔ ' + (ld.lock_type === 'module' ? '模块锁' : '钥匙锁') + ' (' + ld.reason + ')';
          });
          rationale_lines.push('**智能锁位分配**：' + descsC.join('；') + '。');
          if (modUnlocksCe.length > 0) {
            var uDescsCe2 = modUnlocksCe.map(function (u) {
              var l = chosen_gear.lines[u];
              return (u + 1) + '槽 ' + (ATTRIBUTE_SHORT_CN[l.attribute] || l.attribute || '') + 'T' + l.tier;
            });
            rationale_lines.push('**建议先解除多余前/中槽模块锁**：' + uDescsCe2.join('、') + '，仅保留高价值锁定槽以降低 3 槽(30%)卡槽成本与长尾风险。');
          }
        } else {
          if (modUnlocksCe.length > 0) {
            var uDescsCe = modUnlocksCe.map(function (u) {
              var l = chosen_gear.lines[u];
              return (u + 1) + '槽 ' + (ATTRIBUTE_SHORT_CN[l.attribute] || l.attribute || '') + 'T' + l.tier;
            });
            rationale_lines.push('**建议解锁前/中槽模块锁改0锁重洗**：' + uDescsCe.join('、') + ' 在 3 词条目标下锁住会严重压低 3 槽(30%)出货率并抬高总耗石，建议先解除模块锁，以 0 锁(1石/抽)优先赌 3 槽出货后再锁。');
          }
          rationale_lines.push('**0 锁直接洗**：仅 1 石/抽，利用 2/3 槽稀缺位置出高价值词条再锁。');
          if ((chosen_gear.lines[0].attribute in best_analysis.assigned_targets) && chosen_gear.lines[0].tier < 12) {
            var s1_attr = ATTRIBUTE_SHORT_CN[chosen_gear.lines[0].attribute] || '';
            var s1_t = chosen_gear.lines[0].tier;
            rationale_lines.push('**1 槽白字不锁**：1 槽【' + s1_attr + ' T' + s1_t + '】100% 必出，白字不值得浪费锁资源。');
          }
        }
      }

      var best_budget = piece_cost_budgets[best_p] || this._default_piece_budget('satisfied');
      var grad_p90 = best_budget.graduation.p90_modules;
      var grad_p95 = best_budget.graduation.p95_modules;
      var short_mods = best_budget.short_term.expected_modules;
      var short_p90 = best_budget.short_term.p90_modules;
      var short_p95 = best_budget.short_term.p95_modules;
      var speed_warning = this._compute_speed_endgame_warning(false);
      var global_exact_cdf_prob = 1.0;
      if (this.inventory_modules !== null && this.inventory_modules !== undefined && global_pmf_pairs.length > 0 && convolve_sparse_pmfs) {
        var total_shift = 0;
        for (var gsi = 0; gsi < global_pmf_pairs.length; gsi++) total_shift += (global_pmf_pairs[gsi].shift | 0);
        var rem_budget = Math.floor(Number(this.inventory_modules)) - total_shift;
        if (rem_budget < 0) {
          global_exact_cdf_prob = 0.0;
        } else {
          var conv = convolve_sparse_pmfs(global_pmf_pairs, Math.min(4000, rem_budget));
          global_exact_cdf_prob = pmf_cdf_at(conv.pmf, this.inventory_modules, conv.shift);
        }
      }

      if (speed_warning.active) {
        rationale_lines.push('**后期路线风险提醒**：' + speed_warning.reason);
      }

      if (best_plan.expected_keys > 0) {
        rationale_lines.push(
          '**花费拆解**：洗词条阶段 **~' + Number(best_plan.stage1_modules).toFixed(1) + ' 颗石头** (' + best_plan.stage1_keys + ' 把钥匙) + 单独洗数值阶段 **~' + Number(best_plan.stage2_modules).toFixed(1) + ' 颗石头** (' + best_plan.stage2_keys + ' 把钥匙) = 总计 **~' + Number(best_plan.expected_modules).toFixed(1) + ' 颗石头** (' + best_plan.expected_keys + ' 把钥匙)（90% 概率 ≤' + grad_p90 + ' 石 / 95% ≤' + grad_p95 + ' 石）。'
        );
      } else {
        rationale_lines.push(
          '**花费拆解**：洗词条阶段 **~' + Number(best_plan.stage1_modules).toFixed(1) + ' 颗石头** + 单独洗数值阶段 **~' + Number(best_plan.stage2_modules).toFixed(1) + ' 颗石头** = 总计 **~' + Number(best_plan.expected_modules).toFixed(1) + ' 颗石头**（90% 概率 ≤' + grad_p90 + ' 石 / 95% ≤' + grad_p95 + ' 石）。'
        );
      }

      var s2_hints = best_plan.recommended_action === 'reset_attributes' ? (best_plan.s2_policy_hints || null) : null;
      var high_tier_discard = best_plan.recommended_action === 'change_effects' ? (best_plan.high_tier_discard || null) : null;
      var decision_tree = this._build_decision_tree(best_p, chosen_gear, best_plan, best_analysis.target_details, recommended_locks, s2_hints);

      return {
        status: 'ready',
        recommended_piece: best_p,
        recommended_piece_name: PIECE_NAMES_CN[best_p],
        action_type: best_plan.recommended_action,
        action_name: action_name,
        locks: recommended_locks,
        unlocks: recommended_unlocks,
        recommended_lock_map: recommended_lock_map,
        recommended_lock_details: recommended_lock_details,
        piece_lock_maps: piece_lock_maps,
        piece_actions: piece_actions,
        recommended_targets: best_analysis.target_details,
        piece_targets_details: target_details_map,
        piece_potentials: piece_potentials,
        piece_cost_budgets: piece_cost_budgets,
        speed_endgame_warning: speed_warning,
        cost_per_roll: cost_per_roll,
        key_cost_per_roll: key_cost_per_roll,
        perm_module_lock_cost: module_perm_fee,
        stage1_modules: best_plan.stage1_modules,
        stage1_keys: best_plan.stage1_keys,
        stage2_modules: best_plan.stage2_modules,
        stage2_keys: best_plan.stage2_keys,
        expected_modules: best_plan.expected_modules,
        expected_keys: best_plan.expected_keys,
        short_term_modules: short_mods,
        short_term_p90_modules: short_p90,
        short_term_p95_modules: short_p95,
        graduation_p90_modules: grad_p90,
        graduation_p95_modules: grad_p95,
        piece_exact_cdf_prob: best_plan.exact_cdf_prob !== undefined ? best_plan.exact_cdf_prob : 1.0,
        global_exact_cdf_prob: global_exact_cdf_prob,
        total_remaining_modules: Number(total_rem_mods.toFixed(1)),
        total_remaining_keys: Math.round(total_rem_keys),
        total_remaining_p50_modules: chosen_p50,
        total_remaining_p90_modules: chosen_p90,
        global_reallocation: global_reallocation,
        formula_modules: best_plan.formula_modules,
        formula_keys: best_plan.formula_keys,
        lock_mode: this.lock_mode,
        strategy_mode: this.strategy_mode,
        rationale: rationale_lines.join('\n\n'),
        decision_tree: decision_tree,
        s2_policy_hints: s2_hints,
        high_tier_discard: high_tier_discard,
        protect_high_tier: this.protect_high_tier,
        global_stats: global_stats,
        ceiling_analysis: ceiling_analysis,
        pieces_analysis: pieces_analysis
      };
    }

    _build_decision_tree(piece, gear, plan, target_details, recommended_locks, s2_hints) {
      var tree = [];
      if (plan.recommended_action === 'reset_attributes') {
        var unmet_td = target_details.filter(function (td) { return td.status !== 'satisfied'; });
        var hints = s2_hints || {};
        var h_slots = hints.slots || [];
        var unmet_slots = h_slots.filter(function (hs) { return hs.tier_class !== 'S'; });
        var cond_hit = '待提阶词条洗到达标线';
        if (unmet_slots.length > 0) {
          cond_hit = '洗出 ' + unmet_slots.slice(0, 2).map(function (hs) {
            return '#' + (hs.slot + 1) + ' ' + hs.attr_short + ' T' + hs.req_tier + '+';
          }).join(' / ');
        } else if (unmet_td.length > 0) {
          var req_strs = unmet_td.slice(0, 2).map(function (td) {
            return td.is_reduced_by_sum
              ? (td.attr_short + ' ≥' + td.min_value.toFixed(1) + '% (T' + td.min_tier + '+)')
              : (td.attr_short + ' T' + td.min_tier + '+');
          });
          cond_hit = '洗出 ' + req_strs.join(' / ');
        }
        if (hints.active) {
          var nmj = function (arr) { return arr.map(function (hs) { return '#' + (hs.slot + 1); }).join('、'); };
          var seek = h_slots.filter(function (hs) { return hs.status === 'seek_downgrade'; });
          var hold = h_slots.filter(function (hs) { return hs.status === 'hold_low'; });
          var delayed = h_slots.filter(function (hs) { return hs.status === 'delayed_unlock'; });
          tree.push({ tag: '命中', condition: cond_hit, action: '点【应用】，达标槽按提示上锁', type: 'success' });
          if (seek.length) tree.push({ tag: '降阶', condition: '没中，但 ' + nmj(seek) + ' 掉到 T1~T5', action: '点【应用】降到低档，下抽更易中', type: 'downgrade' });
          if (hold.length || seek.length) tree.push({ tag: '维持', condition: '没中，且落在 T6 以上', action: '点【保留】守住低档', type: 'retry' });
          if (delayed.length) tree.push({ tag: '缓锁', condition: nmj(delayed) + ' 已达标但先不锁', action: '只看难槽决定【应用】/【保留】', type: 'pivot' });
          return tree.slice(0, 4);
        }
        tree.push({ tag: '命中', condition: cond_hit, action: '点【应用】，达标后上锁', type: 'success' });
        tree.push({ tag: '未中', condition: '没洗到达标线', action: '一般点【保留】；拿不准就用判定器', type: 'retry' });
      } else {
        var missing_td = target_details.filter(function (td) { return td.status === 'missing'; });
        var pri_missing = missing_td.filter(function (td) { return !td.is_secondary; });
        var open_slot_cnt = 3 - recommended_locks.length;

        if (pri_missing.length > 0) {
          var m0 = pri_missing[0];
          var req_suffix = m0.is_reduced_by_sum ? ' (需≥' + m0.min_value.toFixed(1) + '%/T' + m0.min_tier + '+)' : '';
          var other_names = pri_missing.slice(0, 2).map(function (td) { return td.attr_short; }).join('、');
          if (open_slot_cnt <= 1) {
            tree.push({ tag: '命中', condition: '若空位洗出 ' + other_names + req_suffix, action: '【应用新效果】，视阶决定毕业或微调', type: 'success' });
          } else {
            tree.push({ tag: '命中', condition: '若 2/3 槽洗出 ' + other_names + req_suffix, action: '【应用并转锁】稀有后槽，续洗余位', type: 'success' });
          }
        } else {
          tree.push({ tag: '命中', condition: '若 2/3 槽出现候选副词条', action: '【应用并锁后槽】补齐 12 词条', type: 'success' });
        }

        if (!recommended_locks.includes(0) && pri_missing.length > 0) {
          tree.push({ tag: '1槽', condition: '若仅 1 槽出 ' + pri_missing[0].attr_short + ' 白字 (<T12)', action: '留待收尾再取或 T12+ 再锁，防锁死 1 槽', type: 'pivot' });
        } else {
          tree.push({ tag: '副池', condition: '若后槽出现暴击/暴伤等通用强词条', action: '视本件锁位富余与否决定转洗他件', type: 'pivot' });
        }

        tree.push({ tag: '未中', condition: '若全为无关杂词条或少于现有有效条数', action: '【维持原效果】不退步，继续洗', type: 'retry' });
      }
      return tree.slice(0, 3);
    }
  }

  Object.assign(OverloadOptimizer.prototype, Pot.methods || {}, Alloc.methods || {});

  var optimizer = { OverloadOptimizer: OverloadOptimizer };
  ns.optimizer = optimizer;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = optimizer;
  }
})(typeof window !== 'undefined' ? window : globalThis);;

// === Module: shared/core/blabla_parser.js ===
/**
 * BlablaLink API & Character Details Gear Parser.
 */
(function (global) {
  'use strict';

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  var C = ns.constants || (typeof require === 'function' ? require('./constants.js') : {});

  var TIER_VALUES = C.TIER_VALUES;
  var BLABLA_CONFIG = C.BLABLA_CONFIG || {};
  var value_to_closest_tier = C.value_to_closest_tier;

  var DEFAULT_OPTION_PREFIXES = {
    70005: 'elemental_damage',
    70006: 'hit_rate',
    70007: 'max_ammo',
    70008: 'atk',
    70009: 'charge_damage',
    70010: 'charge_speed',
    70011: 'crit_rate',
    70012: 'crit_damage',
    70013: 'def'
  };

  var DEFAULT_LEGACY_PREFIXES = {
    100100: 'elemental_damage',
    100200: 'hit_rate',
    100300: 'max_ammo',
    100400: 'atk',
    100500: 'charge_damage',
    100600: 'charge_speed',
    100700: 'crit_rate',
    100800: 'crit_damage',
    100900: 'def'
  };

  /** Decode a BlablaLink numeric option_id into [attribute, tier, value]. */
  function parse_nikke_option_id(option_id) {
    if (!option_id || option_id <= 0) return [null, 11, 0.0];

    var base_prefix = Math.floor(option_id / 100);
    var sub_id = option_id % 100;
    var attr_by_prefix = BLABLA_CONFIG.option_id_prefixes || DEFAULT_OPTION_PREFIXES;

    if (base_prefix in attr_by_prefix) {
      var attr = attr_by_prefix[base_prefix];
      var tier = Math.max(1, Math.min(15, sub_id));
      var val = (TIER_VALUES[attr] || [])[tier - 1] || 0.0;
      return [attr, tier, val];
    }

    var table_group = Math.floor(option_id / 10);
    var rank = option_id % 10;
    var group_by_table = BLABLA_CONFIG.legacy_option_prefixes || DEFAULT_LEGACY_PREFIXES;

    if (table_group in group_by_table) {
      var legAttr = group_by_table[table_group];
      var legTier = (rank === 3) ? 11 : ((rank === 2) ? 8 : 3);
      var legVal = (TIER_VALUES[legAttr] || [])[legTier - 1] || 0.0;
      return [legAttr, legTier, legVal];
    }

    return [null, 11, 0.0];
  }

  /** Parse structured, flat-option, or equips-array BlablaLink character gear payloads. */
  function parse_character_details_gear(char_data) {
    if (!char_data || typeof char_data !== 'object') return null;

    if (char_data.character_details && typeof char_data.character_details === 'object') {
      char_data = char_data.character_details;
    }
    if (char_data.gear_set && typeof char_data.gear_set === 'object') {
      char_data = char_data.gear_set;
    }
    if (char_data.data && typeof char_data.data === 'object') {
      char_data = (char_data.data.character_details && char_data.data.character_details[0])
        ? char_data.data.character_details[0]
        : char_data.data;
    }

    // Format 1: Already structured gear_set
    if (char_data.head && char_data.torso && char_data.arms && char_data.legs) {
      return char_data;
    }

    // Format 2: Flat option ID properties (from official API: head_equip_option1_id, etc.)
    var prefix_map = {
      head: 'head_equip_option',
      torso: 'torso_equip_option',
      arms: 'arm_equip_option',
      legs: 'leg_equip_option'
    };

    var hasFlatOptions = Object.values(prefix_map).some(function (p) {
      return (p + '1_id') in char_data || (p + '1') in char_data;
    });
    if (hasFlatOptions) {
      var gear_set_flat = {};
      var prefixEntries = Object.entries(prefix_map);
      for (var pe = 0; pe < prefixEntries.length; pe++) {
        var piece_key = prefixEntries[pe][0];
        var prefix = prefixEntries[pe][1];
        var flatLines = [];
        for (var slot = 1; slot <= 3; slot++) {
          var opt_id = char_data[prefix + slot + '_id'] || char_data[prefix + slot] || 0;
          var parsedFlat = parse_nikke_option_id(opt_id);
          flatLines.push({
            attribute: parsedFlat[0],
            tier: parsedFlat[1],
            value: parsedFlat[2],
            lock_type: 'none',
            is_locked: false
          });
        }
        gear_set_flat[piece_key] = { lines: flatLines };
      }
      return gear_set_flat;
    }

    // Format 3: Array of 4 equip objects (from Vue 3 / TanStack Query equips array)
    if (char_data.equips && Array.isArray(char_data.equips) && char_data.equips.length >= 4) {
      var pieces = ['head', 'torso', 'arms', 'legs'];
      var gear_set_eq = {};
      var ATTR_KWS = {
        elemental_damage: ['优越', '優越', 'elemental', '우월', '우코'],
        atk: ['攻击', '攻擊', 'atk', '공격', '공증'],
        max_ammo: ['装弹', '裝彈', 'ammunition', 'ammo', '장탄'],
        charge_speed: ['蓄力速度', 'charge speed', '차속'],
        charge_damage: ['蓄力伤害', '蓄力傷害', 'charge damage', '차댐'],
        crit_rate: ['暴击率', '暴擊率', 'crit rate', '크확'],
        crit_damage: ['暴击伤害', '暴擊傷害', 'crit damage', '크뎀'],
        hit_rate: ['命中', 'hit rate', '명중'],
        def: ['防御', '防禦', 'def', '방어']
      };

      for (var idx = 0; idx < 4; idx++) {
        var eq = char_data.equips[idx] || {};
        var lines = [];
        var buffs = eq.buffs || eq.options || [];
        for (var bi = 0; bi < buffs.length; bi++) {
          var b = buffs[bi];
          if (!b) continue;
          var optId = b.option_id || b.id || (b.functions && b.functions[0]) || 0;
          optId = parseInt(optId, 10) || 0;
          if (optId >= 100000000) {
            optId = Math.floor(optId / 100);
          }

          if (optId > 0) {
            var parsedOpt = parse_nikke_option_id(optId);
            if (parsedOpt[0]) {
              lines.push({
                attribute: parsedOpt[0],
                tier: parsedOpt[1],
                value: parsedOpt[2],
                lock_type: 'none',
                is_locked: false
              });
              continue;
            }
          }

          // Check function_details array (official game API format)
          if (b.function_details && b.function_details.length > 0) {
            var fd = b.function_details[0];
            var lvl = parseInt(fd.level, 10) || 0;
            var fVal = fd.function_value != null ? (Math.abs(fd.function_value) / 100) : 0;
            var fType = fd.function_type || '';
            var fName = fd.name_localvalues || '';

            var mAttr = null;
            if (fType.includes('ElementDmg') || fName.includes('優越') || fName.includes('优越')) mAttr = 'elemental_damage';
            else if (fType.includes('Atk') || fName.includes('攻擊') || fName.includes('攻击')) mAttr = 'atk';
            else if (fType.includes('Ammo') || fName.includes('裝彈') || fName.includes('装弹')) mAttr = 'max_ammo';
            else if (fType.includes('ChargeTime') || fName.includes('蓄力速度')) mAttr = 'charge_speed';
            else if (fType.includes('ChargeDmg') || fName.includes('蓄力傷害') || fName.includes('蓄力伤害')) mAttr = 'charge_damage';
            else if (fType.includes('CriticalDmg') || fName.includes('暴擊傷害') || fName.includes('暴击伤害')) mAttr = 'crit_damage';
            else if (fType.includes('CriticalRate') || fName.includes('暴擊率') || fName.includes('暴击率') || fName.includes('暴擊')) mAttr = 'crit_rate';
            else if (fType.includes('HitRate') || fName.includes('命中')) mAttr = 'hit_rate';
            else if (fType.includes('Defence') || fName.includes('防禦') || fName.includes('防御')) mAttr = 'def';

            if (mAttr) {
              var exactTier = lvl > 0 ? lvl : (fVal > 0 ? value_to_closest_tier(mAttr, fVal) : 11);
              var exactVal = fVal > 0 ? fVal : (TIER_VALUES[mAttr] ? TIER_VALUES[mAttr][exactTier - 1] : 0);
              lines.push({
                attribute: mAttr,
                tier: exactTier,
                value: exactVal,
                lock_type: 'none',
                is_locked: false
              });
              continue;
            }
          }

          // Fallback text/value regex
          var textDesc = b.desc || b.name || '';
          var textVal = b.value || '';
          var matchedAttr = null;
          var kwEntries = Object.entries(ATTR_KWS);
          for (var ki = 0; ki < kwEntries.length; ki++) {
            var k = kwEntries[ki][0];
            var kws = kwEntries[ki][1];
            if (kws.some(function (kw) { return textDesc.includes(kw); })) {
              matchedAttr = k;
              break;
            }
          }
          var numMatch = String(textVal || textDesc).match(/(\d+(?:\.\d+)?)\s*%/);
          var valFb = numMatch ? parseFloat(numMatch[1]) : 0;
          var tierFb = (matchedAttr && valFb > 0) ? value_to_closest_tier(matchedAttr, valFb) : 11;
          lines.push({
            attribute: matchedAttr,
            tier: tierFb,
            value: valFb,
            lock_type: 'none',
            is_locked: false
          });
        }
        while (lines.length < 3) {
          lines.push({ attribute: null, tier: 11, value: 0, lock_type: 'none', is_locked: false });
        }
        gear_set_eq[pieces[idx]] = { lines: lines.slice(0, 3) };
      }
      return gear_set_eq;
    }

    return null;
  }

  var blablaParser = {
    parse_nikke_option_id: parse_nikke_option_id,
    parse_character_details_gear: parse_character_details_gear
  };

  ns.blabla_parser = blablaParser;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = blablaParser;
  }
})(typeof window !== 'undefined' ? window : globalThis);;

// === Module: shared/core/export.js ===
/**
 * Public Interface Assembler for NIKKE_CORE.
 * Exposes all active constants, math helpers, mechanics, solvers, and parsers.
 */
(function (global) {
  'use strict';

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  var C = ns.constants || (typeof require === 'function' ? require('./constants.js') : {});
  var PMF = ns.pmf_math || (typeof require === 'function' ? require('./pmf_math.js') : {});
  var Mech = ns.mechanics || (typeof require === 'function' ? require('./mechanics.js') : {});
  var S1 = ns.stage1_dag || (typeof require === 'function' ? require('./stage1_dag.js') : {});
  var EV = ns.ev_locks || (typeof require === 'function' ? require('./ev_locks.js') : {});
  var Opt = ns.optimizer || (typeof require === 'function' ? require('./optimizer.js') : {});
  var BP = ns.blabla_parser || (typeof require === 'function' ? require('./blabla_parser.js') : {});

  var NIKKE_CORE = {
    PIECES: C.PIECES,
    PIECE_NAMES_CN: C.PIECE_NAMES_CN,
    SLOT_CHANCES: C.SLOT_CHANCES,
    ATTRIBUTE_WEIGHTS: C.ATTRIBUTE_WEIGHTS,
    ATTRIBUTE_NAMES_CN: C.ATTRIBUTE_NAMES_CN,
    ATTRIBUTE_SHORT_CN: C.ATTRIBUTE_SHORT_CN,
    ATTRIBUTE_PRIORITIES: C.ATTRIBUTE_PRIORITIES,
    SLOT_POSITION_VALUES: C.SLOT_POSITION_VALUES,
    SLOT_POTENTIAL_WEIGHTS: C.SLOT_POTENTIAL_WEIGHTS,
    BASE_PRIMARY_POTENTIAL: C.BASE_PRIMARY_POTENTIAL,
    SECONDARY_POOL_POTENTIAL: C.SECONDARY_POOL_POTENTIAL,
    REAR_DUAL_SYNERGY_BONUS: C.REAR_DUAL_SYNERGY_BONUS,
    DEFAULT_KEY_PER_MODULE_RATE: C.DEFAULT_KEY_PER_MODULE_RATE,
    SECONDARY_CANDIDATE_ATTRIBUTES: C.SECONDARY_CANDIDATE_ATTRIBUTES,
    DEFAULT_SECONDARY_ATTRIBUTES: C.DEFAULT_SECONDARY_ATTRIBUTES,
    TIER_WEIGHTS: C.TIER_WEIGHTS,
    TIER_VALUES: C.TIER_VALUES,
    CUSTOM_LOCK_KEY_COST: C.CUSTOM_LOCK_KEY_COST,
    CUSTOM_MODULE_PERM_LOCK_COST: C.CUSTOM_MODULE_PERM_LOCK_COST,
    REROLL_MODULE_COST: C.REROLL_MODULE_COST,
    TARGET_TEMPLATES: C.TARGET_TEMPLATES,
    V3_STRATEGY: C.V3_STRATEGY,
    BLABLA_CONFIG: C.BLABLA_CONFIG,

    get_tier_color_type: C.get_tier_color_type,
    value_to_closest_tier: C.value_to_closest_tier,
    min_tier_for_value: PMF.min_tier_for_value,
    get_potential_grade: PMF.get_potential_grade,
    compute_slot_potential_score: PMF.compute_slot_potential_score,
    compute_effective_exchange_rate: PMF.compute_effective_exchange_rate,
    compute_erlang_cdf: PMF.compute_erlang_cdf,
    geometric_quantile_rolls: PMF.geometric_quantile_rolls,
    pmf_quantile: PMF.pmf_quantile,
    pmf_cdf_at: PMF.pmf_cdf_at,
    summarize_pmf_distribution: PMF.summarize_pmf_distribution,
    convolve_sparse_pmfs: PMF.convolve_sparse_pmfs,
    get_template_by_id: C.get_template_by_id,

    LineState: Mech.LineState,
    GearState: Mech.GearState,
    is_line_locked: Mech.is_line_locked,
    draw_tier: Mech.draw_tier,
    draw_tier_excluding: Mech.draw_tier_excluding,
    get_conditional_tier_probs: Mech.get_conditional_tier_probs,
    draw_attribute_without_replacement: Mech.draw_attribute_without_replacement,
    roll_change_effects: Mech.roll_change_effects,
    roll_reset_attributes: Mech.roll_reset_attributes,

    compute_prob_hitting_any_target: S1.compute_prob_hitting_any_target,
    SingleGearDPSolver: EV.SingleGearDPSolver,
    S2Policy: ns.s2_policy || {},
    s2_decide_keep_or_apply: (ns.s2_policy || {}).decide_keep_or_apply,
    OverloadOptimizer: Opt.OverloadOptimizer,

    parse_nikke_option_id: BP.parse_nikke_option_id,
    parse_character_details_gear: BP.parse_character_details_gear
  };

  global.NIKKE_CORE = NIKKE_CORE;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NIKKE_CORE;
  }
})(typeof window !== 'undefined' ? window : globalThis);;
