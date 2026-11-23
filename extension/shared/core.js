/**
 * NIKKE Overload Gear Optimizer - Pure ES6 Algorithm Engine (core.js)
 * 100% Native JavaScript port of Python core/ modules.
 * Zero external dependencies, pure math & dynamic programming.
 * Accurately implements 2026.09 (9月) dual anti-duplication protection rules.
 */

(function (global) {
  'use strict';

  // =========================================================================
  // 1. Game Constants & Tables (from core/constants.py)
  // =========================================================================

  const PIECES = ["head", "torso", "arms", "legs"];

  const PIECE_NAMES_CN = {
    head: "头部",
    torso: "躯干",
    arms: "手部",
    legs: "脚部"
  };

  const SLOT_CHANCES = [1.0, 0.5, 0.3];

  const ATTRIBUTE_WEIGHTS = {
    elemental_damage: 10,  // 优越代码伤害增加
    atk: 10,               // 攻击力增加
    max_ammo: 12,          // 最大装弹数增加
    crit_rate: 12,         // 暴击率增加
    crit_damage: 10,       // 暴击伤害增加
    charge_speed: 12,      // 蓄力速度增加
    charge_damage: 12,     // 蓄力伤害增加
    hit_rate: 12,          // 命中率增加
    def: 10                // 防御力增加
  };

  const ATTRIBUTE_NAMES_CN = {
    elemental_damage: "优越代码伤害",
    atk: "攻击力",
    max_ammo: "最大装弹数",
    crit_rate: "暴击率",
    crit_damage: "暴击伤害",
    charge_speed: "蓄力速度",
    charge_damage: "蓄力伤害",
    hit_rate: "命中率",
    def: "防御力"
  };

  const ATTRIBUTE_SHORT_CN = {
    elemental_damage: "优越",
    atk: "攻击",
    max_ammo: "装弹",
    crit_rate: "暴击",
    crit_damage: "暴伤",
    charge_speed: "蓄速",
    charge_damage: "蓄伤",
    hit_rate: "命中",
    def: "防御"
  };

  const ATTRIBUTE_PRIORITIES = {
    elemental_damage: 100,
    atk: 60,
    max_ammo: 35,
    crit_rate: 15,
    crit_damage: 15,
    charge_speed: 12,
    charge_damage: 10,
    hit_rate: 8,
    def: 2
  };

  const SLOT_POSITION_VALUES = [1.0, 1.8, 3.2];

  const SECONDARY_CANDIDATE_ATTRIBUTES = [
    "crit_damage",
    "crit_rate",
    "charge_speed",
    "charge_damage",
    "hit_rate",
    "atk",
    "max_ammo",
    "elemental_damage"
  ];

  const DEFAULT_SECONDARY_ATTRIBUTES = [
    "crit_damage",
    "crit_rate"
  ];

  const SECONDARY_ATTRIBUTE_WEIGHT_MULTIPLIER = 0.20;

  const TIER_WEIGHTS = [
    0.12, 0.12, 0.12, 0.12, 0.12,  // T1 - T5
    0.07, 0.07, 0.07, 0.07, 0.07,  // T6 - T10
    0.01,                          // T11
    0.01, 0.01, 0.01,              // T12 - T14
    0.01                           // T15
  ];

  const TIER_VALUES = {
    elemental_damage: [
      9.54, 10.94, 12.34, 13.75, 15.15,
      16.55, 17.95, 19.35, 20.75, 22.15,
      23.56, 24.96, 26.36, 27.76, 29.16
    ],
    hit_rate: [
      4.77, 5.47, 6.18, 6.88, 7.59,
      8.29, 9.00, 9.70, 10.40, 11.11,
      11.81, 12.52, 13.22, 13.93, 14.63
    ],
    max_ammo: [
      27.84, 31.95, 36.06, 40.17, 44.28,
      48.39, 52.50, 56.60, 60.71, 64.82,
      68.93, 73.04, 77.15, 81.26, 85.37
    ],
    atk: [
      4.77, 5.47, 6.18, 6.88, 7.59,
      8.29, 9.00, 9.70, 10.40, 11.11,
      11.81, 12.52, 13.22, 13.93, 14.63
    ],
    charge_damage: [
      4.77, 5.47, 6.18, 6.88, 7.59,
      8.29, 9.00, 9.70, 10.40, 11.11,
      11.81, 12.52, 13.22, 13.93, 14.63
    ],
    charge_speed: [
      1.98, 2.28, 2.57, 2.86, 3.16,
      3.45, 3.75, 4.04, 4.33, 4.63,
      4.92, 5.21, 5.51, 5.80, 6.09
    ],
    crit_rate: [
      2.30, 2.64, 2.98, 3.32, 3.66,
      4.00, 4.35, 4.69, 5.03, 5.37,
      5.70, 6.05, 6.39, 6.73, 7.07
    ],
    crit_damage: [
      6.64, 7.62, 8.60, 9.58, 10.56,
      11.54, 12.52, 13.50, 14.48, 15.46,
      16.44, 17.42, 18.40, 19.38, 20.36
    ],
    def: [
      4.77, 5.47, 6.18, 6.88, 7.59,
      8.29, 9.00, 9.70, 10.40, 11.11,
      11.81, 12.52, 13.22, 13.93, 14.63
    ]
  };

  const CUSTOM_LOCK_KEY_COST = [0, 20, 30, 40];
  const CUSTOM_MODULE_PERM_LOCK_COST = [0, 2, 3, 4];
  const REROLL_MODULE_COST = { 0: 1, 1: 2, 2: 3 };

  function get_tier_color_type(tier) {
    if (tier <= 11) return "white_black";
    if (tier <= 14) return "white_blue";
    return "black_blue";
  }

  function get_tier_label(tier) {
    if (tier <= 11) return `T${tier} (白底黑字)`;
    if (tier <= 14) return `T${tier} (白底蓝字)`;
    return `T${tier} (黑底蓝字 - 极值)`;
  }

  function value_to_closest_tier(attr_key, value) {
    if (!attr_key || !TIER_VALUES[attr_key]) return 11;
    const tiers = TIER_VALUES[attr_key];
    let closest_tier = 1;
    let min_diff = Math.abs(value - tiers[0]);
    for (let idx = 0; idx < tiers.length; idx++) {
      const diff = Math.abs(value - tiers[idx]);
      if (diff < min_diff) {
        min_diff = diff;
        closest_tier = idx + 1;
      }
    }
    return closest_tier;
  }

  // =========================================================================
  // v3 Potential Score & Smart EV Hybrid Lock Constants / Helpers
  // =========================================================================

  const SLOT_POTENTIAL_WEIGHTS = [1.00, 1.85, 3.20];
  const BASE_PRIMARY_POTENTIAL = 72.0;
  const SECONDARY_POOL_POTENTIAL = 28.0;
  const REAR_DUAL_SYNERGY_BONUS = 25.0;
  const DEFAULT_KEY_PER_MODULE_RATE = 30.0;

  function min_tier_for_value(attr_key, min_value) {
    if (min_value <= 0) return 1;
    if (!attr_key || !TIER_VALUES[attr_key]) return 11;
    const tiers = TIER_VALUES[attr_key];
    for (let idx = 0; idx < tiers.length; idx++) {
      if (tiers[idx] >= min_value - 1e-6) return idx + 1;
    }
    return 15;
  }

  function get_potential_grade(score) {
    if (score >= 680) return ["SSS", "sss"];
    if (score >= 500) return ["S", "s"];
    if (score >= 340) return ["A", "a"];
    if (score >= 180) return ["B", "b"];
    return ["C", "c"];
  }

  function compute_slot_potential_score(
    slot_idx,
    attr_key,
    tier,
    primary_targets = null,
    secondary_pool = null,
    min_tier = 11,
    urgency = 1.0
  ) {
    if (!attr_key || !(attr_key in ATTRIBUTE_WEIGHTS)) {
      return {
        score: 0.0,
        is_primary: false,
        is_secondary: false,
        inversion_penalty: false,
        tier_mult: 0.0
      };
    }

    const primary_set = new Set(primary_targets || []);
    const secondary_set = new Set(secondary_pool || []);
    const is_primary = primary_set.has(attr_key);
    const is_secondary = !is_primary && secondary_set.has(attr_key);

    if (!is_primary && !is_secondary) {
      return {
        score: 0.0,
        is_primary: false,
        is_secondary: false,
        inversion_penalty: false,
        tier_mult: 0.0
      };
    }

    const w_slot = (slot_idx >= 0 && slot_idx < SLOT_POTENTIAL_WEIGHTS.length)
      ? SLOT_POTENTIAL_WEIGHTS[slot_idx]
      : 1.0;

    let p_attr;
    if (is_primary) {
      const base_prio = ATTRIBUTE_PRIORITIES[attr_key] ?? 10;
      p_attr = Math.max(base_prio, BASE_PRIMARY_POTENTIAL);
      if ((ATTRIBUTE_WEIGHTS[attr_key] ?? 12) === 10) {
        p_attr *= 1.08;
      }
    } else {
      p_attr = SECONDARY_POOL_POTENTIAL;
    }

    const t = Math.max(1, Math.min(15, parseInt(tier || 1, 10) || 1));
    const t_min = Math.max(1, Math.min(15, parseInt(min_tier || 11, 10) || 11));
    let inversion_penalty = false;
    let m_tier;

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

    const score = w_slot * p_attr * Math.max(0.5, Number(urgency) || 1.0) * m_tier;
    return {
      score: Math.round(score * 100) / 100,
      is_primary,
      is_secondary,
      inversion_penalty,
      tier_mult: Math.round(m_tier * 1000) / 1000
    };
  }

  function compute_effective_exchange_rate(
    inventory_modules = null,
    inventory_keys = null,
    expected_rolls = 0.0
  ) {
    let rate = DEFAULT_KEY_PER_MODULE_RATE;
    if (inventory_modules === null || inventory_modules === undefined || inventory_keys === null || inventory_keys === undefined) {
      return rate;
    }
    const inv_m = Math.max(0, parseInt(inventory_modules, 10) || 0);
    const inv_k = Math.max(0, parseInt(inventory_keys, 10) || 0);
    if (inv_m === 0 && inv_k === 0) return rate;

    const half_expected_keys = Math.max(60.0, expected_rolls * 15.0);
    if (inv_k < 60 || (expected_rolls > 0 && inv_k < half_expected_keys && inv_m >= 5)) {
      const scarcity = 1.0 - Math.min(1.0, inv_k / 60.0);
      rate = Math.max(18.0, DEFAULT_KEY_PER_MODULE_RATE - 12.0 * scarcity);
    } else if (inv_m < 15 && inv_k >= 200) {
      const mod_scarcity = 1.0 - Math.min(1.0, inv_m / 15.0);
      rate = Math.min(48.0, DEFAULT_KEY_PER_MODULE_RATE + 18.0 * mod_scarcity);
    }
    return Math.round(rate * 100) / 100;
  }

  function compute_erlang_cdf(available, expected_mean, steps_shape = 2.0) {
    if (expected_mean <= 0) return 1.0;
    if (available <= 0) return 0.0;
    const k = Math.max(1, Math.min(12, Math.round(steps_shape)));
    const x = (k * Number(available)) / Number(expected_mean);
    if (x >= 500.0) return 0.999;
    let term = 1.0;
    let tail_sum = 1.0;
    for (let j = 1; j < k; j++) {
      term *= x / j;
      tail_sum += term;
    }
    const cdf = 1.0 - Math.exp(-x) * tail_sum;
    return Math.round(Math.max(0.01, Math.min(0.999, cdf)) * 10000) / 10000;
  }

  function geometric_quantile_rolls(p_init, p_retry = null, q = 0.90) {
    const p0 = Math.max(1e-6, Math.min(1.0, Number(p_init)));
    const pr = (p_retry === null || p_retry === undefined) ? p0 : Math.max(1e-6, Math.min(1.0, Number(p_retry)));
    const target_q = Math.max(0.0, Math.min(0.999999, Number(q)));
    if (target_q <= 0.0) return 1;
    if (p0 >= target_q - 1e-12) return 1;
    if (pr >= 1.0 - 1e-12) return 2;
    const rem_ratio = (1.0 - target_q) / Math.max(1e-12, 1.0 - p0);
    const extra_rolls = Math.ceil(Math.log(rem_ratio) / Math.log(1.0 - pr));
    return 1 + Math.max(1, extra_rolls);
  }

  function pmf_quantile(pmf, q = 0.90, shift = 0, step_hint = 1) {
    const baseShift = parseInt(shift || 0, 10) || 0;
    if (!pmf || pmf.length === 0) return Math.max(0, baseShift);
    const target_q = Math.max(0.0, Math.min(0.999999, Number(q)));
    let cdf = 0.0;
    for (let idx = 0; idx < pmf.length; idx++) {
      cdf += pmf[idx];
      if (cdf >= target_q - 1e-12) {
        return baseShift + idx;
      }
    }
    const step = Math.max(1, parseInt(step_hint || 1, 10) || 1);
    const tail_end = pmf[pmf.length - 1];
    const tail_prev = pmf.length > step ? pmf[pmf.length - 1 - step] : 0.0;
    let r = 0.95;
    if (tail_prev > 1e-15 && tail_end > 1e-15 && tail_end < tail_prev) {
      r = Math.max(0.5, Math.min(0.999, tail_end / tail_prev));
    }
    const rem_tail = Math.max(1e-12, 1.0 - cdf);
    const rem_target = Math.max(1e-12, 1.0 - target_q);
    const extra_steps = Math.max(1, Math.ceil(Math.log(rem_target / rem_tail) / Math.log(r)));
    return baseShift + (pmf.length - 1) + extra_steps * step;
  }

  function pmf_cdf_at(pmf, budget, shift = 0) {
    if (!pmf || pmf.length === 0) return 1.0;
    const baseShift = parseInt(shift || 0, 10) || 0;
    const b = Number(budget);
    if (b < baseShift) return 0.0;
    const idx_cap = Math.min(pmf.length - 1, Math.floor(b - baseShift));
    let cdf = 0.0;
    for (let i = 0; i <= idx_cap; i++) cdf += pmf[i];
    if (pmf.length === 1 && pmf[0] >= 1.0 - 1e-9) return 1.0;
    if (cdf >= 1.0 - 1e-9 && idx_cap >= pmf.length - 1) return 0.999;
    return Math.round(Math.max(0.0, Math.min(0.999, cdf)) * 10000) / 10000;
  }

  function summarize_pmf_distribution(pmf, shift = 0, expected_modules = 0.0, num_bins = 32, inventory_modules = null) {
    const base_pmf = (pmf && pmf.length > 0) ? Array.from(pmf) : [1.0];
    const base_shift = parseInt(shift || 0, 10) || 0;
    const expVal = Number(expected_modules || 0.0);

    const p25 = pmf_quantile(base_pmf, 0.25, base_shift);
    const p50 = Math.max(p25, pmf_quantile(base_pmf, 0.50, base_shift));
    const p75 = Math.max(p50, pmf_quantile(base_pmf, 0.75, base_shift));
    const p90 = Math.max(p75, pmf_quantile(base_pmf, 0.90, base_shift));
    const p95 = Math.max(p90, pmf_quantile(base_pmf, 0.95, base_shift));

    const x_min = 0;
    const max_support = Math.max(4, base_shift + base_pmf.length - 1, p95);
    const pad = Math.max(2, Math.floor((p95 - p50) * 0.25 + 0.5));
    const raw_hi = Math.max(p95 + pad, Math.ceil(expVal * 1.25));
    let x_max = Math.max(4, Math.min(max_support, raw_hi));
    if (p95 === base_shift && p95 <= 3) {
      x_max = Math.max(4, p95 + 2);
    }

    const span = Math.max(1, x_max - x_min + 1);
    const n_bins = Math.min(Math.max(1, parseInt(num_bins || 32, 10) || 32), span);

    const bins = [];
    let max_density = 0.0;
    const pmf_len = base_pmf.length;
    for (let b = 0; b < n_bins; b++) {
      const lo = x_min + Math.floor((b * span) / n_bins);
      let hi = x_min + Math.floor(((b + 1) * span) / n_bins) - 1;
      if (hi < lo) hi = lo;
      const width = hi - lo + 1;
      let prob = 0.0;
      for (let m = lo; m <= hi; m++) {
        const idx = m - base_shift;
        if (idx >= 0 && idx < pmf_len) {
          prob += base_pmf[idx];
        }
      }
      const density = prob / width;
      if (density > max_density) max_density = density;
      const cdf_hi = pmf_cdf_at(base_pmf, hi, base_shift);
      bins.push({
        x0: lo,
        x1: hi,
        mid: Math.round(((lo + hi) / 2.0) * 10) / 10,
        prob: Math.round(prob * 100000) / 100000,
        density: Math.round(density * 1000000) / 1000000,
        cdf: cdf_hi
      });
    }

    const c50 = pmf_cdf_at(base_pmf, p50, base_shift);
    const c90 = Math.max(c50, pmf_cdf_at(base_pmf, p90, base_shift));
    const c95 = Math.max(c90, pmf_cdf_at(base_pmf, p95, base_shift));

    const zones = [
      {
        id: "lucky",
        label: "欧皇区 (前50%)",
        min: 0,
        max: p50,
        prob: Math.round(c50 * 10000) / 10000,
        cum: Math.round(c50 * 10000) / 10000
      },
      {
        id: "normal",
        label: "常规区 (50%~90%)",
        min: p50,
        max: p90,
        prob: Math.round(Math.max(0.0, c90 - c50) * 10000) / 10000,
        cum: Math.round(c90 * 10000) / 10000
      },
      {
        id: "unlucky",
        label: "偏非区 (90%~95%)",
        min: p90,
        max: p95,
        prob: Math.round(Math.max(0.0, c95 - c90) * 10000) / 10000,
        cum: Math.round(c95 * 10000) / 10000
      },
      {
        id: "tail",
        label: "极非长尾 (>95%)",
        min: p95,
        max: null,
        prob: Math.round(Math.max(0.0, 1.0 - c95) * 10000) / 10000,
        cum: 1.0
      }
    ];

    const inv_cdf = (inventory_modules !== null && inventory_modules !== undefined)
      ? pmf_cdf_at(base_pmf, inventory_modules, base_shift)
      : null;

    return {
      x_min,
      x_max,
      max_density: Math.round(max_density * 1000000) / 1000000,
      expected_modules: Math.round(expVal * 10) / 10,
      p25,
      p50,
      p75,
      p90,
      p95,
      inventory_cdf: inv_cdf,
      bins,
      zones
    };
  }

  // =========================================================================
  // 2. Preset Target Templates (from core/templates.py)
  // =========================================================================

  const TARGET_TEMPLATES = [
    {
      id: "only_elemental",
      name: "只要优越 (4 优越代码)",
      desc: "极致属性克制专注方案，每件装备只要求 1 条优越代码，适合快速毕业单人突袭/联盟战克制队。",
      targets: { elemental_damage: 4 },
      min_tiers: { elemental_damage: 11 }
    },
    {
      id: "ele_atk",
      name: "优越 + 攻击 (4 优越 + 4 攻击)",
      desc: "当前版本最通用顶级输出模板，兼顾独立乘区与面板基础增伤，适合绝大多数主力输出角色。",
      targets: { elemental_damage: 4, atk: 4 },
      min_tiers: { elemental_damage: 11, atk: 11 }
    },
    {
      id: "standard_dps",
      name: "优越 + 攻击 + 装弹 (4优 + 4攻 + 2~3弹)",
      desc: "高难与竞速通用大毕业方案 (爱丽丝、黑莲、灰姑娘通用基础)，全面覆盖伤害与续航。",
      targets: { elemental_damage: 4, atk: 4, max_ammo: 2 },
      min_tiers: { elemental_damage: 11, atk: 11, max_ammo: 11 }
    },
    {
      id: "ele_ammo",
      name: "优越 + 装弹 (4 优越 + 4 装弹)",
      desc: "机枪 (MG) 或极度依赖弹夹周转的普攻型角色首选 (如莫德妮亚、神罚等)，优先保障无限火力。",
      targets: { elemental_damage: 4, max_ammo: 4 },
      min_tiers: { elemental_damage: 11, max_ammo: 11 }
    },
    {
      id: "ele_speed_ammo",
      name: "优越 + 蓄速 + 装弹 (4优 + 2蓄速 + 3弹)",
      desc: "特化型发射器 (RL) 与狙击 (SR) 终极配装 (如爱丽丝卡 99% 满蓄专用)，追求秒射爆发与极速换弹。",
      targets: { elemental_damage: 4, charge_speed: 2, max_ammo: 3 },
      min_tiers: { elemental_damage: 11, charge_speed: 11, max_ammo: 11 }
    },
    {
      id: "atk_ammo",
      name: "攻击 + 装弹 (4 攻击 + 4 装弹)",
      desc: "非克制泛用开荒模板，不依赖属性克制乘区，适合全图推图泛用主C (如红莲、长发、吉萝婷等)。",
      targets: { atk: 4, max_ammo: 4 },
      min_tiers: { atk: 11, max_ammo: 11 }
    },
    {
      id: "crit_atk",
      name: "暴击 + 暴伤 + 攻击 (3暴 + 3暴伤 + 4攻)",
      desc: "特化暴击体系搭配，适合自身技能自带超高暴击增益的妮姬，追求大数字爆发。",
      targets: { crit_rate: 3, crit_damage: 3, atk: 4 },
      min_tiers: { crit_rate: 11, crit_damage: 11, atk: 11 }
    },
    {
      id: "custom",
      name: "⚙️ 自定义配置",
      desc: "按需自由配置各属性条数 (0~4) 与数值门槛 (T1~T15)。",
      targets: {},
      min_tiers: {}
    }
  ];

  function get_template_by_id(templateId) {
    return TARGET_TEMPLATES.find(t => t.id === templateId) || TARGET_TEMPLATES[1];
  }

  // =========================================================================
  // 3. Game Mechanics & Simulation (from core/mechanics.py)
  // =========================================================================

  function is_line_locked(line) {
    if (!line) return false;
    return Boolean(
      line.is_locked === true ||
      line.lock_type === "key" ||
      line.lock_type === "module" ||
      line.lock_type === "locked"
    );
  }

  class LineState {
    constructor(attribute = null, tier = 11, lock_type = "none") {
      this.attribute = attribute;
      this.tier = tier;
      this.lock_type = lock_type || "none";
      this._is_locked = (this.lock_type === "key" || this.lock_type === "module" || this.lock_type === "locked");
    }

    get is_locked() {
      return this._is_locked || this.lock_type === "key" || this.lock_type === "module" || this.lock_type === "locked";
    }

    set is_locked(val) {
      this._is_locked = Boolean(val);
      if (val) {
        if (!this.lock_type || this.lock_type === "none") {
          this.lock_type = "key";
        }
      } else {
        this.lock_type = "none";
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
      let lockType = "none";
      if (data.lock_type === "key" || data.lock_type === "module" || data.lock_type === "locked") {
        lockType = data.lock_type;
      } else if (data.is_locked || data.lock) {
        lockType = "key";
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

  class GearState {
    constructor(lines = null) {
      if (!lines) {
        this.lines = [new LineState(), new LineState(), new LineState()];
      } else {
        this.lines = lines.map(l => l.clone());
        while (this.lines.length < 3) {
          this.lines.push(new LineState());
        }
      }
    }

    get locked_count() {
      return this.lines.filter(l => l.is_locked).length;
    }

    get key_locked_count() {
      return this.lines.filter(l => l.lock_type === "key").length;
    }

    get module_locked_count() {
      return this.lines.filter(l => l.lock_type === "module").length;
    }

    get_roll_module_cost() {
      const locks = Math.min(this.locked_count, 2);
      return REROLL_MODULE_COST[locks] || 1;
    }

    get_lock_key_cost() {
      let keys = 0;
      let keyIdx = 1;
      for (const line of this.lines) {
        if (line.lock_type === "key") {
          keys += CUSTOM_LOCK_KEY_COST[keyIdx] || 0;
          keyIdx++;
        }
      }
      return keys;
    }

    clone() {
      return new GearState(this.lines);
    }

    to_dict() {
      return {
        lines: this.lines.map(l => l.to_dict())
      };
    }

    static from_dict(data) {
      if (!data) return new GearState();
      const rawLines = data.lines || [];
      const lines = rawLines.map(ld => LineState.from_dict(ld));
      return new GearState(lines);
    }
  }

  function draw_tier() {
    const r = Math.random();
    let cum = 0.0;
    for (let i = 0; i < TIER_WEIGHTS.length; i++) {
      cum += TIER_WEIGHTS[i];
      if (r <= cum || i === TIER_WEIGHTS.length - 1) {
        return i + 1;
      }
    }
    return 15;
  }

  function draw_tier_excluding(exclude_tier) {
    if (exclude_tier < 1 || exclude_tier > 15) return draw_tier();
    const remainingWeights = TIER_WEIGHTS.slice();
    remainingWeights[exclude_tier - 1] = 0.0;
    const totalRemaining = remainingWeights.reduce((a, b) => a + b, 0);
    if (totalRemaining <= 0) return draw_tier();

    const r = Math.random() * totalRemaining;
    let cum = 0.0;
    for (let i = 0; i < remainingWeights.length; i++) {
      cum += remainingWeights[i];
      if (r <= cum || i === remainingWeights.length - 1) {
        return i + 1;
      }
    }
    return 15;
  }

  function get_conditional_tier_probs(exclude_tier = null) {
    if (exclude_tier === null || exclude_tier < 1 || exclude_tier > 15) {
      return TIER_WEIGHTS.slice();
    }
    const weights = TIER_WEIGHTS.slice();
    weights[exclude_tier - 1] = 0.0;
    const total = weights.reduce((a, b) => a + b, 0);
    if (total <= 0) return TIER_WEIGHTS.slice();
    return weights.map(w => w / total);
  }

  function draw_attribute_without_replacement(weights_dict, drawn_attrs_set) {
    const pool = {};
    for (const [attr, w] of Object.entries(weights_dict)) {
      if (!drawn_attrs_set.has(attr)) {
        pool[attr] = w;
      }
    }
    const totalW = Object.values(pool).reduce((a, b) => a + b, 0);
    if (totalW === 0) return null;

    const r = Math.random() * totalW;
    let cum = 0.0;
    const entries = Object.entries(pool);
    for (let i = 0; i < entries.length; i++) {
      const [attr, w] = entries[i];
      cum += w;
      if (r <= cum || i === entries.length - 1) {
        return attr;
      }
    }
    return null;
  }

  function roll_change_effects(gear) {
    const gearObj = (gear instanceof GearState) ? gear : GearState.from_dict(gear);
    const new_lines = [];
    const locked_attrs = new Set();
    for (const l of gearObj.lines) {
      if (is_line_locked(l) && l.attribute) {
        locked_attrs.add(l.attribute);
      }
    }

    const drawn_in_this_roll = new Set(locked_attrs);

    for (let slot_idx = 0; slot_idx < 3; slot_idx++) {
      const old_line = gearObj.lines[slot_idx];

      if (is_line_locked(old_line)) {
        new_lines.push(old_line.clone());
        continue;
      }

      const p_open = SLOT_CHANCES[slot_idx];
      if (Math.random() > p_open) {
        new_lines.push(new LineState(null, 11, "none"));
        continue;
      }

      const drawn_attr = draw_attribute_without_replacement(ATTRIBUTE_WEIGHTS, drawn_in_this_roll);
      if (!drawn_attr) {
        new_lines.push(new LineState(null, 11, "none"));
        continue;
      }
      drawn_in_this_roll.add(drawn_attr);

      let drawn_tier = draw_tier();

      // 2026.09 (9月) Update Rule 1: Duplicate effect protection on Change Effects
      if (old_line.attribute === drawn_attr && old_line.tier === drawn_tier) {
        drawn_tier = draw_tier_excluding(old_line.tier);
      }

      new_lines.push(new LineState(drawn_attr, drawn_tier, "none"));
    }

    return new GearState(new_lines);
  }

  function roll_reset_attributes(gear) {
    const gearObj = (gear instanceof GearState) ? gear : GearState.from_dict(gear);
    const new_lines = [];
    for (let slot_idx = 0; slot_idx < 3; slot_idx++) {
      const line = gearObj.lines[slot_idx];
      if (is_line_locked(line) || !line.attribute) {
        new_lines.push(line.clone());
        continue;
      }

      // 2026.09 (9月) Update Rule 2: Duplicate value protection on Reset Attributes
      const new_tier = draw_tier_excluding(line.tier);
      new_lines.push(new LineState(line.attribute, new_tier, line.lock_type));
    }
    return new GearState(new_lines);
  }

  // =========================================================================
  // 4. Markov Decision Process (MDP) Solver (from core/mdp_solver.py)
  // =========================================================================

  function _prob_miss_grouped_draws(rem_draws, group_counts, cur_total) {
    if (rem_draws <= 0) return 1.0;
    if (cur_total <= 0) return 0.0;

    let prob = 0.0;
    for (let idx = 0; idx < group_counts.length; idx++) {
      const [w, cnt] = group_counts[idx];
      if (cnt <= 0) continue;
      const group_w = w * cnt;
      const draw_prob = group_w / cur_total;
      const next_groups = group_counts.map((item, j) => (j === idx ? [item[0], item[1] - 1] : item));
      prob += draw_prob * _prob_miss_grouped_draws(rem_draws - 1, next_groups, cur_total - w);
    }
    return prob;
  }

  function compute_prob_hitting_any_target(needed_attrs, target_slots, excluded_attrs) {
    const needSet = needed_attrs instanceof Set ? needed_attrs : new Set(needed_attrs || []);
    const exclSet = excluded_attrs instanceof Set ? excluded_attrs : new Set(excluded_attrs || []);
    if (needSet.size === 0 || !target_slots || target_slots.length === 0) {
      return 0.0;
    }

    const avail_weights = {};
    let total_pool_weight = 0;
    for (const [a, w] of Object.entries(ATTRIBUTE_WEIGHTS)) {
      if (!exclSet.has(a)) {
        avail_weights[a] = w;
        total_pool_weight += w;
      }
    }
    if (total_pool_weight === 0) return 0.0;

    let target_total_weight = 0;
    for (const a of needSet) {
      target_total_weight += avail_weights[a] || 0;
    }
    if (target_total_weight === 0) return 0.0;

    const weight_counts = new Map();
    for (const [a, w] of Object.entries(avail_weights)) {
      if (!needSet.has(a)) {
        weight_counts.set(w, (weight_counts.get(w) || 0) + 1);
      }
    }
    const non_target_groups = Array.from(weight_counts.entries()).sort((a, b) => a[0] - b[0]);

    const num_slots = target_slots.length;
    let total_prob = 0.0;

    for (let mask = 1; mask < (1 << num_slots); mask++) {
      const active_slots = [];
      let cfg_prob = 1.0;
      for (let i = 0; i < num_slots; i++) {
        const slot_idx = target_slots[i];
        const p_s = SLOT_CHANCES[slot_idx];
        if (mask & (1 << i)) {
          active_slots.push(slot_idx);
          cfg_prob *= p_s;
        } else {
          cfg_prob *= (1.0 - p_s);
        }
      }
      const k = active_slots.length;
      const p_miss = _prob_miss_grouped_draws(k, non_target_groups, total_pool_weight);
      total_prob += cfg_prob * (1.0 - p_miss);
    }

    return total_prob;
  }

  class SingleGearDPSolver {
    constructor(
      target_attrs,
      lock_mode = "smart",
      strategy_mode = "speed",
      secondary_pool = null,
      secondary_needed = 0,
      secondary_min_tier = 11,
      inventory_modules = null,
      inventory_keys = null,
      attr_urgencies = null,
      floor_safe_attrs = null
    ) {
      this.target_attrs = Object.assign({}, target_attrs || {});
      this.target_keys = Object.keys(this.target_attrs);
      this.lock_mode = lock_mode || "smart";
      this.strategy_mode = strategy_mode || "speed";
      this.secondary_pool = (secondary_pool || []).filter(a => !(a in this.target_attrs));
      this.secondary_needed = Math.max(0, parseInt(secondary_needed, 10) || 0);
      this.secondary_min_tier = Math.max(1, Math.min(15, parseInt(secondary_min_tier, 10) || 11));
      this.inventory_modules = inventory_modules;
      this.inventory_keys = inventory_keys;
      this.attr_urgencies = Object.assign({}, attr_urgencies || {});
      this.floor_safe_attrs = new Set(floor_safe_attrs || []);
    }

    _present_secondary_hits(gear, require_tier = false) {
      if (this.secondary_needed <= 0 || this.secondary_pool.length === 0) return 0;
      const secSet = new Set(this.secondary_pool);
      let count = 0;
      for (const line of gear.lines) {
        if (line.attribute && secSet.has(line.attribute) && !(line.attribute in this.target_attrs)) {
          if (!require_tier || line.tier >= this.secondary_min_tier) {
            count += 1;
          }
        }
      }
      return Math.min(this.secondary_needed, count);
    }

    is_target_satisfied(gear) {
      const present_sat = {};
      for (const k of this.target_keys) present_sat[k] = false;
      for (const line of gear.lines) {
        if (line.attribute && line.attribute in present_sat) {
          const min_t = this.target_attrs[line.attribute];
          if (line.tier >= min_t) present_sat[line.attribute] = true;
        }
      }
      if (!Object.values(present_sat).every(Boolean)) return false;
      if (this.secondary_needed > 0) {
        if (this._present_secondary_hits(gear, true) < this.secondary_needed) return false;
      }
      return true;
    }

    are_attributes_present(gear) {
      const present_attrs = new Set(gear.lines.filter(l => l.attribute).map(l => l.attribute));
      for (const k of this.target_keys) {
        if (!present_attrs.has(k)) return false;
      }
      if (this.secondary_needed > 0) {
        if (this._present_secondary_hits(gear, false) < this.secondary_needed) return false;
      }
      return true;
    }

    count_satisfied_targets(gear) {
      let count = 0;
      for (const [attr, min_t] of Object.entries(this.target_attrs)) {
        if (gear.lines.some(l => l.attribute === attr && l.tier >= min_t)) count += 1;
      }
      count += this._present_secondary_hits(gear, true);
      return count;
    }

    count_present_target_attributes(gear) {
      let count = 0;
      for (const attr of this.target_keys) {
        if (gear.lines.some(l => l.attribute === attr)) count += 1;
      }
      count += this._present_secondary_hits(gear, false);
      return count;
    }

    _slot_potential(slot_idx, line) {
      const attr = line.attribute;
      let min_t = 11;
      if (attr && attr in this.target_attrs) min_t = this.target_attrs[attr];
      else if (attr && this.secondary_pool.includes(attr)) min_t = this.secondary_min_tier;
      const urgency = (attr && attr in this.attr_urgencies) ? this.attr_urgencies[attr] : 1.0;
      return compute_slot_potential_score(
        slot_idx,
        attr,
        line.tier,
        this.target_keys,
        this.secondary_pool,
        min_t,
        urgency
      );
    }

    _rank_keeper_lines(gear, action_type) {
      const presentAttrs = new Set(gear.lines.filter(l => l.attribute).map(l => l.attribute));
      const missingPrimaryCount = this.target_keys.filter(k => !presentAttrs.has(k)).length;
      const emptyOrJunkHigh = [1, 2].some(idx => !gear.lines[idx].attribute || !(gear.lines[idx].attribute in this.target_attrs));

      const scored = [];
      gear.lines.forEach((line, idx) => {
        const is_perm = line.lock_type === "module" ? 1 : 0;
        const attr = line.attribute;
        const pot = this._slot_potential(idx, line);
        const is_pri = (attr && attr in this.target_attrs) ? 1 : 0;
        const is_sec = (attr && !is_pri && this.secondary_pool.includes(attr)) ? 1 : 0;

        if (action_type === "reset_attributes") {
          let keep = false;
          if (is_pri) {
            if (line.tier >= this.target_attrs[attr]) {
              if (is_perm || !this.floor_safe_attrs.has(attr) || line.tier >= 12) keep = true;
            }
          } else if (is_sec && this.secondary_needed > 0) {
            if (line.tier >= this.secondary_min_tier) {
              if (is_perm || this.secondary_min_tier > 1 || line.tier >= 12) keep = true;
            }
          } else if (is_perm && line.tier >= 12) {
            keep = true;
          }
          if (keep) {
            const is_target_line = (is_pri || (is_sec && this.secondary_needed > 0)) ? 1 : 0;
            scored.push({ tuple: [is_target_line, is_perm, is_pri, pot.score, idx], idx });
          }
        } else {
          let keep = false;
          if (is_perm) keep = true;
          else if (is_pri) {
            const min_t = this.target_attrs[attr];
            const lock_thresh = idx === 0 ? Math.max(min_t, 12) : 1;
            if (line.tier >= lock_thresh) keep = true;
          } else if (is_sec && this.secondary_needed > 0) {
            if (idx === 2 && line.tier >= Math.max(1, Math.min(11, this.secondary_min_tier - 3))) keep = true;
            else if (idx === 1 && missingPrimaryCount === 0 && !(emptyOrJunkHigh && missingPrimaryCount > 0)) {
              if (line.tier >= this.secondary_min_tier) keep = true;
            } else if (idx === 0 && missingPrimaryCount === 0 && line.tier >= 12) keep = true;
          }

          if (keep && !is_perm && is_sec && idx < 2 && missingPrimaryCount > 0 && !(gear.lines[2].attribute in this.target_attrs)) {
            keep = false;
          }
          if (keep) scored.push({ tuple: [is_perm, is_pri, pot.score, idx], idx });
        }
      });

      scored.sort((a, b) => (
        (b.tuple[0] - a.tuple[0]) ||
        (b.tuple[1] - a.tuple[1]) ||
        (b.tuple[2] - a.tuple[2]) ||
        (b.tuple[3] - a.tuple[3]) ||
        ((b.tuple[4] || 0) - (a.tuple[4] || 0))
      ));
      return scored.slice(0, 2).map(x => x.idx);
    }

    _solve_stage1_dp_graph(gear, initial_locks) {
      const initLockSet = initial_locks instanceof Set ? initial_locks : new Set(initial_locks || []);
      const present_attrs = new Set();
      for (const i of initLockSet) {
        if (gear.lines[i] && gear.lines[i].attribute) present_attrs.add(gear.lines[i].attribute);
      }

      const missing_pri_list = this.target_keys.filter(k => !present_attrs.has(k)).slice(0, 3);
      const pri_idx_map = {};
      missing_pri_list.forEach((k, idx) => { pri_idx_map[k] = idx; });
      const init_pri_mask = (1 << missing_pri_list.length) - 1;

      let locked_sec_count = 0;
      for (const i of initLockSet) {
        const attr = gear.lines[i] ? gear.lines[i].attribute : null;
        if (attr && this.secondary_pool.includes(attr) && !(attr in this.target_attrs)) {
          locked_sec_count += 1;
        }
      }
      const init_sec_left = Math.max(0, this.secondary_needed - locked_sec_count);

      let init_lock_mask = 0;
      for (const i of initLockSet) init_lock_mask |= (1 << i);

      if (init_pri_mask === 0 && init_sec_left === 0) {
        return {
          expected_rolls: 0.0,
          first_step_hit_prob: 1.0,
          first_lock_hold_rolls: 0.0,
          roll_modules_total: 0.0,
          roll_keys_extra: 0.0,
          init_key: `${init_lock_mask}|0|0`,
          state_graph: new Map(),
          is_empty: true
        };
      }

      const prob_blue_black = TIER_WEIGHTS.slice(11).reduce((a, b) => a + b, 0);
      const secSet = new Set(this.secondary_pool);
      const memo = new Map();
      const state_graph = new Map();
      const _lock_count = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
      const init_lock_count = Math.min(2, _lock_count(init_lock_mask));

      const solve_state = (lock_mask, pri_mask, sec_left) => {
        if (pri_mask === 0 && sec_left === 0) {
          return { rolls: 0.0, roll_mods: 0.0, roll_keys: 0.0, hit_prob: 1.0, hold_rolls: 0.0 };
        }
        const key = `${lock_mask}|${pri_mask}|${sec_left}`;
        if (memo.has(key)) return memo.get(key);

        if (memo.size >= 64) {
          const unlocked = [0, 1, 2].filter(s => !(lock_mask & (1 << s)));
          const locked_excl = new Set();
          missing_pri_list.forEach((a, b) => {
            if (!(pri_mask & (1 << b))) locked_excl.add(a);
          });
          const need_set = new Set();
          missing_pri_list.forEach((a, b) => {
            if (pri_mask & (1 << b)) need_set.add(a);
          });
          if (sec_left > 0) secSet.forEach(a => need_set.add(a));
          const p_h = Math.max(0.01, compute_prob_hitting_any_target(need_set, unlocked, locked_excl));
          const r = 1.0 / p_h;
          const lc = Math.min(2, _lock_count(lock_mask));
          const c_mod = REROLL_MODULE_COST[lc] || 1;
          return { rolls: r, roll_mods: r * c_mod, roll_keys: 0.0, hit_prob: p_h, hold_rolls: r };
        }

        const excluded = new Set(present_attrs);
        missing_pri_list.forEach((a, b) => {
          if (!(pri_mask & (1 << b))) excluded.add(a);
        });

        const unlocked_slots = [0, 1, 2].filter(s => !(lock_mask & (1 << s)));
        if (unlocked_slots.length === 0) {
          return { rolls: 0.0, roll_mods: 0.0, roll_keys: 0.0, hit_prob: 1.0, hold_rolls: 0.0 };
        }

        const needed_pri_now = missing_pri_list.filter((_, b) => (pri_mask & (1 << b)));
        const avail_weights = {};
        let avail_total_w = 0;
        for (const [a, w] of Object.entries(ATTRIBUTE_WEIGHTS)) {
          if (!excluded.has(a)) {
            avail_weights[a] = w;
            avail_total_w += w;
          }
        }
        if (avail_total_w <= 0) {
          return { rolls: 0.0, roll_mods: 0.0, roll_keys: 0.0, hit_prob: 1.0, hold_rolls: 0.0 };
        }

        const sec_w_counts = {};
        const junk_w_counts = {};
        for (const [a, w] of Object.entries(avail_weights)) {
          if (needed_pri_now.includes(a)) continue;
          if (sec_left > 0 && secSet.has(a)) sec_w_counts[w] = (sec_w_counts[w] || 0) + 1;
          else junk_w_counts[w] = (junk_w_counts[w] || 0) + 1;
        }

        const transitions = new Map();
        const _add_trans = (nl, np, ns, pr) => {
          if (pr <= 0.0) return;
          const tk = `${nl}|${np}|${ns}`;
          transitions.set(tk, (transitions.get(tk) || 0.0) + pr);
        };

        const enum_draws = (idx_slot, active_slots, cur_total_w, rem_pri_mask, rem_sec, s_counts, j_counts, cur_prob, cur_lock_mask) => {
          if (cur_prob <= 1e-12) return;
          if (idx_slot === active_slots.length) {
            if (rem_pri_mask === 0 && rem_sec === 0) {
              _add_trans(cur_lock_mask, 0, 0, cur_prob);
              return;
            }
            const l_cnt = _lock_count(cur_lock_mask);
            let final_l = cur_lock_mask;
            if (l_cnt > 2) {
              const keep_bits = [0, 1, 2]
                .filter(b => (cur_lock_mask & (1 << b)))
                .sort((a, b) => (((lock_mask & (1 << b)) ? 1 : 0) - ((lock_mask & (1 << a)) ? 1 : 0)) || (b - a))
                .slice(0, 2);
              final_l = 0;
              for (const b of keep_bits) final_l |= (1 << b);
            }
            _add_trans(final_l, rem_pri_mask, rem_sec, cur_prob);
            return;
          }

          const slot_id = active_slots[idx_slot];
          if (cur_total_w <= 0) {
            enum_draws(idx_slot + 1, active_slots, cur_total_w, rem_pri_mask, rem_sec, s_counts, j_counts, cur_prob, cur_lock_mask);
            return;
          }

          for (const attr of needed_pri_now) {
            const b_idx = pri_idx_map[attr];
            if (!(rem_pri_mask & (1 << b_idx))) continue;
            const w = avail_weights[attr];
            const p_draw = w / cur_total_w;
            const next_pri_m = rem_pri_mask & ~(1 << b_idx);

            if (slot_id > 0) {
              enum_draws(idx_slot + 1, active_slots, cur_total_w - w, next_pri_m, rem_sec, s_counts, j_counts, cur_prob * p_draw, cur_lock_mask | (1 << slot_id));
            } else {
              if (next_pri_m === 0 && rem_sec === 0) {
                enum_draws(idx_slot + 1, active_slots, cur_total_w - w, 0, 0, s_counts, j_counts, cur_prob * p_draw, cur_lock_mask | (1 << slot_id));
              } else {
                enum_draws(idx_slot + 1, active_slots, cur_total_w - w, next_pri_m, rem_sec, s_counts, j_counts, cur_prob * p_draw * prob_blue_black, cur_lock_mask | (1 << slot_id));
                enum_draws(idx_slot + 1, active_slots, cur_total_w - w, rem_pri_mask, rem_sec, s_counts, j_counts, cur_prob * p_draw * (1.0 - prob_blue_black), cur_lock_mask);
              }
            }
          }

          if (rem_sec > 0) {
            for (const [wKey, cnt] of Object.entries(s_counts)) {
              if (cnt <= 0) continue;
              const w = Number(wKey);
              const p_draw = (w * cnt) / cur_total_w;
              const next_sc = Object.assign({}, s_counts);
              next_sc[wKey] = cnt - 1;
              const can_keep_sec = (slot_id === 2) || (slot_id === 1 && rem_pri_mask === 0);
              if (can_keep_sec || (rem_pri_mask === 0 && rem_sec - 1 === 0)) {
                enum_draws(idx_slot + 1, active_slots, cur_total_w - w, rem_pri_mask, rem_sec - 1, next_sc, j_counts, cur_prob * p_draw, cur_lock_mask | (1 << slot_id));
              } else {
                enum_draws(idx_slot + 1, active_slots, cur_total_w - w, rem_pri_mask, rem_sec, next_sc, j_counts, cur_prob * p_draw, cur_lock_mask);
              }
            }
          }

          for (const [wKey, cnt] of Object.entries(j_counts)) {
            if (cnt <= 0) continue;
            const w = Number(wKey);
            const p_draw = (w * cnt) / cur_total_w;
            const next_jc = Object.assign({}, j_counts);
            next_jc[wKey] = cnt - 1;
            enum_draws(idx_slot + 1, active_slots, cur_total_w - w, rem_pri_mask, rem_sec, s_counts, next_jc, cur_prob * p_draw, cur_lock_mask);
          }
        };

        const num_u = unlocked_slots.length;
        for (let s_mask = 0; s_mask < (1 << num_u); s_mask++) {
          const active = [];
          let cfg_p = 1.0;
          for (let i = 0; i < num_u; i++) {
            const sid = unlocked_slots[i];
            const ps = SLOT_CHANCES[sid];
            if (s_mask & (1 << i)) {
              active.push(sid);
              cfg_p *= ps;
            } else {
              cfg_p *= (1.0 - ps);
            }
          }
          active.sort((a, b) => b - a);
          if (active.length === 0) {
            _add_trans(lock_mask, pri_mask, sec_left, cfg_p);
          } else {
            enum_draws(0, active, avail_total_w, pri_mask, sec_left, sec_w_counts, junk_w_counts, cfg_p, lock_mask);
          }
        }

        const p_stay = transitions.get(key) || 0.0;
        const p_advance = Math.max(1e-6, 1.0 - p_stay);
        const exp_stay_rolls = 1.0 / p_advance;

        const cur_locks = Math.min(2, _lock_count(lock_mask));
        const roll_mod_cost = REROLL_MODULE_COST[cur_locks] || 1;
        let roll_key_cost = 0.0;
        if (this.lock_mode !== "module" && cur_locks > init_lock_count) {
          for (let lk_pos = init_lock_count + 1; lk_pos <= cur_locks; lk_pos++) {
            roll_key_cost += CUSTOM_LOCK_KEY_COST[lk_pos];
          }
        }

        let total_rolls = exp_stay_rolls;
        let total_mods = exp_stay_rolls * roll_mod_cost;
        let total_keys = exp_stay_rolls * roll_key_cost;

        for (const [next_key, tr_prob] of transitions.entries()) {
          if (next_key === key) continue;
          const cond_prob = tr_prob / p_advance;
          const [nl, np, ns] = next_key.split("|").map(Number);
          const child = solve_state(nl, np, ns);
          total_rolls += cond_prob * child.rolls;
          total_mods += cond_prob * child.roll_mods;
          total_keys += cond_prob * child.roll_keys;
        }

        state_graph.set(key, { transitions, p_stay, p_advance, c_mod_i: Math.round(roll_mod_cost) });
        const res = {
          rolls: total_rolls,
          roll_mods: total_mods,
          roll_keys: total_keys,
          hit_prob: Math.min(1.0, p_advance),
          hold_rolls: exp_stay_rolls
        };
        memo.set(key, res);
        return res;
      };

      const dp_res = solve_state(init_lock_mask, init_pri_mask, init_sec_left);
      return {
        expected_rolls: dp_res.rolls,
        first_step_hit_prob: dp_res.hit_prob,
        first_lock_hold_rolls: dp_res.hold_rolls,
        roll_modules_total: dp_res.roll_mods,
        roll_keys_extra: dp_res.roll_keys,
        init_key: `${init_lock_mask}|${init_pri_mask}|${init_sec_left}`,
        state_graph,
        is_empty: false
      };
    }

    _eval_stage1_pmf(graph_info, terminal_pmf, cap) {
      const term_vec = new Float64Array(cap + 1);
      if (terminal_pmf) {
        const copyLen = Math.min(cap + 1, terminal_pmf.length);
        for (let i = 0; i < copyLen; i++) term_vec[i] = terminal_pmf[i];
      }
      if (graph_info.is_empty) return term_vec;

      const state_graph = graph_info.state_graph;
      const pmf_memo = new Map();

      const _dag_pmf = (key) => {
        const parts = key.split("|").map(Number);
        const lm = parts[0], pm = parts[1], sl = parts[2];
        if (pm === 0 && sl === 0) return term_vec;
        if (pmf_memo.has(key)) return pmf_memo.get(key);

        if (!state_graph.has(key)) {
          const lc = Math.min(2, (lm & 1) + ((lm >> 1) & 1) + ((lm >> 2) & 1));
          const c_fb = REROLL_MODULE_COST[lc] || 1;
          const p_fb = Math.max(0.01, Math.min(1.0, graph_info.first_step_hit_prob || 0.1));
          const arr_fb = new Float64Array(cap + 1);
          for (let m = c_fb; m <= cap; m++) {
            arr_fb[m] = p_fb * term_vec[m - c_fb] + (1.0 - p_fb) * arr_fb[m - c_fb];
          }
          pmf_memo.set(key, arr_fb);
          return arr_fb;
        }

        const node = state_graph.get(key);
        const non_stay = [];
        let sum_non_stay = 0.0;
        for (const [nk, tp] of node.transitions.entries()) {
          if (nk !== key) {
            non_stay.push([nk, tp]);
            sum_non_stay += tp;
          }
        }
        if (sum_non_stay <= 0.0) {
          pmf_memo.set(key, term_vec);
          return term_vec;
        }

        const child_pmf = new Float64Array(cap + 1);
        for (const [nk, tp] of non_stay) {
          const w_c = tp / sum_non_stay;
          const src = _dag_pmf(nk);
          for (let m = 0; m <= cap; m++) {
            const v = src[m];
            if (v > 0.0) child_pmf[m] += w_c * v;
          }
        }

        const arr = new Float64Array(cap + 1);
        const p_adv_eff = Math.max(1e-6, 1.0 - node.p_stay);
        const c_i = node.c_mod_i;
        for (let m = c_i; m <= cap; m++) {
          arr[m] = p_adv_eff * child_pmf[m - c_i] + node.p_stay * arr[m - c_i];
        }
        pmf_memo.set(key, arr);
        return arr;
      };

      return _dag_pmf(graph_info.init_key);
    }

    _compute_stage1_dp(gear, initial_locks) {
      const info = this._solve_stage1_dp_graph(gear, initial_locks);
      return {
        expected_rolls: info.expected_rolls,
        first_step_hit_prob: info.first_step_hit_prob,
        first_lock_hold_rolls: info.first_lock_hold_rolls,
        roll_modules_total: info.roll_modules_total,
        roll_keys_extra: info.roll_keys_extra
      };
    }

    _average_retry_prob_for_tier(min_t) {
      if (min_t <= 1) return 1.0;
      const fail_weights = [];
      for (let t = 1; t < min_t; t++) fail_weights.push(TIER_WEIGHTS[t - 1]);
      const sum_fw = fail_weights.reduce((a, b) => a + b, 0);
      if (sum_fw <= 0) return 1.0;
      let p_retry = 0.0;
      for (let ti = 0; ti < fail_weights.length; ti++) {
        const c_probs = get_conditional_tier_probs(ti + 1);
        p_retry += (fail_weights[ti] / sum_fw) * c_probs.slice(min_t - 1).reduce((a, b) => a + b, 0);
      }
      return Math.max(0.01, Math.min(1.0, p_retry));
    }

    _solve_stage2_from_unmet_specs(unmet_specs, base_locks, compute_pmf = true, max_cost = null) {
      const n_unmet = unmet_specs.length;
      if (n_unmet === 0) {
        const cap = (max_cost !== null && max_cost !== undefined) ? parseInt(max_cost, 10) : 0;
        let zeroPmf = [];
        if (compute_pmf) {
          zeroPmf = new Float64Array(cap + 1);
          zeroPmf[0] = 1.0;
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
          pmf: zeroPmf
        };
      }

      const bLocks = Math.min(2, Math.max(0, parseInt(base_locks, 10) || 0));
      const _extra_lock_key_cost = (num_l) => {
        if (this.lock_mode === "module" || num_l <= bLocks) return 0.0;
        let cost = 0.0;
        for (let lk_pos = bLocks + 1; lk_pos <= Math.min(2, num_l); lk_pos++) {
          cost += CUSTOM_LOCK_KEY_COST[lk_pos];
        }
        return cost;
      };

      const v_retry_rolls = { 0: 0.0 };
      const v_retry_mods = { 0: 0.0 };
      const v_retry_extra_keys = { 0: 0.0 };
      const trans_cache = {};

      for (let mask = 1; mask < (1 << n_unmet); mask++) {
        const bits = [];
        for (let i = 0; i < n_unmet; i++) {
          if (mask & (1 << i)) bits.push(i);
        }
        const cur_locks = Math.min(2, bLocks + (n_unmet - bits.length));
        const c_mod = REROLL_MODULE_COST[cur_locks] || 1;
        const c_extra_key = _extra_lock_key_cost(cur_locks);

        let p_stay = 0.0;
        let sum_child_r = 0.0;
        let sum_child_m = 0.0;
        let sum_child_k = 0.0;
        const children_list = [];

        const k_len = bits.length;
        for (let h_mask = 0; h_mask < (1 << k_len); h_mask++) {
          let trans_p = 1.0;
          let next_mask = mask;
          for (let bi = 0; bi < k_len; bi++) {
            const p_s = unmet_specs[bits[bi]][1];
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

        const denom = Math.max(1e-6, 1.0 - p_stay);
        v_retry_rolls[mask] = (1.0 + sum_child_r) / denom;
        v_retry_mods[mask] = (c_mod + sum_child_m) / denom;
        v_retry_extra_keys[mask] = (c_extra_key + sum_child_k) / denom;
        trans_cache[mask] = { c_mod_i: c_mod, p_stay, denom, children_list };
      }

      const full_mask = (1 << n_unmet) - 1;
      const c_mod_0 = REROLL_MODULE_COST[bLocks] || 1;
      const c_extra_key_0 = _extra_lock_key_cost(bLocks);

      let exp_r = 1.0;
      let exp_m = c_mod_0;
      let exp_extra_k = c_extra_key_0;
      const init_children = [];

      for (let h_mask = 0; h_mask < (1 << n_unmet); h_mask++) {
        let trans_p = 1.0;
        let next_mask = full_mask;
        for (let bi = 0; bi < n_unmet; bi++) {
          const p_init = unmet_specs[bi][0];
          if (h_mask & (1 << bi)) {
            trans_p *= p_init;
            next_mask &= ~(1 << bi);
          } else {
            trans_p *= (1.0 - p_init);
          }
        }
        if (trans_p > 0.0) init_children.push([next_mask, trans_p]);
        if (next_mask > 0) {
          exp_r += trans_p * v_retry_rolls[next_mask];
          exp_m += trans_p * v_retry_mods[next_mask];
          exp_extra_k += trans_p * v_retry_extra_keys[next_mask];
        }
      }

      let prod_miss_0 = 1.0;
      let prod_miss_r = 1.0;
      for (const [p_i, p_r] of unmet_specs) {
        prod_miss_0 *= (1.0 - p_i);
        prod_miss_r *= (1.0 - p_r);
      }
      const p0_any = Math.max(1e-6, Math.min(1.0, 1.0 - prod_miss_0));
      const pr_any = Math.max(1e-6, Math.min(1.0, 1.0 - prod_miss_r));
      const next_hit_rolls = 1.0 + (1.0 - p0_any) / pr_any;
      const next_hit_mods = next_hit_rolls * c_mod_0;
      const next_hit_p50_mods = geometric_quantile_rolls(p0_any, pr_any, 0.50) * c_mod_0;
      const next_hit_p90_mods = geometric_quantile_rolls(p0_any, pr_any, 0.90) * c_mod_0;
      const next_hit_p95_mods = geometric_quantile_rolls(p0_any, pr_any, 0.95) * c_mod_0;

      let s2_pmf = [];
      if (compute_pmf) {
        const cap = (max_cost !== null && max_cost !== undefined)
          ? parseInt(max_cost, 10)
          : Math.min(3000, Math.max(240, Math.ceil(3.6 * exp_m + 80)));
        const pmf_retry = {};
        const baseVec = new Float64Array(cap + 1);
        baseVec[0] = 1.0;
        pmf_retry[0] = baseVec;

        for (let mask = 1; mask < (1 << n_unmet); mask++) {
          const { c_mod_i, p_stay, children_list } = trans_cache[mask];
          let sum_child_p = 0.0;
          for (const [, tp] of children_list) sum_child_p += tp;
          const child_pmf = new Float64Array(cap + 1);
          if (sum_child_p > 0.0) {
            for (const [n_mask, tp] of children_list) {
              const w_c = tp / sum_child_p;
              const src = pmf_retry[n_mask];
              for (let m = 0; m <= cap; m++) {
                const v = src[m];
                if (v > 0.0) child_pmf[m] += w_c * v;
              }
            }
          }
          const arr = new Float64Array(cap + 1);
          const p_adv_eff = Math.max(1e-6, 1.0 - p_stay);
          for (let m = c_mod_i; m <= cap; m++) {
            arr[m] = p_adv_eff * child_pmf[m - c_mod_i] + p_stay * arr[m - c_mod_i];
          }
          pmf_retry[mask] = arr;
        }

        s2_pmf = new Float64Array(cap + 1);
        for (const [n_mask, tp] of init_children) {
          const src = pmf_retry[n_mask];
          for (let m = c_mod_0; m <= cap; m++) {
            const v = src[m - c_mod_0];
            if (v > 0.0) s2_pmf[m] += tp * v;
          }
        }
      }

      return {
        n_unmet,
        expected_rolls: exp_r,
        expected_modules_rolls: exp_m,
        extra_keys_rolls: exp_extra_k,
        next_hit_rolls,
        next_hit_modules: next_hit_mods,
        next_hit_p50_modules: next_hit_p50_mods,
        next_hit_p90_modules: next_hit_p90_mods,
        next_hit_p95_modules: next_hit_p95_mods,
        pmf: s2_pmf
      };
    }

    _compute_stage2_markov(gear, fixed_locks, compute_pmf = true, max_cost = null) {
      const fixedSet = fixed_locks instanceof Set ? fixed_locks : new Set(fixed_locks || []);
      const unmet_specs = [];

      gear.lines.forEach((line, idx) => {
        if (fixedSet.has(idx)) return;
        const attr = line.attribute;
        if (!attr) return;
        let min_t;
        if (attr in this.target_attrs) min_t = this.target_attrs[attr];
        else if (this.secondary_needed > 0 && this.secondary_pool.includes(attr)) min_t = this.secondary_min_tier;
        else return;

        if (line.tier < min_t) {
          const cond_init = get_conditional_tier_probs(line.tier);
          const p_init = Math.max(0.01, Math.min(1.0, cond_init.slice(min_t - 1).reduce((a, b) => a + b, 0)));
          const p_retry = this._average_retry_prob_for_tier(min_t);
          unmet_specs.push([p_init, p_retry]);
        }
      });

      const base_locks = Math.min(2, fixedSet.size);
      return this._solve_stage2_from_unmet_specs(unmet_specs, base_locks, compute_pmf, max_cost);
    }

    _compute_post_stage1_stage2_mixture(gear, lock_indices, compute_pmf = false, max_cost = null) {
      const lockSet = lock_indices instanceof Set ? lock_indices : new Set(lock_indices || []);
      const locked_attrs = new Set();
      for (const i of lockSet) {
        if (gear.lines[i] && gear.lines[i].attribute) locked_attrs.add(gear.lines[i].attribute);
      }
      const needed_primary = this.target_keys.filter(k => !locked_attrs.has(k));

      let fixed_met_locks = 0;
      let fixed_perm_met = 0;
      let locked_sec_count = 0;
      const certain_unmet_specs = [];
      let uncertain_items = [];

      for (const i of lockSet) {
        const line = gear.lines[i];
        const attr = line ? line.attribute : null;
        if (!attr) continue;
        const is_perm = line.lock_type === "module";
        if (attr in this.target_attrs) {
          const min_t = this.target_attrs[attr];
          const needs_lk = is_perm || !this.floor_safe_attrs.has(attr) || line.tier >= 12;
          if (line.tier >= min_t) {
            if (needs_lk) {
              fixed_met_locks += 1;
              if (is_perm) fixed_perm_met += 1;
            }
          } else {
            const cond_init = get_conditional_tier_probs(line.tier);
            const p_init = Math.max(0.01, Math.min(1.0, cond_init.slice(min_t - 1).reduce((a, b) => a + b, 0)));
            const p_retry = this._average_retry_prob_for_tier(min_t);
            certain_unmet_specs.push([p_init, p_retry]);
          }
        } else if (this.secondary_needed > 0 && this.secondary_pool.includes(attr)) {
          locked_sec_count += 1;
          const sec_t = this.secondary_min_tier;
          const needs_lk = is_perm || sec_t > 1 || line.tier >= 12;
          if (line.tier >= sec_t) {
            if (needs_lk) {
              fixed_met_locks += 1;
              if (is_perm) fixed_perm_met += 1;
            }
          } else {
            const cond_init = get_conditional_tier_probs(line.tier);
            const p_init = Math.max(0.01, Math.min(1.0, cond_init.slice(sec_t - 1).reduce((a, b) => a + b, 0)));
            const p_retry = this._average_retry_prob_for_tier(sec_t);
            certain_unmet_specs.push([p_init, p_retry]);
          }
        }
      }

      for (const attr of needed_primary) {
        const min_t = this.target_attrs[attr];
        const needs_lk = !this.floor_safe_attrs.has(attr) || min_t >= 12;
        if (min_t <= 1) {
          if (needs_lk) fixed_met_locks += 1;
        } else {
          const p_ok = TIER_WEIGHTS.slice(min_t - 1).reduce((a, b) => a + b, 0);
          const fail_prob = Math.max(0.0, Math.min(1.0, 1.0 - p_ok));
          const p_retry = this._average_retry_prob_for_tier(min_t);
          uncertain_items.push([fail_prob, p_retry, p_retry, needs_lk]);
        }
      }

      const rem_sec = Math.max(0, this.secondary_needed - locked_sec_count);
      for (let s = 0; s < rem_sec; s++) {
        const sec_t = this.secondary_min_tier;
        if (sec_t > 1) {
          const p_ok = TIER_WEIGHTS.slice(sec_t - 1).reduce((a, b) => a + b, 0);
          const fail_prob = Math.max(0.0, Math.min(1.0, 1.0 - p_ok));
          const p_retry = this._average_retry_prob_for_tier(sec_t);
          uncertain_items.push([fail_prob, p_retry, p_retry, true]);
        }
      }

      if (uncertain_items.length > 3) uncertain_items = uncertain_items.slice(0, 3);
      const n_unc = uncertain_items.length;
      const cap = (compute_pmf && max_cost !== null && max_cost !== undefined) ? parseInt(max_cost, 10) : 0;
      const mix_pmf = compute_pmf ? new Float64Array(cap + 1) : [];
      let exp_s2_rolls = 0.0;
      let exp_s2_mods = 0.0;
      let exp_s2_keys = 0.0;

      for (let u_mask = 0; u_mask < (1 << n_unc); u_mask++) {
        let prob_u = 1.0;
        const unmet_specs_u = certain_unmet_specs.slice();
        let met_locks_u = fixed_met_locks;
        for (let bi = 0; bi < n_unc; bi++) {
          const [fp, p_i, p_r, needs_lk] = uncertain_items[bi];
          if (u_mask & (1 << bi)) {
            prob_u *= fp;
            unmet_specs_u.push([p_i, p_r]);
          } else {
            prob_u *= (1.0 - fp);
            if (needs_lk) met_locks_u += 1;
          }
        }
        if (prob_u <= 1e-12) continue;

        const base_locks_u = Math.min(2, met_locks_u);
        const res_u = this._solve_stage2_from_unmet_specs(
          unmet_specs_u,
          base_locks_u,
          compute_pmf,
          compute_pmf ? cap : null
        );
        exp_s2_rolls += prob_u * res_u.expected_rolls;
        exp_s2_mods += prob_u * res_u.expected_modules_rolls;

        let keys_u = 0.0;
        if (this.lock_mode !== "module" && res_u.expected_rolls > 0.0) {
          let base_k_cost = 0.0;
          for (let pos = fixed_perm_met + 1; pos <= base_locks_u; pos++) {
            base_k_cost += CUSTOM_LOCK_KEY_COST[pos] || 0;
          }
          if (this.lock_mode === "key" || res_u.expected_rolls <= 3.0) {
            keys_u = base_k_cost * res_u.expected_rolls + res_u.extra_keys_rolls;
          } else {
            keys_u = res_u.extra_keys_rolls;
          }
        }
        exp_s2_keys += prob_u * keys_u;

        if (compute_pmf) {
          const pmf_u = res_u.pmf;
          for (let m = 0; m <= cap; m++) {
            const v = pmf_u[m];
            if (v > 0.0) mix_pmf[m] += prob_u * v;
          }
        }
      }

      return {
        expected_rolls: exp_s2_rolls,
        expected_modules: exp_s2_mods,
        expected_keys: exp_s2_keys,
        pmf: mix_pmf
      };
    }

    resolve_slot_lock_types(gear, ordered_lock_indices, action_type, stage1_rolls = 0.0, stage2_rolls = 0.0) {
      const lambda_eff = compute_effective_exchange_rate(
        this.inventory_modules,
        this.inventory_keys,
        stage1_rolls + stage2_rolls
      );

      const sorted_slots = ordered_lock_indices.slice(0, 2).sort((a, b) => {
        const permA = gear.lines[a].lock_type === "module" ? 1 : 0;
        const permB = gear.lines[b].lock_type === "module" ? 1 : 0;
        if (permB !== permA) return permB - permA;
        const priA = (gear.lines[a].attribute && gear.lines[a].attribute in this.target_attrs) ? 1 : 0;
        const priB = (gear.lines[b].attribute && gear.lines[b].attribute in this.target_attrs) ? 1 : 0;
        if (priB !== priA) return priB - priA;
        return this._slot_potential(b, gear.lines[b]).score - this._slot_potential(a, gear.lines[a]).score;
      });

      const resolved = {};
      sorted_slots.forEach((slot_idx, posIdx) => {
        const pos = posIdx + 1;
        const line = gear.lines[slot_idx];
        const attr = line.attribute;
        const k_per_roll = CUSTOM_LOCK_KEY_COST[pos];
        const f_mod = CUSTOM_MODULE_PERM_LOCK_COST[pos];
        const is_pri = Boolean(attr && attr in this.target_attrs);
        const min_t = is_pri
          ? this.target_attrs[attr]
          : (this.secondary_pool.includes(attr) ? this.secondary_min_tier : 11);
        const slot_met = Boolean(attr && (is_pri || this.secondary_pool.includes(attr)) && line.tier >= min_t);
        const is_blue_black = line.tier >= 12;

        if (line.lock_type === "module") {
          resolved[slot_idx] = {
            lock_type: "module",
            existing_perm: true,
            lock_pos: pos,
            perm_module_fee: 0,
            key_per_roll: 0,
            n_hold: 0.0,
            lambda_eff,
            gamma_flex: 1.0,
            reason: "已有🔷永久锁 (0新增成本)"
          };
          return;
        }

        if (this.lock_mode === "key") {
          resolved[slot_idx] = {
            lock_type: "key",
            existing_perm: false,
            lock_pos: pos,
            perm_module_fee: 0,
            key_per_roll: k_per_roll,
            n_hold: Number((stage1_rolls + stage2_rolls).toFixed(2)),
            lambda_eff,
            gamma_flex: 1.0,
            reason: `纯钥匙模式: ${k_per_roll} 钥匙/抽`
          };
          return;
        }

        if (this.lock_mode === "module") {
          if (action_type === "reset_attributes" && !slot_met) {
            resolved[slot_idx] = {
              lock_type: "key",
              existing_perm: false,
              lock_pos: pos,
              perm_module_fee: 0,
              key_per_roll: k_per_roll,
              n_hold: Number(stage2_rolls.toFixed(2)),
              lambda_eff,
              gamma_flex: 99.0,
              reason: "未达标数值禁永锁 ➔ 🔑钥匙暂保"
            };
          } else {
            resolved[slot_idx] = {
              lock_type: "module",
              existing_perm: false,
              lock_pos: pos,
              perm_module_fee: f_mod,
              key_per_roll: 0,
              n_hold: Number((stage1_rolls + stage2_rolls).toFixed(2)),
              lambda_eff,
              gamma_flex: 1.0,
              reason: `纯模块模式: 首付 ${f_mod} 石`
            };
          }
          return;
        }

        if (action_type === "reset_attributes" && !slot_met) {
          resolved[slot_idx] = {
            lock_type: "key",
            existing_perm: false,
            lock_pos: pos,
            perm_module_fee: 0,
            key_per_roll: k_per_roll,
            n_hold: Number(stage2_rolls.toFixed(2)),
            lambda_eff,
            gamma_flex: 99.0,
            reason: `洗数值未达T${min_t}护栏 ➔ 🔑钥匙暂保`
          };
          return;
        }

        let n_hold;
        if (action_type === "reset_attributes") {
          n_hold = stage2_rolls;
        } else {
          n_hold = (slot_met || is_blue_black) ? (stage1_rolls + stage2_rolls) : stage1_rolls;
        }

        let gamma_flex;
        if (!is_pri) gamma_flex = 2.00;
        else if (slot_idx === 2 || is_blue_black) gamma_flex = 1.00;
        else if (slot_idx === 1) gamma_flex = 1.35;
        else gamma_flex = this.strategy_mode === "ceiling" ? Infinity : 1.60;

        const key_total_ev = n_hold * k_per_roll;
        const mod_equiv_thresh = f_mod * lambda_eff * gamma_flex;

        if (key_total_ev > mod_equiv_thresh) {
          resolved[slot_idx] = {
            lock_type: "module",
            existing_perm: false,
            lock_pos: pos,
            perm_module_fee: f_mod,
            key_per_roll: 0,
            n_hold: Number(n_hold.toFixed(2)),
            lambda_eff,
            gamma_flex: gamma_flex === Infinity ? 999.0 : gamma_flex,
            reason: `预期锁持${n_hold.toFixed(1)}抽, 钥匙EV≈${key_total_ev.toFixed(0)} > ${mod_equiv_thresh.toFixed(0)}门槛 ➔ 🔷省钥匙`
          };
        } else {
          resolved[slot_idx] = {
            lock_type: "key",
            existing_perm: false,
            lock_pos: pos,
            perm_module_fee: 0,
            key_per_roll: k_per_roll,
            n_hold: Number(n_hold.toFixed(2)),
            lambda_eff,
            gamma_flex: gamma_flex === Infinity ? 999.0 : gamma_flex,
            reason: `预期锁持${n_hold.toFixed(1)}抽 (≤盈亏线), 🔑仅${k_per_roll}钥/抽免首付${f_mod}石`
          };
        }
      });

      return resolved;
    }

    _empty_cost_budget(status = "satisfied") {
      return {
        status,
        short_term: {
          kind: "satisfied",
          label: "已达标",
          expected_modules: 0.0,
          p50_modules: 0,
          p90_modules: 0,
          p95_modules: 0,
          expected_keys: 0,
          distribution: null
        },
        graduation: {
          label: "已毕业",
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
        formula_modules: "0.0 + 0.0 = 0.0",
        formula_keys: "0 + 0 = 0",
        next_milestone_modules: 0.0,
        key_cost_per_roll: 0,
        perm_module_lock_cost: 0,
        lock_details: {},
        cost_budget: this._empty_cost_budget("satisfied"),
        exact_cdf_prob: 1.0,
        _grad_pmf: [1.0],
        _grad_shift: 0
      };
    }

    evaluate_lock_candidate_cost(gear, lock_indices, action_type, resolved_locks = null) {
      const lockSet = lock_indices instanceof Set ? lock_indices : new Set(lock_indices || []);
      const num_locks = lockSet.size;
      const module_cost_per_roll = REROLL_MODULE_COST[Math.min(num_locks, 2)] || 1;
      const ordered_locks = Array.from(lockSet).sort((a, b) => {
        const permA = gear.lines[a].lock_type === "module" ? 1 : 0;
        const permB = gear.lines[b].lock_type === "module" ? 1 : 0;
        if (permB !== permA) return permB - permA;
        const priA = (gear.lines[a].attribute && gear.lines[a].attribute in this.target_attrs) ? 1 : 0;
        const priB = (gear.lines[b].attribute && gear.lines[b].attribute in this.target_attrs) ? 1 : 0;
        if (priB !== priA) return priB - priA;
        return this._slot_potential(b, gear.lines[b]).score - this._slot_potential(a, gear.lines[a]).score;
      });

      if (this.is_target_satisfied(gear)) {
        return this._satisfied_cost_result();
      }

      if (action_type === "reset_attributes") {
        const s2_data = this._compute_stage2_markov(gear, lockSet, true);
        const s2_rolls = s2_data.expected_rolls;
        if (s2_rolls <= 0) {
          return this._satisfied_cost_result();
        }

        const lock_map = resolved_locks || this.resolve_slot_lock_types(gear, ordered_locks, "reset_attributes", 0.0, s2_rolls);
        const perm_fee = Object.values(lock_map).reduce((s, info) => s + info.perm_module_fee, 0);
        const key_per_roll_0 = Object.values(lock_map).reduce((s, info) => s + info.key_per_roll, 0);

        const x_mod = 0.0;
        const x_key = 0;
        const y_mod = Number((perm_fee + s2_data.expected_modules_rolls).toFixed(1));
        const y_key = Math.round(s2_rolls * key_per_roll_0 + s2_data.extra_keys_rolls);
        const z_mod = Number((x_mod + y_mod).toFixed(1));
        const z_key = x_key + y_key;

        const grad_pmf = s2_data.pmf;
        const shift = Math.round(perm_fee);
        const grad_p50 = pmf_quantile(grad_pmf, 0.50, shift, module_cost_per_roll);
        const grad_p90 = Math.max(grad_p50, pmf_quantile(grad_pmf, 0.90, shift, module_cost_per_roll));
        const grad_p95 = Math.max(grad_p90, pmf_quantile(grad_pmf, 0.95, shift, module_cost_per_roll));

        let st_exp_mods, st_p50, st_p90, st_p95, st_exp_keys, same_as_short;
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

        const grad_dist = summarize_pmf_distribution(grad_pmf, shift, z_mod, 32, this.inventory_modules);

        const cost_budget = {
          status: "stage2",
          short_term: {
            kind: "next_tier_hit",
            label: "下1条达标",
            expected_modules: st_exp_mods,
            p50_modules: st_p50,
            p90_modules: st_p90,
            p95_modules: st_p95,
            expected_keys: st_exp_keys,
            distribution: same_as_short ? grad_dist : null
          },
          graduation: {
            label: "本件毕业",
            expected_modules: z_mod,
            p50_modules: grad_p50,
            p90_modules: grad_p90,
            p95_modules: grad_p95,
            expected_keys: z_key,
            same_as_short_term: same_as_short,
            distribution: grad_dist
          },
          next_step: {
            expected_modules: st_exp_mods,
            p90_modules: st_p90
          },
          meta: {
            stage1_modules: x_mod,
            stage2_modules: y_mod,
            cost_per_roll: module_cost_per_roll,
            key_cost_per_roll: key_per_roll_0,
            perm_fee
          }
        };
        const exact_cdf = (this.inventory_modules !== null && this.inventory_modules !== undefined)
          ? pmf_cdf_at(grad_pmf, this.inventory_modules, shift)
          : 1.0;

        return {
          stage1_modules: x_mod, stage1_keys: x_key,
          stage2_modules: y_mod, stage2_keys: y_key,
          expected_modules: z_mod, expected_keys: z_key,
          formula_modules: `${x_mod.toFixed(1)} + ${y_mod.toFixed(1)} = ${z_mod.toFixed(1)}`,
          formula_keys: `${x_key} + ${y_key} = ${z_key}`,
          next_milestone_modules: y_mod,
          key_cost_per_roll: key_per_roll_0,
          perm_module_lock_cost: perm_fee,
          lock_details: lock_map,
          cost_budget,
          exact_cdf_prob: exact_cdf,
          _grad_pmf: grad_pmf,
          _grad_shift: shift
        };
      }

      const locked_attrs = new Set();
      for (const i of lockSet) {
        if (gear.lines[i] && gear.lines[i].attribute) locked_attrs.add(gear.lines[i].attribute);
      }
      const needed_primary = new Set(this.target_keys.filter(a => !locked_attrs.has(a)));
      const unlocked_slots = [0, 1, 2].filter(i => !lockSet.has(i));

      const s1_graph = this._solve_stage1_dp_graph(gear, lockSet);
      const stage1_rolls = s1_graph.expected_rolls;

      const s2_mix_meta = this._compute_post_stage1_stage2_mixture(gear, lockSet, false);
      const total_s2_rolls = s2_mix_meta.expected_rolls;
      const stage2_reset_modules = s2_mix_meta.expected_modules;
      const stage2_reset_keys = s2_mix_meta.expected_keys;

      const lock_map = resolved_locks || this.resolve_slot_lock_types(gear, ordered_locks, "change_effects", stage1_rolls, total_s2_rolls);
      const perm_fee = Object.values(lock_map).reduce((s, info) => s + info.perm_module_fee, 0);
      const key_per_roll_0 = Object.values(lock_map).reduce((s, info) => s + info.key_per_roll, 0);

      const x_mod_raw = perm_fee + s1_graph.roll_modules_total;
      const x_key_raw = (stage1_rolls * key_per_roll_0) + s1_graph.roll_keys_extra;

      const exp_total_roll_mods = s1_graph.roll_modules_total + stage2_reset_modules;
      const cap = Math.min(3000, Math.max(240, Math.ceil(3.6 * exp_total_roll_mods + 80)));
      const s2_mix_full = this._compute_post_stage1_stage2_mixture(gear, lockSet, true, cap);
      const delta_term = new Float64Array(cap + 1);
      delta_term[0] = 1.0;
      const s1_pmf = this._eval_stage1_pmf(s1_graph, delta_term, cap);
      const grad_pmf = this._eval_stage1_pmf(s1_graph, s2_mix_full.pmf, cap);

      let roi_slots;
      if (num_locks === 0 && this.strategy_mode === "ceiling") {
        const filtered = unlocked_slots.filter(s => s > 0);
        roi_slots = filtered.length > 0 ? filtered : unlocked_slots;
      } else {
        roi_slots = unlocked_slots;
      }
      const needed_for_roi = new Set(needed_primary);
      if (needed_for_roi.size === 0 && this.secondary_needed > 0) {
        for (const sa of this.secondary_pool) {
          if (!locked_attrs.has(sa)) needed_for_roi.add(sa);
        }
      }
      const p_next_roi = Math.max(0.01, compute_prob_hitting_any_target(needed_for_roi, roi_slots, locked_attrs));
      const next_milestone_mods = perm_fee + (1.0 / p_next_roi) * module_cost_per_roll;

      const x_mod = Number(x_mod_raw.toFixed(1));
      const x_key = Math.round(x_key_raw);
      const y_mod = Number(stage2_reset_modules.toFixed(1));
      const y_key = Math.round(stage2_reset_keys);
      const z_mod = Number((x_mod + y_mod).toFixed(1));
      const z_key = x_key + y_key;

      const shift = Math.round(perm_fee);
      const s1_p50 = pmf_quantile(s1_pmf, 0.50, shift, module_cost_per_roll);
      const s1_p90 = Math.max(s1_p50, pmf_quantile(s1_pmf, 0.90, shift, module_cost_per_roll));
      const s1_p95 = Math.max(s1_p90, pmf_quantile(s1_pmf, 0.95, shift, module_cost_per_roll));

      const grad_p50 = Math.max(s1_p50, pmf_quantile(grad_pmf, 0.50, shift, module_cost_per_roll));
      const grad_p90 = Math.max(s1_p90, grad_p50, pmf_quantile(grad_pmf, 0.90, shift, module_cost_per_roll));
      const grad_p95 = Math.max(s1_p95, grad_p90, pmf_quantile(grad_pmf, 0.95, shift, module_cost_per_roll));

      const next_step_p_adv = Math.max(1e-6, Math.min(1.0, s1_graph.first_step_hit_prob));
      const next_step_exp_mods = Number((perm_fee + (1.0 / next_step_p_adv) * module_cost_per_roll).toFixed(1));
      const next_step_p90 = shift + geometric_quantile_rolls(next_step_p_adv, next_step_p_adv, 0.90) * module_cost_per_roll;

      const st_dist = summarize_pmf_distribution(s1_pmf, shift, x_mod, 32, this.inventory_modules);
      const grad_dist = summarize_pmf_distribution(grad_pmf, shift, z_mod, 32, this.inventory_modules);

      const cost_budget = {
        status: "stage1",
        short_term: {
          kind: "stage1_complete",
          label: "词条成型",
          expected_modules: x_mod,
          p50_modules: s1_p50,
          p90_modules: s1_p90,
          p95_modules: s1_p95,
          expected_keys: x_key,
          distribution: st_dist
        },
        graduation: {
          label: "本件毕业",
          expected_modules: z_mod,
          p50_modules: grad_p50,
          p90_modules: grad_p90,
          p95_modules: grad_p95,
          expected_keys: z_key,
          same_as_short_term: (y_mod <= 0.0 && z_mod === x_mod),
          distribution: grad_dist
        },
        next_step: {
          expected_modules: next_step_exp_mods,
          p90_modules: next_step_p90
        },
        meta: {
          stage1_modules: x_mod,
          stage2_modules: y_mod,
          cost_per_roll: module_cost_per_roll,
          key_cost_per_roll: key_per_roll_0,
          perm_fee
        }
      };
      const exact_cdf = (this.inventory_modules !== null && this.inventory_modules !== undefined)
        ? pmf_cdf_at(grad_pmf, this.inventory_modules, shift)
        : 1.0;

      return {
        stage1_modules: x_mod, stage1_keys: x_key,
        stage2_modules: y_mod, stage2_keys: y_key,
        expected_modules: z_mod, expected_keys: z_key,
        formula_modules: `${x_mod.toFixed(1)} + ${y_mod.toFixed(1)} = ${z_mod.toFixed(1)}`,
        formula_keys: `${x_key} + ${y_key} = ${z_key}`,
        next_milestone_modules: Number(next_milestone_mods.toFixed(1)),
        key_cost_per_roll: key_per_roll_0,
        perm_module_lock_cost: perm_fee,
        lock_details: lock_map,
        cost_budget,
        exact_cdf_prob: exact_cdf,
        _grad_pmf: grad_pmf,
        _grad_shift: shift
      };
    }

    get_best_action_for_gear(gear) {
      if (this.is_target_satisfied(gear)) {
        return {
          is_satisfied: true,
          stage1_modules: 0.0, stage1_keys: 0,
          stage2_modules: 0.0, stage2_keys: 0,
          expected_modules: 0.0, expected_keys: 0,
          formula_modules: "0.0 + 0.0 = 0.0",
          formula_keys: "0 + 0 = 0",
          next_milestone_modules: 0.0,
          recommended_action: "none",
          lock_indices: [],
          lock_types: {},
          lock_details: {},
          cost_per_roll: 0,
          key_cost_per_roll: 0,
          perm_module_lock_cost: 0,
          cost_budget: this._empty_cost_budget("satisfied"),
          exact_cdf_prob: 1.0,
          rationale: "该部位已达成目标要求，无需继续洗练。"
        };
      }

      const act = this.are_attributes_present(gear) ? "reset_attributes" : "change_effects";
      const ranked_locks = this._rank_keeper_lines(gear, act);
      const locks_set = new Set(ranked_locks);

      const cost_data = this.evaluate_lock_candidate_cost(gear, locks_set, act);
      const lock_details = cost_data.lock_details || {};
      const lock_types = {};
      for (const [idxStr, info] of Object.entries(lock_details)) {
        lock_types[Number(idxStr)] = info.lock_type;
      }

      return {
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
        lock_indices: Array.from(locks_set).sort((a, b) => a - b),
        lock_types,
        lock_details,
        cost_per_roll: REROLL_MODULE_COST[Math.min(locks_set.size, 2)] || 1,
        key_cost_per_roll: cost_data.key_cost_per_roll,
        perm_module_lock_cost: cost_data.perm_module_lock_cost,
        cost_budget: cost_data.cost_budget,
        exact_cdf_prob: cost_data.exact_cdf_prob,
        _grad_pmf: cost_data._grad_pmf,
        _grad_shift: cost_data._grad_shift || 0
      };
    }
  }

  // =========================================================================
  // 5. Global 4-Piece Combinatorial Optimizer (from core/optimizer.py)
  // =========================================================================

  class OverloadOptimizer {
    constructor(
      gear_set,
      target_counts,
      min_tiers = null,
      lock_mode = "smart",
      strategy_mode = "speed",
      secondary_attrs = null,
      secondary_min_tier = 11,
      inventory_modules = null,
      inventory_keys = null
    ) {
      let targets = target_counts;
      let minT = min_tiers;
      let lockM = lock_mode;
      let stratM = strategy_mode;
      let secAttrs = secondary_attrs;
      let secTier = secondary_min_tier;
      let invMods = inventory_modules;
      let invKeys = inventory_keys;

      if (target_counts && typeof target_counts === "object" && ("target_counts" in target_counts || "targets" in target_counts)) {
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
          if ("inventory_modules" in target_counts) invMods = target_counts.inventory_modules;
          if ("inventory_keys" in target_counts) invKeys = target_counts.inventory_keys;
        }
      }

      this.gear_set = {};
      for (const p of PIECES) {
        const pData = gear_set && gear_set[p];
        if (pData && typeof pData.clone === "function") {
          this.gear_set[p] = pData.clone();
        } else if (pData && Array.isArray(pData.lines)) {
          const lines = pData.lines.map(ld => (ld && typeof ld.clone === "function") ? ld.clone() : LineState.from_dict(ld));
          this.gear_set[p] = new GearState(lines);
        } else {
          this.gear_set[p] = new GearState();
        }
      }

      const rawCounts = {};
      let totalReq = 0;
      for (const [k, v] of Object.entries(targets || {})) {
        const cntNum = parseInt(v, 10) || 0;
        if (cntNum > 0) {
          rawCounts[k] = cntNum;
          totalReq += cntNum;
        }
      }

      this.target_counts = {};
      if (totalReq > 12) {
        let alloc = 0;
        for (const [k, v] of Object.entries(rawCounts)) {
          const avail = Math.max(0, Math.min(v, 12 - alloc));
          if (avail > 0) {
            this.target_counts[k] = avail;
            alloc += avail;
          }
          if (alloc >= 12) break;
        }
      } else {
        this.target_counts = rawCounts;
      }

      this.min_tiers = {};
      if (minT && typeof minT === "object") {
        for (const [k, v] of Object.entries(minT)) {
          this.min_tiers[k] = Math.max(1, Math.min(15, parseInt(v, 10) || 11));
        }
      }
      for (const k of Object.keys(this.target_counts)) {
        if (!(k in this.min_tiers)) this.min_tiers[k] = 11;
      }
      this.lock_mode = ["smart", "key", "module"].includes(lockM) ? lockM : "smart";
      this.strategy_mode = stratM || "speed";
      this.inventory_modules = invMods;
      this.inventory_keys = invKeys;

      const totalPrimary = Object.values(this.target_counts).reduce((a, b) => a + b, 0);
      const cleanSec = (secAttrs || []).filter(a => a in ATTRIBUTE_NAMES_CN && !(a in this.target_counts));
      this.secondary_attrs = cleanSec;
      this.secondary_min_tier = Math.max(1, Math.min(15, parseInt(secTier, 10) || 11));
      this.is_secondary_enabled = (totalPrimary < 12 && this.secondary_attrs.length > 0);
      this.secondary_capacity = this.is_secondary_enabled ? Math.max(0, 12 - totalPrimary) : 0;
    }

    get_global_stats() {
      const counts = {};
      const sums = {};
      for (const k of Object.keys(this.target_counts)) {
        counts[k] = 0;
        sums[k] = 0.0;
      }

      for (const p of PIECES) {
        const gear = this.gear_set[p];
        for (const line of gear.lines) {
          if (line.attribute && line.attribute in this.target_counts) {
            const min_t = this.min_tiers[line.attribute] || 11;
            if (line.tier >= min_t) counts[line.attribute]++;
            sums[line.attribute] += line.value;
          }
        }
      }

      const target_sums = {};
      const sum_deficits = {};
      const count_deficits = {};
      const satisfied_by_sum = {};

      for (const [attr, req_cnt] of Object.entries(this.target_counts)) {
        const min_t = this.min_tiers[attr] || 11;
        const t_val = (TIER_VALUES[attr] || Array(15).fill(0.0))[min_t - 1];
        const t_sum = Number((req_cnt * t_val).toFixed(2));
        target_sums[attr] = t_sum;

        const curr_sum = Number((sums[attr] || 0.0).toFixed(2));
        const is_sat = curr_sum >= (t_sum - 1e-4);
        satisfied_by_sum[attr] = is_sat;

        const s_def = is_sat ? 0.0 : Math.max(0.0, Number((t_sum - curr_sum).toFixed(2)));
        sum_deficits[attr] = s_def;

        const curr_cnt = counts[attr] || 0;
        count_deficits[attr] = is_sat ? 0 : Math.max(0, req_cnt - curr_cnt);
      }

      const is_primary_satisfied = Object.keys(satisfied_by_sum).length > 0
        ? Object.values(satisfied_by_sum).every(Boolean)
        : true;

      const sec_counts = {};
      const present_sec_counts = {};
      for (const k of this.secondary_attrs) {
        sec_counts[k] = 0;
        present_sec_counts[k] = 0;
      }
      let total_sec_count = 0;
      let present_sec_count = 0;
      const sec_items = [];
      if (this.is_secondary_enabled) {
        for (const p of PIECES) {
          this.gear_set[p].lines.forEach((line, s_idx) => {
            if (line.attribute && this.secondary_attrs.includes(line.attribute) && !(line.attribute in this.target_counts)) {
              present_sec_counts[line.attribute] = (present_sec_counts[line.attribute] || 0) + 1;
              present_sec_count++;
              const is_met = line.tier >= this.secondary_min_tier;
              if (is_met) {
                sec_counts[line.attribute] = (sec_counts[line.attribute] || 0) + 1;
                total_sec_count++;
              }
              sec_items.push({
                piece: p,
                piece_name: PIECE_NAMES_CN[p] || p,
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

      const sec_slots_remaining = this.is_secondary_enabled ? Math.max(0, this.secondary_capacity - present_sec_count) : 0;
      const sec_upgrade_needed = this.is_secondary_enabled ? Math.max(0, Math.min(this.secondary_capacity, present_sec_count) - total_sec_count) : 0;
      const sec_satisfied = this.is_secondary_enabled ? (total_sec_count >= this.secondary_capacity) : true;
      const is_all_satisfied = Object.keys(this.target_counts).length > 0 ? (is_primary_satisfied && sec_satisfied) : false;

      const rounded_sums = {};
      for (const [k, v] of Object.entries(sums)) rounded_sums[k] = Number(v.toFixed(2));

      return {
        current_counts: counts,
        target_counts: this.target_counts,
        target_tiers: this.min_tiers,
        target_sums,
        total_sums: rounded_sums,
        sum_deficits,
        deficits: count_deficits,
        satisfied_by_sum,
        is_primary_satisfied,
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
        is_all_satisfied
      };
    }

    _get_attr_urgencies(global_stats) {
      const urgencies = {};
      const satisfied_by_sum = global_stats.satisfied_by_sum || {};
      for (const attr of Object.keys(this.target_counts)) {
        if (satisfied_by_sum[attr]) urgencies[attr] = 0.85;
        else if ((ATTRIBUTE_WEIGHTS[attr] ?? 12) === 10) urgencies[attr] = 1.15;
        else urgencies[attr] = 1.05;
      }
      return urgencies;
    }

    compute_piece_potentials(global_stats = null) {
      const stats = global_stats || this.get_global_stats();
      const urgencies = this._get_attr_urgencies(stats);
      const primary_list = Object.keys(this.target_counts);
      const sec_list = this.is_secondary_enabled ? this.secondary_attrs : [];
      const potentials = {};

      for (const p of PIECES) {
        const gear = this.gear_set[p];
        let total_s = 0.0;
        const slot_details = [];
        let has_inversion = false;
        let pri_on_s2 = false;
        let pri_on_s3 = false;

        gear.lines.forEach((line, idx) => {
          const attr = line.attribute;
          let min_t = 11;
          if (attr && attr in this.min_tiers) min_t = this.min_tiers[attr];
          else if (attr && sec_list.includes(attr)) min_t = this.secondary_min_tier;
          const urg = (attr && attr in urgencies) ? urgencies[attr] : 1.0;

          const pot = compute_slot_potential_score(idx, attr, line.tier, primary_list, sec_list, min_t, urg);
          total_s += pot.score;
          if (pot.inversion_penalty) has_inversion = true;
          if (idx === 1 && pot.is_primary) pri_on_s2 = true;
          if (idx === 2 && pot.is_primary) pri_on_s3 = true;

          const chance_str = ["100%", "50%", "30%"][idx];
          const attr_short = ATTRIBUTE_SHORT_CN[attr] || attr || "空槽";
          let line_text;
          if (!attr) line_text = `${idx + 1}槽(${chance_str}): 空 0分`;
          else if (pot.inversion_penalty) line_text = `${idx + 1}槽(${chance_str}) ${attr_short} T${line.tier}: ${pot.score.toFixed(0)}分 ⚠️倒挂×0.35`;
          else if (pot.score > 0) line_text = `${idx + 1}槽(${chance_str}) ${attr_short} T${line.tier}: ${pot.score.toFixed(0)}分`;
          else line_text = `${idx + 1}槽(${chance_str}) ${attr_short} T${line.tier}: 0分 (非目标)`;

          slot_details.push({
            slot: idx,
            attr,
            attr_short,
            tier: line.tier,
            score: Number(pot.score.toFixed(1)),
            is_primary: pot.is_primary,
            is_secondary: pot.is_secondary,
            inversion_penalty: pot.inversion_penalty,
            text: line_text
          });
        });

        const rear_bonus = (pri_on_s2 && pri_on_s3) ? REAR_DUAL_SYNERGY_BONUS : 0.0;
        const final_score = Math.round(total_s + rear_bonus);
        const [grade, grade_class] = get_potential_grade(final_score);

        potentials[p] = {
          piece: p,
          piece_name: PIECE_NAMES_CN[p],
          score: final_score,
          grade,
          grade_class,
          rear_bonus,
          has_inversion,
          slots: slot_details
        };
      }

      return potentials;
    }

    allocate_targets_to_pieces() {
      const global_stats = this.get_global_stats();
      const satisfied_by_sum = global_stats.satisfied_by_sum || {};
      const is_primary_satisfied = Boolean(global_stats.is_primary_satisfied);

      const piece_targets = { head: {}, torso: {}, arms: {}, legs: {} };
      const total_primary = Math.min(12, Object.values(this.target_counts).reduce((a, b) => a + b, 0));

      for (const p of PIECES) {
        const gear = this.gear_set[p];
        for (const line of gear.lines) {
          if (line.attribute && line.attribute in this.target_counts) {
            const min_t = this.min_tiers[line.attribute] || 11;
            if (Object.keys(piece_targets[p]).length < 3) {
              piece_targets[p][line.attribute] = min_t;
            }
          }
        }
      }

      if (this.is_secondary_enabled) {
        for (const p of PIECES) {
          const gear = this.gear_set[p];
          for (const line of gear.lines) {
            if (line.attribute && this.secondary_attrs.includes(line.attribute) && line.tier >= this.secondary_min_tier) {
              if (Object.keys(piece_targets[p]).length < 3 && !(line.attribute in piece_targets[p])) {
                piece_targets[p][line.attribute] = this.secondary_min_tier;
              }
            }
          }
        }
      }

      const remaining_needed = {};
      for (const [attr, count] of Object.entries(this.target_counts)) {
        if (satisfied_by_sum[attr]) {
          remaining_needed[attr] = 0;
        } else {
          const present = PIECES.filter(p => attr in piece_targets[p]).length;
          remaining_needed[attr] = Math.max(0, count - present);
        }
      }

      const piece_capacity = {};
      for (const p of PIECES) {
        const claimed = Object.keys(piece_targets[p]).length;
        if (total_primary <= 8) piece_capacity[p] = Math.max(claimed, 2);
        else if (total_primary < 12 && claimed >= 2) piece_capacity[p] = claimed;
        else piece_capacity[p] = 3;
      }

      let loop_guard = 12;
      while (Object.values(piece_capacity).reduce((a, b) => a + b, 0) < total_primary && loop_guard > 0) {
        loop_guard--;
        let changed = false;
        for (const p of PIECES) {
          if (piece_capacity[p] < 3) {
            piece_capacity[p]++;
            changed = true;
            if (Object.values(piece_capacity).reduce((a, b) => a + b, 0) >= total_primary) break;
          }
        }
        if (!changed) break;
      }

      const _evictionKey = (pKey, exAttr) => {
        const gear = this.gear_set[pKey];
        const matching = [];
        gear.lines.forEach((l, idx) => {
          if (l.attribute === exAttr) matching.push([idx, l]);
        });
        const isModLocked = matching.some(([, l]) => l.lock_type === "module") ? 1 : 0;
        const isPresent = matching.length > 0 ? 1 : 0;
        const maxSlotIdx = matching.length > 0 ? Math.max(...matching.map(([idx]) => idx)) : -1;
        const maxTier = matching.length > 0 ? Math.max(...matching.map(([, l]) => l.tier)) : 0;
        const prio = ATTRIBUTE_PRIORITIES[exAttr] ?? 10;
        return [isModLocked, isPresent, maxSlotIdx, maxTier, prio, PIECES.indexOf(pKey), exAttr];
      };
      const _cmpKeys = (a, b) => {
        for (let i = 0; i < 6; i++) {
          if (a[i] !== b[i]) return a[i] - b[i];
        }
        return a[6] < b[6] ? -1 : (a[6] > b[6] ? 1 : 0);
      };

      for (const [attr, count] of Object.entries(remaining_needed)) {
        const min_t = this.min_tiers[attr] || 11;
        for (let iter = 0; iter < count; iter++) {
          const candidates = [];
          for (const p of PIECES) {
            if (attr in piece_targets[p] || Object.keys(piece_targets[p]).length >= piece_capacity[p]) continue;
            const load = Object.keys(piece_targets[p]).length;
            const present_cnt = this.gear_set[p].lines.filter(l => l.attribute && l.attribute in this.target_counts).length;
            candidates.push({ load, present_cnt, p });
          }

          if (candidates.length > 0) {
            candidates.sort((a, b) => (a.load - b.load) || (a.present_cnt - b.present_cnt));
            piece_targets[candidates[0].p][attr] = min_t;
            continue;
          }

          const fallback = PIECES.filter(p => !(attr in piece_targets[p]) && Object.keys(piece_targets[p]).length < 3);
          if (fallback.length > 0) {
            fallback.sort((a, b) => Object.keys(piece_targets[a]).length - Object.keys(piece_targets[b]).length);
            piece_targets[fallback[0]][attr] = min_t;
            continue;
          }

          // Tier 1: Evict surplus primary attribute claimed beyond its global quota
          const tier1 = [];
          for (const p of PIECES) {
            if (attr in piece_targets[p]) continue;
            for (const ex_attr of Object.keys(piece_targets[p])) {
              if (!(ex_attr in this.target_counts)) continue;
              const claimed_cnt = PIECES.filter(q => ex_attr in piece_targets[q]).length;
              if (claimed_cnt > this.target_counts[ex_attr]) {
                tier1.push({ key: _evictionKey(p, ex_attr), p, ex_attr });
              }
            }
          }
          if (tier1.length > 0) {
            tier1.sort((a, b) => _cmpKeys(a.key, b.key));
            const chosen = tier1[0];
            delete piece_targets[chosen.p][chosen.ex_attr];
            piece_targets[chosen.p][attr] = min_t;
            continue;
          }

          // Tier 2: Evict non-protected secondary claim to make room for primary target
          const tier2 = [];
          for (const p of PIECES) {
            if (attr in piece_targets[p]) continue;
            const gear = this.gear_set[p];
            const s3 = gear.lines[2] || null;
            for (const sec_attr of Object.keys(piece_targets[p])) {
              if (!this.secondary_attrs.includes(sec_attr) || (sec_attr in this.target_counts)) continue;
              const is_protected_s3 = Boolean(
                s3 &&
                s3.attribute === sec_attr &&
                (s3.lock_type === "module" || s3.tier >= this.secondary_min_tier)
              );
              if (!is_protected_s3) {
                tier2.push({ key: _evictionKey(p, sec_attr), p, sec_attr });
              }
            }
          }
          if (tier2.length > 0) {
            tier2.sort((a, b) => _cmpKeys(a.key, b.key));
            const chosen = tier2[0];
            delete piece_targets[chosen.p][chosen.sec_attr];
            piece_targets[chosen.p][attr] = min_t;
            continue;
          }

          // Tier 3: 1-step augmenting swap moving another primary target onto a <3 piece
          const tier3 = [];
          for (const p of PIECES) {
            if (attr in piece_targets[p]) continue;
            for (const move_attr of Object.keys(piece_targets[p])) {
              if (!(move_attr in this.target_counts)) continue;
              for (const q of PIECES) {
                if (Object.keys(piece_targets[q]).length < 3 && !(move_attr in piece_targets[q])) {
                  tier3.push({
                    key: _evictionKey(p, move_attr),
                    qLoad: Object.keys(piece_targets[q]).length,
                    qIdx: PIECES.indexOf(q),
                    p,
                    move_attr,
                    q
                  });
                }
              }
            }
          }
          if (tier3.length > 0) {
            tier3.sort((a, b) => _cmpKeys(a.key, b.key) || (a.qLoad - b.qLoad) || (a.qIdx - b.qIdx));
            const chosen = tier3[0];
            piece_targets[chosen.q][chosen.move_attr] = piece_targets[chosen.p][chosen.move_attr];
            delete piece_targets[chosen.p][chosen.move_attr];
            piece_targets[chosen.p][attr] = min_t;
            continue;
          }

          // Tier 4: Last-resort eviction of any secondary claim (e.g. 12-primary targets)
          const tier4 = [];
          for (const p of PIECES) {
            if (attr in piece_targets[p]) continue;
            for (const sec_attr of Object.keys(piece_targets[p])) {
              if (this.secondary_attrs.includes(sec_attr) && !(sec_attr in this.target_counts)) {
                tier4.push({ key: _evictionKey(p, sec_attr), p, sec_attr });
              }
            }
          }
          if (tier4.length > 0) {
            tier4.sort((a, b) => _cmpKeys(a.key, b.key));
            const chosen = tier4[0];
            delete piece_targets[chosen.p][chosen.sec_attr];
            piece_targets[chosen.p][attr] = min_t;
          }
        }
      }

      if (is_primary_satisfied && this.is_secondary_enabled) {
        let remaining_sec = Math.max(0, this.secondary_capacity - (global_stats.total_secondary_count || 0));
        if (remaining_sec > 0) {
          for (const p of PIECES) {
            if (remaining_sec <= 0) break;
            if (Object.keys(piece_targets[p]).length < 3) {
              for (const sec_attr of this.secondary_attrs) {
                if (!(sec_attr in piece_targets[p]) && Object.keys(piece_targets[p]).length < 3) {
                  piece_targets[p][sec_attr] = this.secondary_min_tier;
                  remaining_sec--;
                  break;
                }
              }
            }
          }
        }
      }

      return piece_targets;
    }

    compute_effective_piece_targets(piece_targets, global_stats) {
      const effective_tiers = { head: {}, torso: {}, arms: {}, legs: {} };
      const target_details = { head: [], torso: [], arms: [], legs: [] };
      const secondary_needed_by_piece = { head: 0, torso: 0, arms: 0, legs: 0 };

      const total_sums = global_stats.total_sums || {};
      const target_sums = global_stats.target_sums || {};
      const satisfied_by_sum = global_stats.satisfied_by_sum || {};
      const is_primary_satisfied = Boolean(global_stats.is_primary_satisfied);
      const rem_sec_global = this.is_secondary_enabled
        ? Math.max(0, this.secondary_capacity - (global_stats.total_secondary_count || 0))
        : 0;

      for (const p of PIECES) {
        const gear = this.gear_set[p];
        const raw_targets = piece_targets[p] || {};
        const pri_targets_on_p = {};
        const sec_assigned_on_p = [];

        for (const [attr, base_t] of Object.entries(raw_targets)) {
          const is_sec = this.secondary_attrs.includes(attr) && !(attr in this.target_counts);
          if (is_sec) {
            sec_assigned_on_p.push(attr);
            continue;
          }

          const t_sum = target_sums[attr] || 0.0;
          const glob_sum = total_sums[attr] || 0.0;
          const base_val = (TIER_VALUES[attr] || Array(15).fill(0.0))[base_t - 1];
          const matching_lines = gear.lines.filter(l => l.attribute === attr);
          const curr_val = Number(matching_lines.reduce((s, l) => s + l.value, 0.0).toFixed(2));
          const curr_tier = matching_lines.length > 0 ? Math.max(...matching_lines.map(l => l.tier)) : 0;

          let eff_t;
          let eff_val;
          let status;
          if (satisfied_by_sum[attr]) {
            eff_t = matching_lines.length > 0 ? 1 : base_t;
            eff_val = 0.0;
            status = "satisfied";
          } else {
            const other_sum = Number((glob_sum - curr_val).toFixed(2));
            const exact_rem_needed = Math.max(0.0, Number((t_sum - other_sum).toFixed(2)));
            eff_val = Number(Math.min(base_val, exact_rem_needed).toFixed(2));
            eff_t = eff_val > 0 ? min_tier_for_value(attr, eff_val) : 1;
            if (matching_lines.length > 0) {
              status = (curr_tier >= eff_t || curr_val >= eff_val - 1e-4) ? "satisfied" : "upgrade";
            } else {
              status = "missing";
            }
          }

          pri_targets_on_p[attr] = eff_t;
          effective_tiers[p][attr] = eff_t;
          target_details[p].push({
            attr,
            attr_short: ATTRIBUTE_SHORT_CN[attr] || attr,
            attr_name: ATTRIBUTE_NAMES_CN[attr] || attr,
            min_tier: eff_t,
            base_min_tier: base_t,
            min_value: eff_val,
            base_min_value: base_val,
            current_tier: curr_tier,
            current_value: curr_val,
            status,
            is_secondary: false,
            is_reduced_by_sum: (eff_t < base_t && eff_val > 0)
          });
        }

        if (this.is_secondary_enabled) {
          const present_sec_met = gear.lines.filter(
            l => l.attribute && this.secondary_attrs.includes(l.attribute) && !(l.attribute in this.target_counts) && l.tier >= this.secondary_min_tier
          ).length;
          const present_sec_any = gear.lines.filter(
            l => l.attribute && this.secondary_attrs.includes(l.attribute) && !(l.attribute in this.target_counts)
          ).length;

          let need_sec_cnt = 0;
          const pri_count = Object.keys(pri_targets_on_p).length;
          if (is_primary_satisfied && rem_sec_global > 0 && pri_count < 3) {
            const room = 3 - pri_count;
            if (present_sec_any > present_sec_met) need_sec_cnt = Math.min(room, present_sec_any);
            else if (sec_assigned_on_p.length > 0) need_sec_cnt = Math.min(room, Math.max(1, present_sec_met));
            else need_sec_cnt = Math.min(room, present_sec_met + 1);
          } else if (
            !is_primary_satisfied &&
            pri_count <= 2 &&
            gear.lines[2] &&
            gear.lines[2].attribute &&
            this.secondary_attrs.includes(gear.lines[2].attribute) &&
            !(gear.lines[2].attribute in this.target_counts) &&
            gear.lines[2].tier >= this.secondary_min_tier
          ) {
            need_sec_cnt = 1;
          }

          secondary_needed_by_piece[p] = need_sec_cnt;
          if (need_sec_cnt > 0) {
            const sec_names = this.secondary_attrs.slice(0, 3).map(a => ATTRIBUTE_SHORT_CN[a] || a).join("/");
            const sec_min_v = (TIER_VALUES[this.secondary_attrs[0]] || Array(15).fill(0.0))[this.secondary_min_tier - 1];
            const matching_sec = gear.lines.filter(
              l => l.attribute && this.secondary_attrs.includes(l.attribute) && !(l.attribute in this.target_counts)
            );
            const best_sec = matching_sec.length > 0
              ? matching_sec.reduce((best, cur) => (cur.tier > best.tier ? cur : best), matching_sec[0])
              : null;
            let sec_status = "missing";
            if (best_sec && best_sec.tier >= this.secondary_min_tier) sec_status = "satisfied";
            else if (best_sec) sec_status = "upgrade";

            target_details[p].push({
              attr: "secondary_pool",
              attr_short: `副(${sec_names})`,
              attr_name: `副词条池 (${sec_names})`,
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
        const secCandidates = [];
        const alreadyMetMap = {};
        const deltaMap = {};
        PIECES.forEach((p, orderIdx) => {
          const gear = this.gear_set[p];
          const roomP = Math.max(0, 3 - Object.keys(effective_tiers[p]).length);
          const presentMetP = gear.lines.filter(
            l => l.attribute && this.secondary_attrs.includes(l.attribute) && !(l.attribute in this.target_counts) && l.tier >= this.secondary_min_tier
          ).length;
          const presentAnyP = gear.lines.filter(
            l => l.attribute && this.secondary_attrs.includes(l.attribute) && !(l.attribute in this.target_counts)
          ).length;
          const alreadyMet = Math.min(roomP, presentMetP);
          alreadyMetMap[p] = alreadyMet;
          const delta = Math.max(0, secondary_needed_by_piece[p] - alreadyMet);
          deltaMap[p] = delta;
          if (delta > 0) {
            const hasUnmet = presentAnyP > presentMetP ? 1 : 0;
            const rawTargets = piece_targets[p] || {};
            const hasAssigned = Object.keys(rawTargets).some(
              a => this.secondary_attrs.includes(a) && !(a in this.target_counts)
            ) ? 1 : 0;
            secCandidates.push({ has_unmet: hasUnmet, has_assigned: hasAssigned, room_p: roomP, order: orderIdx, p });
          }
        });

        if (secCandidates.length > 0) {
          secCandidates.sort((a, b) => (
            (b.has_unmet - a.has_unmet) ||
            (b.has_assigned - a.has_assigned) ||
            (b.room_p - a.room_p) ||
            (a.order - b.order)
          ));
          let remBudget = rem_sec_global;
          for (const cand of secCandidates) {
            const p = cand.p;
            const give = Math.min(remBudget, deltaMap[p]);
            remBudget -= give;
            const newNeed = alreadyMetMap[p] + give;
            if (newNeed !== secondary_needed_by_piece[p]) {
              secondary_needed_by_piece[p] = newNeed;
              if (newNeed <= 0) {
                target_details[p] = target_details[p].filter(d => !d.is_secondary);
              }
            }
          }
        }
      }

      return [effective_tiers, target_details, secondary_needed_by_piece];
    }

    compute_floor_safe_attrs(piece_targets, global_stats) {
      const total_sums = global_stats.total_sums || {};
      const target_sums = global_stats.target_sums || {};
      const satisfied_by_sum = global_stats.satisfied_by_sum || {};
      const floor_safe = { head: new Set(), torso: new Set(), arms: new Set(), legs: new Set() };

      for (const p of PIECES) {
        const gear = this.gear_set[p];
        const raw_targets = piece_targets[p] || {};
        for (const attr of Object.keys(raw_targets)) {
          if (this.secondary_attrs.includes(attr) && !(attr in this.target_counts)) continue;
          if (!satisfied_by_sum[attr]) continue;
          const t_sum = target_sums[attr] || 0.0;
          const glob_sum = total_sums[attr] || 0.0;
          const curr_val = Number(
            gear.lines.filter(l => l.attribute === attr).reduce((s, l) => s + l.value, 0.0).toFixed(2)
          );
          const other_sum = Number((glob_sum - curr_val).toFixed(2));
          const floor_val = (TIER_VALUES[attr] || Array(15).fill(0.0))[0];
          if (other_sum + floor_val >= t_sum - 1e-4) {
            floor_safe[p].add(attr);
          }
        }
      }

      return floor_safe;
    }

    compute_ceiling_analysis() {
      const potentials = this.compute_piece_potentials();
      const analysis = {};
      let total_ceiling_score = 0.0;

      for (const p of PIECES) {
        const gear = this.gear_set[p];
        let score = 0.0;
        const slot_insights = [];
        let has_inversion_warning = false;

        gear.lines.forEach((line, s_idx) => {
          const s_name = `${s_idx + 1} 槽`;
          const s_chance = ["100%", "50%", "30%"][s_idx];
          const s_mult = SLOT_POSITION_VALUES[s_idx];

          if (!line.attribute) {
            let desc = `${s_name} (${s_chance}): 空`;
            if (s_idx === 2) desc += " (待开核心后槽)";
            slot_insights.push({ slot: s_idx, slot_name: s_name, text: desc, status: "empty" });
            return;
          }

          const prio = ATTRIBUTE_PRIORITIES[line.attribute] || 10;
          const tier_mult = 1.0 + (line.tier - 11) * 0.15;
          score += s_mult * prio * Math.max(0.5, tier_mult);
          const attr_short = ATTRIBUTE_SHORT_CN[line.attribute] || line.attribute;

          if (s_idx === 2) {
            if (prio >= 60) {
              slot_insights.push({ slot: s_idx, slot_name: s_name, text: `${s_name} (${s_chance}): ${attr_short} T${line.tier} 🏆 极品后置 (必锁)`, status: "god_tier" });
            } else {
              slot_insights.push({ slot: s_idx, slot_name: s_name, text: `${s_name} (${s_chance}): ${attr_short} T${line.tier}`, status: "good" });
            }
          } else if (s_idx === 1) {
            if (prio >= 60) {
              slot_insights.push({ slot: s_idx, slot_name: s_name, text: `${s_name} (${s_chance}): ${attr_short} T${line.tier} 💎 优良可用`, status: "good" });
            } else {
              slot_insights.push({ slot: s_idx, slot_name: s_name, text: `${s_name} (${s_chance}): ${attr_short} T${line.tier}`, status: "normal" });
            }
          } else {
            if (prio >= 60 && line.tier < 12) {
              has_inversion_warning = true;
              slot_insights.push({ slot: s_idx, slot_name: s_name, text: `${s_name} (${s_chance}): ${attr_short} T${line.tier} ⚠️ 白字勿锁 (防前置倒挂)`, status: "inversion" });
            } else if (line.tier >= 12) {
              slot_insights.push({ slot: s_idx, slot_name: s_name, text: `${s_name} (${s_chance}): ${attr_short} T${line.tier} 🌟 蓝黑极品`, status: "god_tier" });
            } else {
              slot_insights.push({ slot: s_idx, slot_name: s_name, text: `${s_name} (${s_chance}): ${attr_short} T${line.tier}`, status: "normal" });
            }
          }
        });

        const pot_piece = potentials[p];
        const gradeLabel = pot_piece.grade === "SSS"
          ? "天选毕业"
          : (pot_piece.grade === "S" || pot_piece.grade === "A") ? "潜力优良" : "待洗胚子";

        analysis[p] = {
          piece: p,
          piece_name: PIECE_NAMES_CN[p],
          ceiling_score: Number(score.toFixed(1)),
          potential_score: pot_piece.score,
          grade: `${pot_piece.grade} (${gradeLabel})`,
          grade_short: pot_piece.grade,
          has_inversion_warning: has_inversion_warning || pot_piece.has_inversion,
          insights: slot_insights
        };
        total_ceiling_score += pot_piece.score;
      }

      return { total_score: Number(total_ceiling_score.toFixed(1)), pieces: analysis };
    }

    _compute_speed_endgame_warning(is_all_satisfied = false) {
      const total_lines = Object.values(this.target_counts).reduce((a, b) => a + (Number(b) || 0), 0);
      let avg_tier = 0.0;
      if (total_lines > 0) {
        let weighted_sum = 0;
        for (const [attr, cnt] of Object.entries(this.target_counts)) {
          const cNum = Number(cnt) || 0;
          const tNum = Number(this.min_tiers[attr] || 11) || 11;
          weighted_sum += cNum * tNum;
        }
        avg_tier = Number((weighted_sum / total_lines).toFixed(2));
      }
      const active = (
        this.strategy_mode === "speed" &&
        total_lines >= 8 &&
        avg_tier >= 10.0 &&
        !is_all_satisfied
      );
      const reason = active
        ? `当前目标共 ${total_lines} 条主词条、均阶 T${avg_tier.toFixed(1)}（≥8条且≥T10 属高配终局目标）。【🚀 速成达标】虽可更快凑数，但可能锁住低上限的 1 槽白字或次优后槽，不利于后期提阶毕业；建议切换为【👑 极限上限】。`
        : "";
      return {
        active,
        total_primary_lines: total_lines,
        avg_target_tier: avg_tier,
        reason
      };
    }

    _default_piece_budget(status = "no_targets") {
      const is_sat = status === "satisfied";
      const st_label = is_sat ? "已达标" : "无待洗目标";
      const gr_label = is_sat ? "已毕业" : "无待洗目标";
      return {
        status,
        short_term: {
          kind: is_sat ? "satisfied" : "none",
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

    compute_next_best_action() {
      const global_stats = this.get_global_stats();
      const piece_potentials = this.compute_piece_potentials(global_stats);
      const ceiling_analysis = this.compute_ceiling_analysis();

      if (Object.keys(this.target_counts).length === 0) {
        return {
          status: "no_targets",
          recommended_piece: null,
          recommended_piece_name: "请先设定目标",
          action_type: "none",
          action_name: "未设置主目标词条",
          locks: [],
          unlocks: [],
          recommended_lock_map: {},
          recommended_lock_details: [],
          piece_lock_maps: { head: {}, torso: {}, arms: {}, legs: {} },
          piece_actions: { head: "none", torso: "none", arms: "none", legs: "none" },
          recommended_targets: [],
          piece_targets_details: { head: [], torso: [], arms: [], legs: [] },
          piece_potentials,
          piece_cost_budgets: {
            head: this._default_piece_budget("no_targets"),
            torso: this._default_piece_budget("no_targets"),
            arms: this._default_piece_budget("no_targets"),
            legs: this._default_piece_budget("no_targets")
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
          formula_modules: "0.0 + 0.0 = 0.0",
          formula_keys: "0 + 0 = 0",
          lock_mode: this.lock_mode,
          strategy_mode: this.strategy_mode,
          rationale: "请先在【洗练目标】区域选择一个或多个主词条与条数，系统将立即为您推演最优路径。",
          decision_tree: [],
          global_stats,
          ceiling_analysis,
          pieces_analysis: {}
        };
      }

      if (global_stats.is_all_satisfied) {
        return {
          status: "completed",
          recommended_piece: null,
          recommended_piece_name: "全部位已达标",
          action_type: "none",
          action_name: "已完成全部目标",
          locks: [],
          unlocks: [],
          recommended_lock_map: {},
          recommended_lock_details: [],
          piece_lock_maps: { head: {}, torso: {}, arms: {}, legs: {} },
          piece_actions: { head: "none", torso: "none", arms: "none", legs: "none" },
          recommended_targets: [],
          piece_targets_details: { head: [], torso: [], arms: [], legs: [] },
          piece_potentials,
          piece_cost_budgets: {
            head: this._default_piece_budget("satisfied"),
            torso: this._default_piece_budget("satisfied"),
            arms: this._default_piece_budget("satisfied"),
            legs: this._default_piece_budget("satisfied")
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
          formula_modules: "0.0 + 0.0 = 0.0",
          formula_keys: "0 + 0 = 0",
          lock_mode: this.lock_mode,
          strategy_mode: this.strategy_mode,
          rationale: "恭喜！您设定的所有装备词条目标均已全部达成，无需继续消耗模块与钥匙。",
          decision_tree: [],
          global_stats,
          ceiling_analysis,
          pieces_analysis: {}
        };
      }

      const piece_targets = this.allocate_targets_to_pieces();
      const [eff_targets_map, target_details_map, sec_needed_map] = this.compute_effective_piece_targets(piece_targets, global_stats);
      const floor_safe_map = this.compute_floor_safe_attrs(piece_targets, global_stats);
      const urgencies = this._get_attr_urgencies(global_stats);
      const sec_pool = this.is_secondary_enabled ? this.secondary_attrs : [];

      const pieces_analysis = {};
      const piece_cost_budgets = {};
      const piece_lock_maps = {};
      const piece_actions = {};
      let total_rem_mods = 0.0;
      let total_rem_keys = 0;

      for (const p of PIECES) {
        const gear = this.gear_set[p];
        const targets_for_p = eff_targets_map[p];
        const sec_needed_p = sec_needed_map[p];

        const solver = new SingleGearDPSolver(
          targets_for_p,
          this.lock_mode,
          this.strategy_mode,
          sec_pool,
          sec_needed_p,
          this.secondary_min_tier,
          this.inventory_modules,
          this.inventory_keys,
          urgencies,
          floor_safe_map[p]
        );
        const plan = solver.get_best_action_for_gear(gear);

        const curr_sat = solver.count_satisfied_targets(gear);
        const target_sat = Object.keys(targets_for_p).length + sec_needed_p;
        let needed_gain = Math.max(0, target_sat - curr_sat);

        let piece_val_gain = 0.0;
        let piece_weighted_val_gain = 0.0;
        for (const td of target_details_map[p]) {
          if (td.is_secondary) continue;
          const t_attr = td.attr;
          const t_val = td.min_value;
          const curr_attr_val = td.current_value;
          const glob_def = global_stats.sum_deficits[t_attr] || 0.0;
          if (glob_def > 0 && t_val > 0) {
            const val_gap = Math.min(glob_def, Math.max(0.0, t_val - curr_attr_val));
            const attr_w = (ATTRIBUTE_PRIORITIES[t_attr] || 50) / 100.0;
            piece_val_gain += val_gap;
            piece_weighted_val_gain += val_gap * attr_w;
          }
        }

        if (needed_gain === 0 && piece_weighted_val_gain > 0.1 && plan.recommended_action !== "none") {
          needed_gain = 1;
        }

        const eff_cost = plan.next_milestone_modules !== undefined
          ? plan.next_milestone_modules
          : (plan.recommended_action === "change_effects" ? plan.stage1_modules : plan.stage2_modules);

        let roi = 0.0;
        if (plan.recommended_action === "reset_attributes" && eff_cost <= 0.0) {
          roi = 0.0;
        } else if (this.strategy_mode === "ceiling" && piece_weighted_val_gain > 0) {
          roi = piece_weighted_val_gain / Math.max(0.5, eff_cost);
        } else if (needed_gain > 0) {
          roi = needed_gain / Math.max(0.5, eff_cost);
        }

        if (needed_gain > 0 && plan.recommended_action !== "none") {
          total_rem_mods += plan.expected_modules;
          total_rem_keys += plan.expected_keys;
        }

        delete plan._grad_pmf;
        delete plan._grad_shift;

        if (target_sat === 0) {
          piece_cost_budgets[p] = this._default_piece_budget("no_targets");
        } else if (plan.is_satisfied || (needed_gain === 0 && plan.recommended_action === "none")) {
          piece_cost_budgets[p] = this._default_piece_budget("satisfied");
        } else {
          piece_cost_budgets[p] = plan.cost_budget || this._default_piece_budget("satisfied");
        }

        const p_action = plan.recommended_action || "none";
        piece_actions[p] = p_action;
        const p_locks = Array.from(plan.lock_indices || []);
        const p_lock_types = Object.assign({}, plan.lock_types || {});
        if (p_action === "change_effects") {
          gear.lines.forEach((line, idx) => {
            if (line && line.lock_type === "module") {
              if (!p_locks.includes(idx)) p_locks.push(idx);
              p_lock_types[idx] = "module";
            }
          });
        }
        p_locks.sort((a, b) => a - b);
        const p_lock_map = {};
        for (const idx of p_locks) {
          p_lock_map[String(idx)] = p_lock_types[idx] || "key";
        }
        piece_lock_maps[p] = p_lock_map;
        const kept_set = new Set(p_locks);
        for (const td of target_details_map[p]) {
          const is_kept = (td.is_secondary || td.attr === "secondary_pool")
            ? Array.from(kept_set).some(
                idx => gear.lines[idx] &&
                  gear.lines[idx].attribute &&
                  this.secondary_attrs.includes(gear.lines[idx].attribute) &&
                  !(gear.lines[idx].attribute in this.target_counts)
              )
            : Array.from(kept_set).some(
                idx => gear.lines[idx] && gear.lines[idx].attribute === td.attr
              );
          td.is_unkept = Boolean(
            p_action === "change_effects" &&
            (td.status === "upgrade" || td.status === "satisfied") &&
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
          needed_gain,
          piece_val_gain: Number(piece_val_gain.toFixed(2)),
          piece_weighted_val_gain: Number(piece_weighted_val_gain.toFixed(2)),
          plan,
          roi
        };
      }

      const pieces_with_sub2_satisfied = PIECES.filter(
        p => pieces_analysis[p].currently_satisfied < Math.min(2, Object.keys(pieces_analysis[p].assigned_targets).length)
      );

      let best_p = null;
      let best_score = -9999.0;

      for (const p of PIECES) {
        const analysis = pieces_analysis[p];
        if (
          analysis.needed_gain === 0 ||
          analysis.plan.recommended_action === "none" ||
          (analysis.plan.recommended_action === "reset_attributes" && analysis.plan.expected_modules <= 0.0)
        ) continue;

        const plan = analysis.plan;
        const gear = this.gear_set[p];

        const present_target_count = gear.lines.filter(l => l.attribute && l.attribute in this.target_counts).length;
        const is_blank_piece = (present_target_count === 0);
        const blank_pieces_exist = PIECES.some(
          other_p => other_p !== p && this.gear_set[other_p].lines.filter(l => l.attribute && l.attribute in this.target_counts).length === 0
        );

        let washes_away_target = false;
        let washes_away_satisfied_attr = false;
        let washes_away_secondary_attr = false;
        if (plan.recommended_action === "change_effects") {
          gear.lines.forEach((line, l_idx) => {
            if (line.attribute && line.attribute in this.target_counts) {
              if (!plan.lock_indices.includes(l_idx)) {
                washes_away_target = true;
                if (global_stats.satisfied_by_sum[line.attribute]) {
                  const t_sum = (global_stats.target_sums || {})[line.attribute] || 0.0;
                  const glob_total = (global_stats.total_sums || {})[line.attribute] || 0.0;
                  if ((glob_total - line.value) < t_sum - 1e-4) {
                    washes_away_satisfied_attr = true;
                  }
                }
              }
            } else if (line.attribute && this.is_secondary_enabled && this.secondary_attrs.includes(line.attribute)) {
              if (line.tier >= this.secondary_min_tier && !plan.lock_indices.includes(l_idx)) {
                washes_away_secondary_attr = true;
              }
            }
          });
        }

        const needed_primary_on_p = Object.keys(analysis.assigned_targets).filter(
          a => (a in this.target_counts) && !gear.lines.some(l => l.attribute === a)
        ).length;

        let score;
        if (plan.recommended_action === "reset_attributes") {
          const mode_bonus = this.strategy_mode === "speed" ? 35.0 : 40.0;
          score = analysis.roi * 100.0 + mode_bonus + analysis.piece_val_gain * 0.5;
        } else if (this.strategy_mode === "speed") {
          score = analysis.roi * 100.0;
          const is_two_lock_fishing = (
            plan.recommended_action === "change_effects" &&
            plan.lock_indices.length === 2 &&
            !plan.lock_indices.includes(2)
          );
          if (is_two_lock_fishing && pieces_with_sub2_satisfied.length > 0) score -= 500.0;
          if (plan.lock_indices.includes(1)) score += 35.0;
          else if (plan.lock_indices.includes(2)) score += 50.0;

          if (plan.lock_indices.includes(2) && this.is_secondary_enabled) {
            if (this.secondary_attrs.includes(gear.lines[2].attribute)) score += 35.0;
          }
          if (
            plan.lock_indices.includes(1) &&
            this.secondary_attrs.includes(gear.lines[1].attribute) &&
            !plan.lock_indices.includes(2) &&
            needed_primary_on_p > 0
          ) {
            score -= 250.0;
          }
          if (is_blank_piece) score += 80.0;
          else if (plan.recommended_action === "change_effects" && plan.lock_indices.length === 0) score += 10.0;
        } else {
          score = analysis.roi * 50.0;
          if (plan.lock_indices.includes(2)) score += 80.0;
          if (plan.lock_indices.includes(1)) score += 45.0;
          if (plan.lock_indices.includes(0) && !plan.lock_indices.includes(2)) score -= 60.0;
          if ("elemental_damage" in analysis.assigned_targets && !gear.lines.some(l => l.attribute === "elemental_damage")) score += 40.0;
          else if ("atk" in analysis.assigned_targets && !gear.lines.some(l => l.attribute === "atk")) score += 20.0;
          if (is_blank_piece) score += 60.0;

          const is_two_lock_fishing = (
            plan.recommended_action === "change_effects" &&
            plan.lock_indices.length === 2 &&
            !plan.lock_indices.includes(2)
          );
          if (is_two_lock_fishing && pieces_with_sub2_satisfied.length > 0) score -= 600.0;
        }

        if (washes_away_satisfied_attr) score -= 1000.0;
        if (washes_away_target && blank_pieces_exist) score -= 500.0;
        if (washes_away_secondary_attr && blank_pieces_exist) score -= 300.0;

        if (score > best_score) {
          best_score = score;
          best_p = p;
        }
      }

      if (!best_p) {
        best_p = PIECES.find(p => pieces_analysis[p].needed_gain > 0) || PIECES[0];
      }

      const best_analysis = pieces_analysis[best_p];
      const best_plan = best_analysis.plan;
      const chosen_gear = this.gear_set[best_p];

      const recommended_locks = [...best_plan.lock_indices];
      const lock_types_raw = Object.assign({}, best_plan.lock_types || {});
      const lock_details_raw = Object.assign({}, best_plan.lock_details || {});

      if (best_plan.recommended_action === "change_effects") {
        chosen_gear.lines.forEach((line, idx) => {
          if (line.lock_type === "module") {
            if (!recommended_locks.includes(idx)) recommended_locks.push(idx);
            lock_types_raw[idx] = "module";
            if (!(idx in lock_details_raw)) {
              lock_details_raw[idx] = {
                lock_type: "module",
                existing_perm: true,
                lock_pos: recommended_locks.length,
                perm_module_fee: 0,
                key_per_roll: 0,
                n_hold: 0.0,
                reason: "已有🔷永久锁 (0新增成本)"
              };
            }
          }
        });
      }
      recommended_locks.sort((a, b) => a - b);

      const recommended_unlocks = [];
      chosen_gear.lines.forEach((line, idx) => {
        const isLocked = Boolean(line.is_locked || (line.lock_type && line.lock_type !== "none"));
        if (
          !recommended_locks.includes(idx) &&
          isLocked &&
          (line.lock_type !== "module" || best_plan.recommended_action === "reset_attributes")
        ) {
          recommended_unlocks.push(idx);
        }
      });

      const recommended_lock_map = {};
      const recommended_lock_details = [];
      for (const idx of recommended_locks) {
        const line = chosen_gear.lines[idx];
        const info = lock_details_raw[idx] || {};
        const ltype = info.lock_type || lock_types_raw[idx] || "key";
        recommended_lock_map[String(idx)] = ltype;
        recommended_lock_details.push({
          slot: idx,
          attr: line.attribute,
          attr_short: ATTRIBUTE_SHORT_CN[line.attribute] || line.attribute || "空槽",
          tier: line.tier,
          lock_type: ltype,
          existing_perm: Boolean(info.existing_perm),
          perm_module_fee: info.perm_module_fee || 0,
          key_per_roll: info.key_per_roll || 0,
          n_hold: info.n_hold || 0.0,
          reason: info.reason || ""
        });
      }

      const action_name = best_plan.recommended_action === "change_effects"
        ? "【变更效果】(Change Effects)"
        : "【重新设置数值】(Reset Attributes)";
      const cost_per_roll = best_plan.cost_per_roll;
      const key_cost_per_roll = best_plan.key_cost_per_roll || 0;
      const module_perm_fee = best_plan.perm_module_lock_cost || 0;

      const mode_title = this.strategy_mode === "speed" ? "🚀 **速成达标**" : "👑 **极限上限**";
      const action_short = best_plan.recommended_action === "change_effects" ? "变更效果" : "重设数值";
      const rationale_lines = [
        `${mode_title}：当前最推荐洗练【${PIECE_NAMES_CN[best_p]}】执行 **${action_short}**。`
      ];

      if (global_stats.is_primary_satisfied && !global_stats.is_all_satisfied) {
        rationale_lines.push(`✨ **副词条补充阶段**：主词条总和已全部达成！正在为【${PIECE_NAMES_CN[best_p]}】补充副词条冲刺 12 词条。`);
      }

      if (best_plan.recommended_action === "reset_attributes") {
        rationale_lines.push("🎯 **直接洗数值**：该件目标词条已齐，重设数值不重阶且无洗掉词条风险。");
        const modUnlocks = recommended_unlocks.filter(u => chosen_gear.lines[u] && chosen_gear.lines[u].lock_type === "module");
        if (modUnlocks.length > 0) {
          const uDescs = modUnlocks.map(u => {
            const l = chosen_gear.lines[u];
            return `${u + 1}槽 ${ATTRIBUTE_SHORT_CN[l.attribute] || l.attribute || ""}T${l.tier}`;
          });
          rationale_lines.push(`🔓 **需先解除未达标模块锁**：${uDescs.join("、")} 尚未达标，请先解除锁定后再重设数值。`);
        }
        if (recommended_lock_details.length > 0) {
          const descs = recommended_lock_details.map(ld => `${ld.slot + 1}槽 ${ld.attr_short}T${ld.tier} ➔ ${ld.lock_type === "module" ? "🔷模块锁" : "🔑钥匙锁"} (${ld.reason})`);
          rationale_lines.push(`🔒 **EV 混锁建议**：${descs.join("；")}。`);
        }
      } else {
        if (recommended_lock_details.length > 0) {
          const descs = recommended_lock_details.map(ld => `${ld.slot + 1}槽 ${ld.attr_short}T${ld.tier} ➔ ${ld.lock_type === "module" ? "🔷模块锁" : "🔑钥匙锁"} (${ld.reason})`);
          rationale_lines.push(`🔒 **智能锁位分配**：${descs.join("；")}。`);
        } else {
          rationale_lines.push("⚡ **0 锁直接洗**：仅 1 石/抽，利用 2/3 槽稀缺位置出高价值词条再锁。");
          if ((chosen_gear.lines[0].attribute in best_analysis.assigned_targets) && chosen_gear.lines[0].tier < 12) {
            const s1_attr = ATTRIBUTE_SHORT_CN[chosen_gear.lines[0].attribute] || "";
            const s1_t = chosen_gear.lines[0].tier;
            rationale_lines.push(`💡 **1 槽白字不锁**：1 槽【${s1_attr} T${s1_t}】100% 必出，白字不值得浪费锁资源。`);
          }
        }
      }

      const best_budget = piece_cost_budgets[best_p] || this._default_piece_budget("satisfied");
      const grad_p90 = best_budget.graduation.p90_modules;
      const grad_p95 = best_budget.graduation.p95_modules;
      const short_mods = best_budget.short_term.expected_modules;
      const short_p90 = best_budget.short_term.p90_modules;
      const short_p95 = best_budget.short_term.p95_modules;
      const speed_warning = this._compute_speed_endgame_warning(false);

      if (speed_warning.active) {
        rationale_lines.push(`⚠️ **后期路线风险提醒**：${speed_warning.reason}`);
      }

      if (best_plan.expected_keys > 0) {
        rationale_lines.push(
          `📊 **花费拆解**：洗词条阶段 **~${best_plan.stage1_modules} 颗石头** (${best_plan.stage1_keys} 把钥匙) + 单独洗数值阶段 **~${best_plan.stage2_modules} 颗石头** (${best_plan.stage2_keys} 把钥匙) = 总计 **~${best_plan.expected_modules} 颗石头** (${best_plan.expected_keys} 把钥匙)（90% 概率 ≤${grad_p90} 石 / 95% ≤${grad_p95} 石）。`
        );
      } else {
        rationale_lines.push(
          `📊 **花费拆解**：洗词条阶段 **~${best_plan.stage1_modules} 颗石头** + 单独洗数值阶段 **~${best_plan.stage2_modules} 颗石头** = 总计 **~${best_plan.expected_modules} 颗石头**（90% 概率 ≤${grad_p90} 石 / 95% ≤${grad_p95} 石）。`
        );
      }

      const decision_tree = this._build_decision_tree(best_p, chosen_gear, best_plan, best_analysis.target_details, recommended_locks);

      return {
        status: "ready",
        recommended_piece: best_p,
        recommended_piece_name: PIECE_NAMES_CN[best_p],
        action_type: best_plan.recommended_action,
        action_name,
        locks: recommended_locks,
        unlocks: recommended_unlocks,
        recommended_lock_map,
        recommended_lock_details,
        piece_lock_maps,
        piece_actions,
        recommended_targets: best_analysis.target_details,
        piece_targets_details: target_details_map,
        piece_potentials,
        piece_cost_budgets,
        speed_endgame_warning: speed_warning,
        cost_per_roll,
        key_cost_per_roll,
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
        total_remaining_modules: Number(total_rem_mods.toFixed(1)),
        total_remaining_keys: Math.round(total_rem_keys),
        formula_modules: best_plan.formula_modules,
        formula_keys: best_plan.formula_keys,
        lock_mode: this.lock_mode,
        strategy_mode: this.strategy_mode,
        rationale: rationale_lines.join("\n\n"),
        decision_tree,
        global_stats,
        ceiling_analysis,
        pieces_analysis
      };
    }

    _build_decision_tree(piece, gear, plan, target_details, recommended_locks) {
      const tree = [];
      if (plan.recommended_action === "reset_attributes") {
        const unmet_td = target_details.filter(td => td.status !== "satisfied");
        let cond_hit = "若待提阶词条跃迁至达标线";
        if (unmet_td.length > 0) {
          const req_strs = unmet_td.slice(0, 2).map(td => (
            td.is_reduced_by_sum ? `${td.attr_short} ≥${td.min_value.toFixed(1)}% (T${td.min_tier}+)` : `${td.attr_short} T${td.min_tier}+`
          ));
          cond_hit = `若洗出 ${req_strs.join(" / ")}`;
        }
        tree.push({ tag: "达标", condition: cond_hit, action: "【应用新数值】，达标位转锁/毕业", type: "success" });
        tree.push({ tag: "小涨", condition: "若主力槽升阶但未满当前线", action: "应用保底不重阶阶位再续洗", type: "pivot" });
        tree.push({ tag: "未升", condition: "若总阶降低或无效持平", action: "【维持原数值】绝不覆盖", type: "retry" });
      } else {
        const missing_td = target_details.filter(td => td.status === "missing");
        const pri_missing = missing_td.filter(td => !td.is_secondary);
        const open_slot_cnt = 3 - recommended_locks.length;

        if (pri_missing.length > 0) {
          const m0 = pri_missing[0];
          const req_suffix = m0.is_reduced_by_sum ? ` (需≥${m0.min_value.toFixed(1)}%/T${m0.min_tier}+)` : "";
          const other_names = pri_missing.slice(0, 2).map(td => td.attr_short).join("、");
          if (open_slot_cnt <= 1) {
            tree.push({ tag: "命中", condition: `若空位洗出 ${other_names}${req_suffix}`, action: "【应用新效果】，视阶决定毕业或微调", type: "success" });
          } else {
            tree.push({ tag: "命中", condition: `若 2/3 槽洗出 ${other_names}${req_suffix}`, action: "【应用并转锁】稀有后槽，续洗余位", type: "success" });
          }
        } else {
          tree.push({ tag: "命中", condition: "若 2/3 槽出现候选副词条", action: "【应用并锁后槽】补齐 12 词条", type: "success" });
        }

        if (!recommended_locks.includes(0) && pri_missing.length > 0) {
          tree.push({ tag: "1槽", condition: `若仅 1 槽出 ${pri_missing[0].attr_short} 白字 (<T12)`, action: "留待收尾再取或 T12+ 再锁，防锁死 1 槽", type: "pivot" });
        } else {
          tree.push({ tag: "副池", condition: "若后槽出现暴击/暴伤等通用强词条", action: "视本件锁位富余与否决定转洗他件", type: "pivot" });
        }

        tree.push({ tag: "未中", condition: "若全为无关杂词条或少于现有有效条数", action: "【维持原效果】不退步，继续洗", type: "retry" });
      }
      return tree.slice(0, 3);
    }
  }

  // =========================================================================
  // 6. Character Metadata Database (from server/nikke_characters.json)
  // =========================================================================

  const NIKKE_CHARACTERS_DATA = {
    10: { name: "拉毗 (Rapi)", name_code: 3001, type: "rifle" },
    11: { name: "尼恩 (Neon)", name_code: 3002, type: "shotgun" },
    12: { name: "阿妮斯 (Anis)", name_code: 3005, type: "rl" },
    14: { name: "尼恩：藍色海洋 (Neon: Blue Ocean)", name_code: 5071, type: "mg" },
    15: { name: "阿妮斯：閃耀夏日 (Anis: Sparkling Summer)", name_code: 5097, type: "shotgun" },
    16: { name: "拉毗：小紅帽 (Rapi: Red Hood)", name_code: 5129, type: "mg" },
    20: { name: "德爾塔 (Delta)", name_code: 3003, type: "sniper" },
    22: { name: "西格娜 (Signal)", name_code: 5015, type: "smg" },
    23: { name: "德爾塔：怪盜忍者 (Delta: Ninja Thief)", name_code: 5154, type: "mg" },
    30: { name: "波莉 (Poli)", name_code: 5016, type: "shotgun" },
    32: { name: "米蘭達 (Miranda)", name_code: 5017, type: "smg" },
    33: { name: "基里 (Quiry)", name_code: 5082, type: "rl" },
    40: { name: "D (D)", name_code: 1007, type: "smg" },
    41: { name: "K (K)", name_code: 5141, type: "smg" },
    43: { name: "D：殺手妻子 (D: Killer Wife)", name_code: 5110, type: "sniper" },
    60: { name: "貝洛塔 (Belorta)", name_code: 3007, type: "rl" },
    61: { name: "米卡 (Mica)", name_code: 3008, type: "rl" },
    62: { name: "米卡：雪地夥伴 (Mica: Snow Buddy)", name_code: 5104, type: "smg" },
    70: { name: "布麗德 (Brid)", name_code: 5018, type: "rifle" },
    71: { name: "索林 (Soline)", name_code: 5019, type: "smg" },
    72: { name: "迪塞爾 (Diesel)", name_code: 5020, type: "mg" },
    73: { name: "布麗德：靜默軌道 (Brid: Silent Track)", name_code: 5160, type: "shotgun" },
    74: { name: "索林：霜雪車票 (Soline: Frost Ticket)", name_code: 5158, type: "shotgun" },
    75: { name: "迪塞爾：冬日甜心 (Diesel: Winter Sweets)", name_code: 5159, type: "rl" },
    80: { name: "桑迪 (Centi)", name_code: 5021, type: "rl" },
    82: { name: "麗塔 (Liter)", name_code: 5011, type: "smg" },
    90: { name: "艾瑪 (Emma)", name_code: 5005, type: "mg" },
    91: { name: "貝斯蒂 (Vesti)", name_code: 5022, type: "rl" },
    92: { name: "銀華 (Eunhwa)", name_code: 5023, type: "sniper" },
    93: { name: "艾瑪：戰術升級 (Emma: Tactical Upgrade)", name_code: 5147, type: "mg" },
    94: { name: "貝斯蒂：戰術升級 (Vesti: Tactical Upgrade)", name_code: 5148, type: "rl" },
    95: { name: "銀華：戰術升級 (Eunhwa: Tactical Upgrade)", name_code: 5149, type: "sniper" },
    100: { name: "拉普拉斯 (Laplace)", name_code: 1010, type: "rl" },
    101: { name: "德雷克 (Drake)", name_code: 5024, type: "shotgun" },
    102: { name: "麥斯威爾 (Maxwell)", name_code: 5001, type: "sniper" },
    110: { name: "克拉烏 (Crow)", name_code: 5025, type: "smg" },
    111: { name: "豺狼 (Jackal)", name_code: 1020, type: "rl" },
    112: { name: "毒蛇 (Viper)", name_code: 1022, type: "shotgun" },
    120: { name: "N102 (N102)", name_code: 3009, type: "rl" },
    121: { name: "安妮：奇蹟仙女 (Anne: Miracle Fairy)", name_code: 5085, type: "rl" },
    130: { name: "梅里 (Mary)", name_code: 5026, type: "shotgun" },
    131: { name: "佩珀 (Pepper)", name_code: 5027, type: "shotgun" },
    132: { name: "梅里：海灣女神 (Mary: Bay Goddess)", name_code: 5064, type: "sniper" },
    140: { name: "舒格 (Sugar)", name_code: 5002, type: "shotgun" },
    141: { name: "米爾克 (Milk)", name_code: 5028, type: "sniper" },
    142: { name: "普琳瑪 (Frima)", name_code: 5010, type: "sniper" },
    143: { name: "米爾克：花漾兔女郎 (Milk: Blooming Bunny)", name_code: 5150, type: "sniper" },
    150: { name: "尤莉亞 (Julia)", name_code: 5014, type: "rifle" },
    160: { name: "尤妮 (Yuni)", name_code: 5006, type: "rl" },
    161: { name: "米哈拉 (Mihara)", name_code: 3006, type: "rifle" },
    162: { name: "米哈拉：羈絆鎖鏈 (Mihara: Bonding Chain)", name_code: 5138, type: "mg" },
    170: { name: "普麗瓦蒂 (Privaty)", name_code: 5007, type: "rifle" },
    171: { name: "尤爾夏 (Yulha)", name_code: 5029, type: "sniper" },
    172: { name: "艾德米 (Admi)", name_code: 5030, type: "sniper" },
    180: { name: "吉蘿婷 (Guillotine)", name_code: 5031, type: "mg" },
    181: { name: "梅登 (Maiden)", name_code: 5032, type: "shotgun" },
    182: { name: "吉蘿婷：寒冬殺手 (Guillotine: Winter Slayer)", name_code: 5128, type: "rifle" },
    183: { name: "梅登：冰玫瑰 (Maiden: Ice Rose)", name_code: 5127, type: "rl" },
    190: { name: "魯德米拉 (Ludmilla)", name_code: 5033, type: "smg" },
    191: { name: "愛麗絲 (Alice)", name_code: 5004, type: "sniper" },
    192: { name: "托比 (Tove)", name_code: 5081, type: "rifle" },
    193: { name: "尼夫 (Neve)", name_code: 3011, type: "shotgun" },
    194: { name: "魯德米拉：冬日之主 (Ludmilla: Winter Owner)", name_code: 5103, type: "mg" },
    195: { name: "愛麗絲：仙境兔女郎 (Alice: Wonderland Bunny)", name_code: 5114, type: "smg" },
    200: { name: "露菲 (Rupee)", name_code: 5034, type: "rifle" },
    201: { name: "楊 (Yan)", name_code: 5035, type: "rl" },
    202: { name: "朵拉 (Dolla)", name_code: 5036, type: "sniper" },
    203: { name: "露菲：冬日購物狂 (Rupee: Winter Shopper)", name_code: 5087, type: "rifle" },
    210: { name: "艾可希雅 (Exia)", name_code: 5003, type: "sniper" },
    212: { name: "諾薇兒 (Novel)", name_code: 5037, type: "smg" },
    220: { name: "白雪公主 (Snow White)", name_code: 5012, type: "rifle" },
    221: { name: "長髮公主 (Rapunzel)", name_code: 5040, type: "rl" },
    222: { name: "紅蓮 (Scarlet)", name_code: 5041, type: "rifle" },
    223: { name: "娜由塔 (Nayuta)", name_code: 5155, type: "smg" },
    224: { name: "白雪公主：純真年代 (Snow White: Innocent Days)", name_code: 5102, type: "rifle" },
    225: { name: "紅蓮：暗影 (Scarlet: Black Shadow)", name_code: 5105, type: "rl" },
    226: { name: "長髮公主：純潔恩典 (Rapunzel: Pure Grace)", name_code: 5123, type: "sniper" },
    230: { name: "哈蘭 (Harran)", name_code: 5042, type: "sniper" },
    231: { name: "伊莎貝爾 (Isabel)", name_code: 5013, type: "shotgun" },
    232: { name: "諾雅 (Noah)", name_code: 5043, type: "rl" },
    233: { name: "桃樂絲 (Dorothy)", name_code: 5061, type: "rifle" },
    234: { name: "桃樂絲：機緣巧遇 (Dorothy: Serendipity)", name_code: 5145, type: "shotgun" },
    240: { name: "魯瑪妮 (Rumani)", name_code: 3004, type: "rl" },
    241: { name: "艾菲涅爾 (Epinel)", name_code: 5038, type: "smg" },
    242: { name: "富克旺 (Folkwang)", name_code: 5039, type: "rifle" },
    260: { name: "神罰 (Modernia)", name_code: 5044, type: "mg" },
    261: { name: "尼希利斯塔 (Nihilister)", name_code: 5056, type: "sniper" },
    262: { name: "莉貝雷利奧 (Liberalio)", name_code: 5156, type: "sniper" },
    270: { name: "布蘭兒 (Blanc)", name_code: 5008, type: "rifle" },
    271: { name: "諾亞爾 (Noir)", name_code: 5009, type: "shotgun" },
    272: { name: "露姬 (Rouge)", name_code: 5049, type: "sniper" },
    280: { name: "羅珊娜 (Rosanna)", name_code: 5045, type: "mg" },
    281: { name: "牡丹 (Moran)", name_code: 1021, type: "rifle" },
    282: { name: "櫻花 (Sakura)", name_code: 1012, type: "sniper" },
    283: { name: "羅珊娜：高雅海洋 (Rosanna: Chic Ocean)", name_code: 5116, type: "rifle" },
    284: { name: "櫻花：夏日綻放 (Sakura: Bloom in Summer)", name_code: 5117, type: "rifle" },
    290: { name: "瑪娜 (Mana)", name_code: 1019, type: "rifle" },
    291: { name: "艾瑟兒 (Ether)", name_code: 3010, type: "shotgun" },
    300: { name: "士兵E.G. (Soldier EG)", name_code: 1013, type: "rifle" },
    301: { name: "士兵F.A. (Soldier FA)", name_code: 1014, type: "shotgun" },
    302: { name: "產品08 (Product 08)", name_code: 1015, type: "sniper" },
    303: { name: "產品12 (Product 12)", name_code: 1016, type: "mg" },
    304: { name: "iDoll花 (iDoll Flower)", name_code: 1017, type: "rl" },
    305: { name: "iDoll海 (iDoll Ocean)", name_code: 1018, type: "smg" },
    306: { name: "士兵O.W. (Soldier OW)", name_code: 1025, type: "smg" },
    307: { name: "產品23 (Product 23)", name_code: 1024, type: "shotgun" },
    308: { name: "iDoll太陽 (iDoll Sun)", name_code: 1023, type: "rifle" },
    310: { name: "愛德 (Ade)", name_code: 5046, type: "rifle" },
    311: { name: "可可 (Cocoa)", name_code: 5050, type: "sniper" },
    312: { name: "索達 (Soda)", name_code: 5051, type: "mg" },
    313: { name: "普麗瓦蒂：不友善的女僕 (Privaty: Unkind Maid)", name_code: 5106, type: "shotgun" },
    314: { name: "索達：閃亮兔女郎 (Soda: Twinkling Bunny)", name_code: 5113, type: "shotgun" },
    315: { name: "愛德：特務兔女郎 (Ade: Agent Bunny)", name_code: 5151, type: "sniper" },
    321: { name: "瑪律恰那 (Marciana)", name_code: 5048, type: "shotgun" },
    330: { name: "皇冠 (Crown)", name_code: 5065, type: "mg" },
    331: { name: "鐘鳴 (Chime)", name_code: 5157, type: "smg" },
    350: { name: "馬斯特 (Mast)", name_code: 5079, type: "smg" },
    351: { name: "安克 (Anchor)", name_code: 5063, type: "rl" },
    352: { name: "海倫 (Helm)", name_code: 5066, type: "sniper" },
    353: { name: "海倫：海藍寶石 (Helm: Aquamarine)", name_code: 5098, type: "rifle" },
    354: { name: "馬斯特：浪漫的女僕 (Mast: Romantic Maid)", name_code: 5130, type: "mg" },
    355: { name: "安克：天真的女僕 (Anchor: Innocent Maid)", name_code: 5131, type: "rl" },
    361: { name: "吉洛 (Kilo)", name_code: 5053, type: "mg" },
    380: { name: "尼羅 (Nero)", name_code: 5068, type: "smg" },
    381: { name: "餅乾 (Biscuit)", name_code: 5054, type: "rl" },
    382: { name: "萊昂納 (Leona)", name_code: 5092, type: "shotgun" },
    390: { name: "茨瓦伊 (Zwei)", name_code: 5088, type: "shotgun" },
    391: { name: "愛因 (Ein)", name_code: 5077, type: "sniper" },
    392: { name: "萊伊 (Rei)", name_code: 5069, type: "smg" },
    400: { name: "吉爾提 (Guilty)", name_code: 5055, type: "shotgun" },
    401: { name: "森 (Sin)", name_code: 5059, type: "rifle" },
    402: { name: "坎西 (Quency)", name_code: 5078, type: "smg" },
    403: { name: "坎西：逃生女王 (Quency: Escape Queen)", name_code: 5121, type: "smg" },
    411: { name: "芙羅拉 (Flora)", name_code: 5126, type: "mg" },
    412: { name: "特蕾娜 (Trina)", name_code: 5134, type: "rl" },
    430: { name: "諾伊斯 (Noise)", name_code: 5074, type: "rl" },
    431: { name: "沃綸姆 (Volume)", name_code: 5075, type: "smg" },
    432: { name: "阿莉亞 (Aria)", name_code: 5070, type: "mg" },
    450: { name: "娜嘉 (Naga)", name_code: 5099, type: "shotgun" },
    451: { name: "蒂亞 (Tia)", name_code: 5100, type: "rl" },
    470: { name: "小紅帽 (Red Hood)", name_code: 5101, type: "sniper" },
    500: { name: "伊萊格 (Elegg)", name_code: 5107, type: "mg" },
    501: { name: "特羅尼 (Trony)", name_code: 5112, type: "sniper" },
    502: { name: "伊萊格：BOOM與驚嚇 (Elegg: Boom and Shock)", name_code: 5146, type: "mg" },
    511: { name: "灰姑娘 (Cinderella)", name_code: 5124, type: "rl" },
    513: { name: "小美人魚 (Little Mermaid)", name_code: 5137, type: "smg" },
    514: { name: "格拉維 (Grave)", name_code: 5125, type: "rifle" },
    520: { name: "布蕾德 (Bready)", name_code: 5135, type: "sniper" },
    521: { name: "克勞斯特 (Crust)", name_code: 5136, type: "rl" },
    532: { name: "索拉 (Sora)", name_code: 5144, type: "rl" },
    550: { name: "貝伊 (Bay)", name_code: 5111, type: "rl" },
    551: { name: "克雷伊 (Clay)", name_code: 5115, type: "smg" },
    580: { name: "潘托姆 (Phantom)", name_code: 5122, type: "rifle" },
    581: { name: "阿爾卡娜 (Arcana)", name_code: 5140, type: "rl" },
    590: { name: "莫莉 (Mori)", name_code: 5139, type: "rifle" },
    800: { name: "真紀真 (Makima)", name_code: 5089, type: "smg" },
    801: { name: "帕瓦 (Power)", name_code: 5090, type: "rl" },
    802: { name: "姬野 (Himeno)", name_code: 3012, type: "sniper" },
    810: { name: "2B (2B)", name_code: 5094, type: "rifle" },
    811: { name: "A2 (A2)", name_code: 5095, type: "rl" },
    812: { name: "帕斯卡 (Pascal)", name_code: 5096, type: "rl" },
    820: { name: "雷姆 (Rem)", name_code: 5108, type: "mg" },
    821: { name: "愛蜜莉雅 (Emilia)", name_code: 5109, type: "rl" },
    822: { name: "拉姆 (Ram)", name_code: 3013, type: "sniper" },
    830: { name: "明日香 (Asuka)", name_code: 5118, type: "rifle" },
    831: { name: "零 (Rei)", name_code: 5119, type: "mg" },
    832: { name: "真理 (Mari)", name_code: 5120, type: "sniper" },
    833: { name: "美里 (Misato)", name_code: 3014, type: "smg" },
    834: { name: "零（暫稱） (Rei (Tentative Name))", name_code: 5132, type: "rifle" },
    835: { name: "明日香：WILLE (Asuka: WILLE)", name_code: 5133, type: "mg" },
    836: { name: "櫻 (Sakura)", name_code: 3015, type: "smg" },
    840: { name: "艾達 (Ada)", name_code: 5152, type: "rl" },
    841: { name: "吉兒 (Jill)", name_code: 5153, type: "rifle" },
    842: { name: "克蕾兒 (Claire)", name_code: 3017, type: "rl" },
    850: { name: "伊芙 (EVE)", name_code: 5142, type: "rifle" },
    851: { name: "蕾雯 (Raven)", name_code: 5143, type: "rl" },
    852: { name: "百合 (Lily)", name_code: 3016, type: "smg" }
  };

  function parse_nikke_option_id(option_id) {
    if (!option_id || option_id <= 0) return [null, 11, 0.0];

    const base_prefix = Math.floor(option_id / 100);
    const sub_id = option_id % 100;

    const attr_by_prefix = {
      70005: "elemental_damage",
      70006: "hit_rate",
      70007: "max_ammo",
      70008: "atk",
      70009: "charge_damage",
      70010: "charge_speed",
      70011: "crit_rate",
      70012: "crit_damage",
      70013: "def"
    };

    if (base_prefix in attr_by_prefix) {
      const attr = attr_by_prefix[base_prefix];
      const tier = Math.max(1, Math.min(15, sub_id));
      const val = (TIER_VALUES[attr] || [])[tier - 1] || 0.0;
      return [attr, tier, val];
    }

    const table_group = Math.floor(option_id / 10);
    const rank = option_id % 10;
    const group_by_table = {
      100100: "elemental_damage",
      100200: "hit_rate",
      100300: "max_ammo",
      100400: "atk",
      100500: "charge_damage",
      100600: "charge_speed",
      100700: "crit_rate",
      100800: "crit_damage",
      100900: "def"
    };

    if (table_group in group_by_table) {
      const attr = group_by_table[table_group];
      const tier = (rank === 3) ? 11 : ((rank === 2) ? 8 : 3);
      const val = (TIER_VALUES[attr] || [])[tier - 1] || 0.0;
      return [attr, tier, val];
    }

    return [null, 11, 0.0];
  }

  function parse_blabla_url(raw_url) {
    if (!raw_url || typeof raw_url !== "string") return { decoded_uid: null, nikke_id: null, raw_uid: null };
    const clean_url = raw_url.trim();

    let qs = {};
    try {
      const urlObj = new URL(clean_url);
      urlObj.searchParams.forEach((val, key) => {
        qs[key] = val;
      });
    } catch (e) {
      // Regex fallback
      const qIdx = clean_url.indexOf("?");
      if (qIdx !== -1) {
        clean_url.slice(qIdx + 1).split("&").forEach(part => {
          const [k, v] = part.split("=");
          if (k) qs[decodeURIComponent(k)] = decodeURIComponent(v || "");
        });
      }
    }

    let raw_uid = qs["uid"] || qs["openid"] || null;
    let nikke_id = null;
    if (qs["nikke"]) {
      const parsed = parseInt(qs["nikke"], 10);
      if (!isNaN(parsed)) nikke_id = parsed;
    }
    if (nikke_id === null && /^\d+$/.test(clean_url)) {
      nikke_id = parseInt(clean_url, 10);
    }

    let decoded_uid = null;
    if (raw_uid) {
      try {
        const padded = raw_uid + "=".repeat((4 - raw_uid.length % 4) % 4);
        decoded_uid = atob(padded);
      } catch (e) {
        decoded_uid = raw_uid;
      }
    }

    return { decoded_uid, nikke_id, raw_uid };
  }

  function generate_starter_gear(nikke_id) {
    const meta = NIKKE_CHARACTERS_DATA[nikke_id] || {};
    const w_type = meta.type || "rifle";

    if (w_type === "sniper") {
      return {
        head: { lines: [{ attribute: "charge_speed", tier: 11, lock_type: "none" }, { attribute: "atk", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        torso: { lines: [{ attribute: "elemental_damage", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        arms: { lines: [{ attribute: "charge_speed", tier: 11, lock_type: "none" }, { attribute: "elemental_damage", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        legs: { lines: [{ attribute: "max_ammo", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] }
      };
    } else if (w_type === "mg") {
      return {
        head: { lines: [{ attribute: "max_ammo", tier: 11, lock_type: "none" }, { attribute: "atk", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        torso: { lines: [{ attribute: "elemental_damage", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        arms: { lines: [{ attribute: "max_ammo", tier: 11, lock_type: "none" }, { attribute: "hit_rate", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        legs: { lines: [{ attribute: "atk", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] }
      };
    } else if (w_type === "shotgun") {
      return {
        head: { lines: [{ attribute: "hit_rate", tier: 11, lock_type: "none" }, { attribute: "atk", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        torso: { lines: [{ attribute: "max_ammo", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        arms: { lines: [{ attribute: "hit_rate", tier: 11, lock_type: "none" }, { attribute: "elemental_damage", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        legs: { lines: [{ attribute: "max_ammo", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] }
      };
    } else if (w_type === "rl") {
      return {
        head: { lines: [{ attribute: "elemental_damage", tier: 11, lock_type: "none" }, { attribute: "atk", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        torso: { lines: [{ attribute: "charge_damage", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        arms: { lines: [{ attribute: "max_ammo", tier: 11, lock_type: "none" }, { attribute: "elemental_damage", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        legs: { lines: [{ attribute: "atk", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] }
      };
    } else if (w_type === "smg") {
      return {
        head: { lines: [{ attribute: "max_ammo", tier: 11, lock_type: "none" }, { attribute: "def", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        torso: { lines: [{ attribute: "atk", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        arms: { lines: [{ attribute: "max_ammo", tier: 11, lock_type: "none" }, { attribute: "atk", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        legs: { lines: [{ attribute: "elemental_damage", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] }
      };
    } else {
      return {
        head: { lines: [{ attribute: "elemental_damage", tier: 11, lock_type: "none" }, { attribute: "atk", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        torso: { lines: [{ attribute: "atk", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        arms: { lines: [{ attribute: "elemental_damage", tier: 11, lock_type: "none" }, { attribute: "max_ammo", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] },
        legs: { lines: [{ attribute: "max_ammo", tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }, { attribute: null, tier: 11, lock_type: "none" }] }
      };
    }
  }

  function parse_character_details_gear(char_data) {
    if (!char_data || typeof char_data !== "object") return null;

    if (char_data.character_details && typeof char_data.character_details === "object") {
      char_data = char_data.character_details;
    }
    if (char_data.gear_set && typeof char_data.gear_set === "object") {
      char_data = char_data.gear_set;
    }
    if (char_data.data && typeof char_data.data === "object") {
      char_data = (char_data.data.character_details && char_data.data.character_details[0]) ? char_data.data.character_details[0] : char_data.data;
    }

    // Format 1: Already structured gear_set
    if (char_data.head && char_data.torso && char_data.arms && char_data.legs) {
      return char_data;
    }

    // Format 2: Flat option ID properties (from official API: head_equip_option1_id, etc.)
    const prefix_map = {
      head: "head_equip_option",
      torso: "torso_equip_option",
      arms: "arm_equip_option",
      legs: "leg_equip_option"
    };

    const hasFlatOptions = Object.values(prefix_map).some(p => `${p}1_id` in char_data || `${p}1` in char_data);
    if (hasFlatOptions) {
      const gear_set = {};
      for (const [piece_key, prefix] of Object.entries(prefix_map)) {
        const lines = [];
        for (const slot of [1, 2, 3]) {
          const opt_id = char_data[`${prefix}${slot}_id`] || char_data[`${prefix}${slot}`] || 0;
          const [attr, tier, val] = parse_nikke_option_id(opt_id);
          lines.push({
            attribute: attr,
            tier: tier,
            value: val,
            lock_type: "none",
            is_locked: false
          });
        }
        gear_set[piece_key] = { lines };
      }
      return gear_set;
    }

    // Format 3: Array of 4 equip objects (from Vue 3 / TanStack Query equips array)
    if (char_data.equips && Array.isArray(char_data.equips) && char_data.equips.length >= 4) {
      const pieces = ["head", "torso", "arms", "legs"];
      const gear_set = {};
      const ATTR_KWS = {
        elemental_damage: ["优越", "優越", "elemental", "우월", "우코"],
        atk: ["攻击", "攻擊", "atk", "공격", "공증"],
        max_ammo: ["装弹", "裝彈", "ammunition", "ammo", "장탄"],
        charge_speed: ["蓄力速度", "charge speed", "차속"],
        charge_damage: ["蓄力伤害", "蓄力傷害", "charge damage", "차댐"],
        crit_rate: ["暴击率", "暴擊率", "crit rate", "크확"],
        crit_damage: ["暴击伤害", "暴擊傷害", "crit damage", "크뎀"],
        hit_rate: ["命中", "hit rate", "명중"],
        def: ["防御", "防禦", "def", "방어"]
      };

      for (let idx = 0; idx < 4; idx++) {
        const eq = char_data.equips[idx] || {};
        const lines = [];
        const buffs = eq.buffs || eq.options || [];
        for (const b of buffs) {
          if (!b) continue;
          let opt_id = b.option_id || b.id || (b.functions && b.functions[0]) || 0;
          opt_id = parseInt(opt_id, 10) || 0;
          if (opt_id >= 100000000) {
            opt_id = Math.floor(opt_id / 100);
          }

          if (opt_id > 0) {
            const [attr, tier, val] = parse_nikke_option_id(opt_id);
            if (attr) {
              lines.push({
                attribute: attr,
                tier: tier,
                value: val,
                lock_type: (b.is_locked || b.lock) ? "module" : "none",
                is_locked: !!(b.is_locked || b.lock)
              });
              continue;
            }
          }

          // Check function_details array (official game API format)
          if (b.function_details && b.function_details.length > 0) {
            const fd = b.function_details[0];
            const lvl = parseInt(fd.level, 10) || 0;
            const fVal = fd.function_value != null ? (Math.abs(fd.function_value) / 100) : 0;
            const fType = fd.function_type || "";
            const fName = fd.name_localvalues || "";

            let mAttr = null;
            if (fType.includes("ElementDmg") || fName.includes("優越") || fName.includes("优越")) mAttr = "elemental_damage";
            else if (fType.includes("Atk") || fName.includes("攻擊") || fName.includes("攻击")) mAttr = "atk";
            else if (fType.includes("Ammo") || fName.includes("裝彈") || fName.includes("装弹")) mAttr = "max_ammo";
            else if (fType.includes("ChargeTime") || fName.includes("蓄力速度")) mAttr = "charge_speed";
            else if (fType.includes("ChargeDmg") || fName.includes("蓄力傷害") || fName.includes("蓄力伤害")) mAttr = "charge_damage";
            else if (fType.includes("CriticalRate") || fName.includes("暴擊") || fName.includes("暴击率")) mAttr = "crit_rate";
            else if (fType.includes("CriticalDmg") || fName.includes("暴擊傷害") || fName.includes("暴击伤害")) mAttr = "crit_damage";
            else if (fType.includes("HitRate") || fName.includes("命中")) mAttr = "hit_rate";
            else if (fType.includes("Defence") || fName.includes("防禦") || fName.includes("防御")) mAttr = "def";

            if (mAttr) {
              const exactTier = lvl > 0 ? lvl : (fVal > 0 ? value_to_closest_tier(mAttr, fVal) : 11);
              const exactVal = fVal > 0 ? fVal : (TIER_VALUES[mAttr] ? TIER_VALUES[mAttr][exactTier - 1] : 0);
              lines.push({
                attribute: mAttr,
                tier: exactTier,
                value: exactVal,
                lock_type: (b.is_locked || b.lock) ? "module" : "none",
                is_locked: !!(b.is_locked || b.lock)
              });
              continue;
            }
          }

          // Fallback text/value regex
          const textDesc = b.desc || b.name || "";
          const textVal = b.value || "";
          let matchedAttr = null;
          for (const [k, kws] of Object.entries(ATTR_KWS)) {
            if (kws.some(kw => textDesc.includes(kw))) { matchedAttr = k; break; }
          }
          const numMatch = String(textVal || textDesc).match(/(\d+(?:\.\d+)?)\s*%/);
          const val = numMatch ? parseFloat(numMatch[1]) : 0;
          const tier = (matchedAttr && val > 0) ? value_to_closest_tier(matchedAttr, val) : 11;
          lines.push({
            attribute: matchedAttr,
            tier: tier,
            value: val,
            lock_type: (b.is_locked || b.lock) ? "module" : "none",
            is_locked: !!(b.is_locked || b.lock)
          });
        }
        while (lines.length < 3) {
          lines.push({ attribute: null, tier: 11, value: 0, lock_type: "none", is_locked: false });
        }
        gear_set[pieces[idx]] = { lines: lines.slice(0, 3) };
      }
      return gear_set;
    }

    return null;
  }

  // =========================================================================
  // Export Public Interface (NIKKE_CORE)
  // =========================================================================

  const NIKKE_CORE = {
    PIECES,
    PIECE_NAMES_CN,
    SLOT_CHANCES,
    ATTRIBUTE_WEIGHTS,
    ATTRIBUTE_NAMES_CN,
    ATTRIBUTE_SHORT_CN,
    ATTRIBUTE_PRIORITIES,
    SLOT_POSITION_VALUES,
    SLOT_POTENTIAL_WEIGHTS,
    BASE_PRIMARY_POTENTIAL,
    SECONDARY_POOL_POTENTIAL,
    REAR_DUAL_SYNERGY_BONUS,
    DEFAULT_KEY_PER_MODULE_RATE,
    SECONDARY_CANDIDATE_ATTRIBUTES,
    DEFAULT_SECONDARY_ATTRIBUTES,
    TIER_WEIGHTS,
    TIER_VALUES,
    CUSTOM_LOCK_KEY_COST,
    CUSTOM_MODULE_PERM_LOCK_COST,
    REROLL_MODULE_COST,
    TARGET_TEMPLATES,
    NIKKE_CHARACTERS_DATA,

    get_tier_color_type,
    get_tier_label,
    value_to_closest_tier,
    min_tier_for_value,
    get_potential_grade,
    compute_slot_potential_score,
    compute_effective_exchange_rate,
    compute_erlang_cdf,
    geometric_quantile_rolls,
    pmf_quantile,
    pmf_cdf_at,
    summarize_pmf_distribution,
    get_template_by_id,

    LineState,
    GearState,
    is_line_locked,
    draw_tier,
    draw_tier_excluding,
    get_conditional_tier_probs,
    roll_change_effects,
    roll_reset_attributes,

    compute_prob_hitting_any_target,
    SingleGearDPSolver,
    OverloadOptimizer,

    parse_nikke_option_id,
    parse_blabla_url,
    generate_starter_gear,
    parse_character_details_gear
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = NIKKE_CORE;
  } else {
    global.NIKKE_CORE = NIKKE_CORE;
  }

})(typeof window !== "undefined" ? window : globalThis);
