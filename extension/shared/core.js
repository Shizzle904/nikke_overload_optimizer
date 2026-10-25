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

  function compute_prob_hitting_any_target(needed_attrs, target_slots, excluded_attrs) {
    if (!needed_attrs || needed_attrs.size === 0 || !target_slots || target_slots.length === 0) {
      return 0.0;
    }

    const avail_weights = {};
    for (const [a, w] of Object.entries(ATTRIBUTE_WEIGHTS)) {
      if (!excluded_attrs.has(a)) {
        avail_weights[a] = w;
      }
    }
    const total_pool_weight = Object.values(avail_weights).reduce((a, b) => a + b, 0);
    if (total_pool_weight === 0) return 0.0;

    let target_total_weight = 0;
    for (const a of needed_attrs) {
      target_total_weight += avail_weights[a] || 0;
    }
    if (target_total_weight === 0) return 0.0;

    const num_slots = target_slots.length;
    let total_prob = 0.0;

    for (let mask = 0; mask < (1 << num_slots); mask++) {
      const active_slots = [];
      for (let i = 0; i < num_slots; i++) {
        if (mask & (1 << i)) {
          active_slots.push(target_slots[i]);
        }
      }
      if (active_slots.length === 0) continue;

      let cfg_prob = 1.0;
      for (let i = 0; i < num_slots; i++) {
        const slot_idx = target_slots[i];
        const p_s = SLOT_CHANCES[slot_idx];
        if (mask & (1 << i)) {
          cfg_prob *= p_s;
        } else {
          cfg_prob *= (1.0 - p_s);
        }
      }

      const k = active_slots.length;
      let p_miss = 1.0;
      let cur_pool = total_pool_weight;
      let cur_non_target = total_pool_weight - target_total_weight;
      const total_non_target_count = Object.keys(avail_weights).length - needed_attrs.size;

      for (let step = 0; step < k; step++) {
        if (cur_pool <= 0 || cur_non_target <= 0) {
          p_miss = 0.0;
          break;
        }
        const p_draw_non_target = cur_non_target / cur_pool;
        p_miss *= p_draw_non_target;
        const remaining_items = Math.max(1, total_non_target_count - step);
        const avg_non_target_weight = cur_non_target / remaining_items;
        cur_pool -= avg_non_target_weight;
        cur_non_target -= avg_non_target_weight;
      }

      const p_hit_in_cfg = 1.0 - p_miss;
      total_prob += cfg_prob * p_hit_in_cfg;
    }

    return total_prob;
  }

  class SingleGearDPSolver {
    constructor(target_attrs, lock_mode = "key", strategy_mode = "speed") {
      this.target_attrs = target_attrs; // { elemental_damage: 11, max_ammo: 11 }
      this.target_keys = Object.keys(target_attrs);
      this.lock_mode = lock_mode;
      this.strategy_mode = strategy_mode;
    }

    is_target_satisfied(gear) {
      const present_sat = {};
      for (const k of this.target_keys) present_sat[k] = false;
      for (const line of gear.lines) {
        if (line.attribute && line.attribute in present_sat) {
          const min_t = this.target_attrs[line.attribute];
          if (line.tier >= min_t) {
            present_sat[line.attribute] = true;
          }
        }
      }
      return Object.values(present_sat).every(Boolean);
    }

    are_attributes_present(gear) {
      const present_attrs = new Set(gear.lines.filter(l => l.attribute).map(l => l.attribute));
      return this.target_keys.every(k => present_attrs.has(k));
    }

    count_satisfied_targets(gear) {
      let count = 0;
      for (const [attr, min_t] of Object.entries(this.target_attrs)) {
        for (const line of gear.lines) {
          if (line.attribute === attr && line.tier >= min_t) {
            count++;
            break;
          }
        }
      }
      return count;
    }

    count_present_target_attributes(gear) {
      let count = 0;
      for (const attr of this.target_keys) {
        for (const line of gear.lines) {
          if (line.attribute === attr) {
            count++;
            break;
          }
        }
      }
      return count;
    }

    evaluate_lock_candidate_cost(gear, lock_indices_set, action_type) {
      const num_locks = lock_indices_set.size;
      const module_cost_per_roll = REROLL_MODULE_COST[Math.min(num_locks, 2)] || 1;

      let key_cost_per_roll = 0;
      if (this.lock_mode === "key") {
        if (num_locks === 1) key_cost_per_roll = CUSTOM_LOCK_KEY_COST[1];
        else if (num_locks >= 2) key_cost_per_roll = CUSTOM_LOCK_KEY_COST[1] + CUSTOM_LOCK_KEY_COST[2];
      }

      let perm_module_lock_cost = 0;
      if (this.lock_mode === "module") {
        if (num_locks === 1) perm_module_lock_cost = CUSTOM_MODULE_PERM_LOCK_COST[1];
        else if (num_locks >= 2) perm_module_lock_cost = CUSTOM_MODULE_PERM_LOCK_COST[1] + CUSTOM_MODULE_PERM_LOCK_COST[2];
      }

      if (this.is_target_satisfied(gear)) {
        return {
          stage1_modules: 0.0, stage1_keys: 0,
          stage2_modules: 0.0, stage2_keys: 0,
          expected_modules: 0.0, expected_keys: 0,
          formula_modules: "0 + 0 = 0",
          formula_keys: "0 + 0 = 0"
        };
      }

      if (action_type === "reset_attributes") {
        const unmet_slots = [];
        for (let idx = 0; idx < 3; idx++) {
          const line = gear.lines[idx];
          if (line.attribute && line.attribute in this.target_attrs) {
            if (line.tier < this.target_attrs[line.attribute]) {
              unmet_slots.push(idx);
            }
          }
        }

        if (unmet_slots.length === 0) {
          return {
            stage1_modules: 0.0, stage1_keys: 0,
            stage2_modules: 0.0, stage2_keys: 0,
            expected_modules: 0.0, expected_keys: 0,
            formula_modules: "0 + 0 = 0",
            formula_keys: "0 + 0 = 0"
          };
        }

        const expected_rolls_per_slot = [];
        for (const slot_idx of unmet_slots) {
          const line = gear.lines[slot_idx];
          const target_min_t = this.target_attrs[line.attribute];
          const cond_probs = get_conditional_tier_probs(line.tier);
          let p_success = 0;
          for (let t = target_min_t - 1; t < cond_probs.length; t++) {
            p_success += cond_probs[t];
          }
          p_success = Math.max(0.01, p_success);
          expected_rolls_per_slot.push(1.0 / p_success);
        }

        const avg_reset_rolls = (expected_rolls_per_slot.length === 1)
          ? Math.max(...expected_rolls_per_slot)
          : (expected_rolls_per_slot.reduce((a, b) => a + b, 0) * 0.75);

        const stage2_mods = perm_module_lock_cost + avg_reset_rolls * module_cost_per_roll;
        const stage2_keys = avg_reset_rolls * key_cost_per_roll;

        const x_mod = 0.0, x_key = 0;
        const y_mod = Math.round(stage2_mods * 10) / 10;
        const y_key = Math.round(stage2_keys);
        const z_mod = Math.round((x_mod + y_mod) * 10) / 10;
        const z_key = x_key + y_key;

        return {
          stage1_modules: x_mod, stage1_keys: x_key,
          stage2_modules: y_mod, stage2_keys: y_key,
          expected_modules: z_mod, expected_keys: z_key,
          formula_modules: `${x_mod.toFixed(1)} + ${y_mod.toFixed(1)} = ${z_mod.toFixed(1)}`,
          formula_keys: `${x_key} + ${y_key} = ${z_key}`
        };
      }

      // Case 3: Change Effects action
      const locked_attrs = new Set();
      for (const i of lock_indices_set) {
        if (gear.lines[i].attribute) locked_attrs.add(gear.lines[i].attribute);
      }
      const needed_attrs = new Set(this.target_keys.filter(k => !locked_attrs.has(k)));
      const unlocked_slots = [0, 1, 2].filter(i => !lock_indices_set.has(i));

      if (needed_attrs.size === 0 || unlocked_slots.length === 0) {
        return {
          stage1_modules: 0.0, stage1_keys: 0,
          stage2_modules: 0.0, stage2_keys: 0,
          expected_modules: 0.0, expected_keys: 0,
          formula_modules: "0 + 0 = 0",
          formula_keys: "0 + 0 = 0"
        };
      }

      let target_slots = unlocked_slots;
      if (num_locks === 0 && this.strategy_mode === "ceiling") {
        const post_slots = unlocked_slots.filter(s => s > 0);
        if (post_slots.length > 0) target_slots = post_slots;
      }

      let p_hit_next = compute_prob_hitting_any_target(needed_attrs, target_slots, locked_attrs);
      p_hit_next = Math.max(0.01, p_hit_next);
      const expected_rolls_stage1 = 1.0 / p_hit_next;

      const x_mod = Math.round((perm_module_lock_cost + expected_rolls_stage1 * module_cost_per_roll) * 10) / 10;
      const x_key = Math.round(expected_rolls_stage1 * key_cost_per_roll);

      const target_count = this.target_keys.length;
      const stage2_locks = Math.min(2, Math.max(0, target_count - 1));
      const s2_mod_cost = REROLL_MODULE_COST[stage2_locks] || 2;
      let s2_key_cost = 0;
      if (this.lock_mode === "key") {
        if (stage2_locks === 1) s2_key_cost = CUSTOM_LOCK_KEY_COST[1];
        else if (stage2_locks >= 2) s2_key_cost = CUSTOM_LOCK_KEY_COST[1] + CUSTOM_LOCK_KEY_COST[2];
      }

      const substandard_locked_attrs = [];
      for (const i of lock_indices_set) {
        const l = gear.lines[i];
        if (l.attribute && l.tier < (this.target_attrs[l.attribute] || 11)) {
          substandard_locked_attrs.push(l.attribute);
        }
      }

      let stage2_reset_modules = 0.0;
      let stage2_reset_keys = 0.0;

      const attrs_to_check = Array.from(needed_attrs).concat(substandard_locked_attrs);
      for (const attr of attrs_to_check) {
        const min_t = this.target_attrs[attr] || 11;
        if (min_t > 1) {
          let p_tier_ok = 0;
          for (let t = min_t - 1; t < TIER_WEIGHTS.length; t++) {
            p_tier_ok += TIER_WEIGHTS[t];
          }
          const prob_needs_reset = needed_attrs.has(attr) ? (1.0 - p_tier_ok) : 1.0;
          let cond_p = p_tier_ok / (1.0 - 0.10);
          cond_p = Math.max(0.02, Math.min(1.0, cond_p));
          const exp_resets = 1.0 / cond_p;

          stage2_reset_modules += prob_needs_reset * exp_resets * s2_mod_cost;
          stage2_reset_keys += prob_needs_reset * exp_resets * s2_key_cost;
        }
      }

      const y_mod = Math.round(stage2_reset_modules * 10) / 10;
      const y_key = Math.round(stage2_reset_keys);
      const z_mod = Math.round((x_mod + y_mod) * 10) / 10;
      const z_key = x_key + y_key;

      return {
        stage1_modules: x_mod, stage1_keys: x_key,
        stage2_modules: y_mod, stage2_keys: y_key,
        expected_modules: z_mod, expected_keys: z_key,
        formula_modules: `${x_mod.toFixed(1)} + ${y_mod.toFixed(1)} = ${z_mod.toFixed(1)}`,
        formula_keys: `${x_key} + ${y_key} = ${z_key}`
      };
    }

    get_best_action_for_gear(gear) {
      if (this.is_target_satisfied(gear)) {
        return {
          is_satisfied: true,
          stage1_modules: 0.0, stage1_keys: 0,
          stage2_modules: 0.0, stage2_keys: 0,
          expected_modules: 0.0, expected_keys: 0,
          formula_modules: "0 + 0 = 0",
          formula_keys: "0 + 0 = 0",
          recommended_action: "none",
          lock_indices: [],
          cost_per_roll: 0,
          rationale: "该部位已达成目标要求，无需继续洗练。"
        };
      }

      const all_attrs_present = this.are_attributes_present(gear);
      const keeper_lines = [];

      gear.lines.forEach((line, idx) => {
        if (line.lock_type === "module") {
          if (!keeper_lines.includes(idx)) keeper_lines.push(idx);
          return;
        }
        if (line.attribute && line.attribute in this.target_attrs) {
          const min_t = this.target_attrs[line.attribute];
          const lock_threshold = (idx === 0) ? Math.max(min_t, 12) : 1;
          if (line.tier >= lock_threshold) {
            keeper_lines.push(idx);
          }
        }
      });

      const actions = all_attrs_present ? ["reset_attributes"] : ["change_effects"];
      let best_cost = Infinity;
      let best_plan = null;

      for (const act of actions) {
        let candidate_locks = [];
        if (act === "reset_attributes") {
          const auto_locks = new Set();
          gear.lines.forEach((line, idx) => {
            if (line.lock_type === "module") auto_locks.add(idx);
            else if (line.attribute in this.target_attrs && line.tier >= this.target_attrs[line.attribute]) {
              auto_locks.add(idx);
            }
          });
          candidate_locks = [auto_locks];
        } else {
          if (keeper_lines.length === 0) candidate_locks = [new Set()];
          else if (keeper_lines.length === 1) candidate_locks = [new Set([keeper_lines[0]])];
          else candidate_locks = [new Set([keeper_lines[0], keeper_lines[1]])];
        }

        for (const locks of candidate_locks) {
          const cost_data = this.evaluate_lock_candidate_cost(gear, locks, act);
          let effective_cost = cost_data.expected_modules;

          if (act === "reset_attributes") {
            effective_cost *= 0.7;
          }

          if (this.strategy_mode === "ceiling") {
            if (locks.has(2)) {
              const attr3 = gear.lines[2].attribute;
              const prio3 = (ATTRIBUTE_PRIORITIES[attr3] || 10) / 100.0;
              effective_cost *= (0.6 - 0.2 * prio3);
            }
            if (locks.has(1)) effective_cost *= 0.8;
            if (locks.has(0) && !locks.has(2)) effective_cost *= 1.4;
          }

          if (effective_cost < best_cost) {
            best_cost = effective_cost;
            best_plan = {
              is_satisfied: false,
              stage1_modules: cost_data.stage1_modules,
              stage1_keys: cost_data.stage1_keys,
              stage2_modules: cost_data.stage2_modules,
              stage2_keys: cost_data.stage2_keys,
              expected_modules: cost_data.expected_modules,
              expected_keys: cost_data.expected_keys,
              formula_modules: cost_data.formula_modules,
              formula_keys: cost_data.formula_keys,
              recommended_action: act,
              lock_indices: Array.from(locks).sort((a, b) => a - b),
              cost_per_roll: REROLL_MODULE_COST[Math.min(locks.size, 2)] || 1
            };
          }
        }
      }

      if (!best_plan) {
        best_plan = {
          is_satisfied: false,
          stage1_modules: 4.0, stage1_keys: 0,
          stage2_modules: 0.0, stage2_keys: 0,
          expected_modules: 4.0, expected_keys: 0,
          formula_modules: "4.0 + 0.0 = 4.0", formula_keys: "0 + 0 = 0",
          recommended_action: "change_effects",
          lock_indices: [],
          cost_per_roll: 1
        };
      }

      return best_plan;
    }
  }

  // =========================================================================
  // 5. Global 4-Piece Combinatorial Optimizer (from core/optimizer.py)
  // =========================================================================

  class OverloadOptimizer {
    constructor(gear_set, target_counts, min_tiers = null, lock_mode = "key", strategy_mode = "speed", secondary_attrs = null, secondary_min_tier = 11) {
      let targets = target_counts;
      let minT = min_tiers;
      let lockM = lock_mode;
      let stratM = strategy_mode;
      let secAttrs = secondary_attrs;
      let secTier = secondary_min_tier;

      if (target_counts && typeof target_counts === "object" && ("target_counts" in target_counts || "targets" in target_counts)) {
        targets = target_counts.target_counts || target_counts.targets || {};
        minT = target_counts.min_tiers || {};
        lockM = target_counts.lock_mode || lock_mode;
        stratM = target_counts.strategy_mode || strategy_mode;
        secAttrs = target_counts.secondary_attrs || secondary_attrs;
        secTier = target_counts.secondary_min_tier || secondary_min_tier;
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

      // Primary targets error-tolerance: sum cannot exceed physical 12 slots
      const rawCounts = {};
      let totalReq = 0;
      for (const [k, v] of Object.entries(targets || {})) {
        if (v > 0) {
          rawCounts[k] = v;
          totalReq += v;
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

      this.min_tiers = minT ? Object.assign({}, minT) : {};
      for (const k of Object.keys(this.target_counts)) {
        if (!(k in this.min_tiers)) this.min_tiers[k] = 11;
      }
      this.lock_mode = lockM;
      this.strategy_mode = stratM;

      const totalPrimary = Object.values(this.target_counts).reduce((a, b) => a + b, 0);
      const cleanSec = (secAttrs || []).filter(a => a in ATTRIBUTE_NAMES_CN && !(a in this.target_counts));
      this.secondary_attrs = cleanSec;
      this.secondary_min_tier = secTier || 11;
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
            if (line.tier >= min_t) {
              counts[line.attribute]++;
            }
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
        const t_val = (TIER_VALUES[attr] || [])[min_t - 1] || 0.0;
        const t_sum = Math.round(req_cnt * t_val * 100) / 100;
        target_sums[attr] = t_sum;

        const curr_sum = Math.round(sums[attr] * 100) / 100;
        const is_sat = curr_sum >= (t_sum - 1e-4);
        satisfied_by_sum[attr] = is_sat;

        sum_deficits[attr] = is_sat ? 0.0 : Math.max(0.0, Math.round((t_sum - curr_sum) * 100) / 100);
        count_deficits[attr] = is_sat ? 0 : Math.max(0, req_cnt - counts[attr]);
      }

      const is_primary_satisfied = Object.keys(satisfied_by_sum).length > 0
        ? Object.values(satisfied_by_sum).every(Boolean)
        : true;

      const sec_counts = {};
      let total_sec_count = 0;
      for (const a of this.secondary_attrs) {
        sec_counts[a] = 0;
      }
      if (this.is_secondary_enabled) {
        for (const p of PIECES) {
          const gear = this.gear_set[p];
          for (const line of gear.lines) {
            if (line.attribute && this.secondary_attrs.includes(line.attribute)) {
              if (line.tier >= this.secondary_min_tier) {
                sec_counts[line.attribute] = (sec_counts[line.attribute] || 0) + 1;
                total_sec_count++;
              }
            }
          }
        }
      }

      const sec_satisfied = this.is_secondary_enabled ? (total_sec_count >= this.secondary_capacity) : true;
      const is_all_satisfied = is_primary_satisfied && sec_satisfied;

      return {
        current_counts: counts,
        target_counts: this.target_counts,
        target_tiers: this.min_tiers,
        target_sums: target_sums,
        total_sums: Object.fromEntries(Object.entries(sums).map(([k, v]) => [k, Math.round(v * 100) / 100])),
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
        secondary_satisfied: sec_satisfied,
        is_all_satisfied: is_all_satisfied
      };
    }

    allocate_targets_to_pieces() {
      const global_stats = this.get_global_stats();
      const satisfied_by_sum = global_stats.satisfied_by_sum || {};
      const is_primary_satisfied = global_stats.is_primary_satisfied || false;
      const piece_targets = { head: {}, torso: {}, arms: {}, legs: {} };
      const total_primary = Math.min(12, Object.values(this.target_counts).reduce((a, b) => a + b, 0));

      // Step 1: Retain all existing primary target attributes present on pieces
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

      // Step 1.5: Retain existing secondary attributes on rare slots if secondary is enabled
      if (this.is_secondary_enabled) {
        for (const p of PIECES) {
          const gear = this.gear_set[p];
          for (let idx = 0; idx < gear.lines.length; idx++) {
            const line = gear.lines[idx];
            if (line.attribute && this.secondary_attrs.includes(line.attribute) && line.tier >= this.secondary_min_tier) {
              if (Object.keys(piece_targets[p]).length < 3 && !(line.attribute in piece_targets[p])) {
                piece_targets[p][line.attribute] = this.secondary_min_tier;
              }
            }
          }
        }
      }

      // Step 2: Calculate remaining needed deficits for primary targets
      const remaining_needed = {};
      for (const [attr, count] of Object.entries(this.target_counts)) {
        if (satisfied_by_sum[attr]) {
          remaining_needed[attr] = 0;
        } else {
          let present = 0;
          for (const p of PIECES) {
            if (attr in piece_targets[p]) present++;
          }
          remaining_needed[attr] = Math.max(0, count - present);
        }
      }

      // Step 3: Determine piece capacities (guarded against infinite while loop)
      const piece_capacity = {};
      for (const p of PIECES) {
        const claimed = Object.keys(piece_targets[p]).length;
        if (total_primary <= 8) {
          piece_capacity[p] = Math.max(claimed, 2);
        } else if (total_primary < 12 && claimed >= 2) {
          piece_capacity[p] = claimed;
        } else {
          piece_capacity[p] = 3;
        }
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

      // Step 4: Distribute remaining primary deficits
      for (const [attr, count] of Object.entries(remaining_needed)) {
        const min_t = this.min_tiers[attr] || 11;
        for (let i = 0; i < count; i++) {
          const candidates = [];
          for (const p of PIECES) {
            if (attr in piece_targets[p] || Object.keys(piece_targets[p]).length >= piece_capacity[p]) {
              continue;
            }
            const load = Object.keys(piece_targets[p]).length;
            const present_cnt = this.gear_set[p].lines.filter(l => l.attribute && l.attribute in this.target_counts).length;
            candidates.push({ load, present_cnt, piece: p });
          }

          if (candidates.length > 0) {
            candidates.sort((a, b) => (a.load - b.load) || (a.present_cnt - b.present_cnt));
            const best_p = candidates[0].piece;
            piece_targets[best_p][attr] = min_t;
          } else {
            const fallback = PIECES.filter(p => !(attr in piece_targets[p]) && Object.keys(piece_targets[p]).length < 3);
            if (fallback.length > 0) {
              fallback.sort((a, b) => Object.keys(piece_targets[a]).length - Object.keys(piece_targets[b]).length);
              piece_targets[fallback[0]][attr] = min_t;
            }
          }
        }
      }

      // Step 5: Secondary Filling Phase (when primary targets are all satisfied)
      if (is_primary_satisfied && this.is_secondary_enabled) {
        for (const p of PIECES) {
          if (Object.keys(piece_targets[p]).length < 3) {
            for (const sec_attr of this.secondary_attrs) {
              if (!(sec_attr in piece_targets[p]) && Object.keys(piece_targets[p]).length < 3) {
                piece_targets[p][sec_attr] = this.secondary_min_tier;
              }
            }
          }
        }
      }

      return piece_targets;
    }

    compute_ceiling_analysis() {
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
            slot_insights.push({
              slot: s_idx,
              slot_name: s_name,
              text: desc,
              status: "empty"
            });
            return;
          }

          const prio = ATTRIBUTE_PRIORITIES[line.attribute] || 10;
          const tier_mult = 1.0 + (line.tier - 11) * 0.15;
          const line_score = s_mult * prio * Math.max(0.5, tier_mult);
          score += line_score;

          const attr_short = ATTRIBUTE_SHORT_CN[line.attribute] || line.attribute;

          if (s_idx === 2) {
            if (prio >= 60) {
              slot_insights.push({
                slot: s_idx,
                slot_name: s_name,
                text: `${s_name} (${s_chance}): ${attr_short} T${line.tier} 🏆 极品后置 (必锁)`,
                status: "god_tier"
              });
            } else {
              slot_insights.push({
                slot: s_idx,
                slot_name: s_name,
                text: `${s_name} (${s_chance}): ${attr_short} T${line.tier}`,
                status: "good"
              });
            }
          } else if (s_idx === 1) {
            if (prio >= 60) {
              slot_insights.push({
                slot: s_idx,
                slot_name: s_name,
                text: `${s_name} (${s_chance}): ${attr_short} T${line.tier} 💎 优良可用`,
                status: "good"
              });
            } else {
              slot_insights.push({
                slot: s_idx,
                slot_name: s_name,
                text: `${s_name} (${s_chance}): ${attr_short} T${line.tier}`,
                status: "normal"
              });
            }
          } else {
            if (prio >= 60 && line.tier < 12) {
              has_inversion_warning = true;
              slot_insights.push({
                slot: s_idx,
                slot_name: s_name,
                text: `${s_name} (${s_chance}): ${attr_short} T${line.tier} ⚠️ 白字勿锁 (防前置倒挂)`,
                status: "inversion"
              });
            } else if (line.tier >= 12) {
              slot_insights.push({
                slot: s_idx,
                slot_name: s_name,
                text: `${s_name} (${s_chance}): ${attr_short} T${line.tier} 🌟 蓝黑极品`,
                status: "god_tier"
              });
            } else {
              slot_insights.push({
                slot: s_idx,
                slot_name: s_name,
                text: `${s_name} (${s_chance}): ${attr_short} T${line.tier}`,
                status: "normal"
              });
            }
          }
        });

        let grade = "C (待开胚子)";
        if (score >= 350) grade = "SSS (天选毕业)";
        else if (score >= 220) grade = "S (极品后置)";
        else if (score >= 120) grade = "A (良好架构)";
        else if (has_inversion_warning) grade = "B (前置倒挂警告)";

        analysis[p] = {
          piece: p,
          piece_name: PIECE_NAMES_CN[p],
          ceiling_score: Math.round(score * 10) / 10,
          grade: grade,
          has_inversion_warning: has_inversion_warning,
          insights: slot_insights
        };
        total_ceiling_score += score;
      }

      return {
        total_score: Math.round(total_ceiling_score * 10) / 10,
        pieces: analysis
      };
    }

    recommend_next_action() {
      return this.compute_next_best_action();
    }

    compute_next_best_action() {
      const global_stats = this.get_global_stats();
      const ceiling_analysis = this.compute_ceiling_analysis();

      if (global_stats.is_all_satisfied) {
        return {
          status: "completed",
          recommended_piece: null,
          recommended_piece_name: "全部位已达标",
          action_type: "none",
          action_name: "已完成全部目标",
          locks: [],
          unlocks: [],
          cost_per_roll: 0,
          stage1_modules: 0.0,
          stage1_keys: 0,
          stage2_modules: 0.0,
          stage2_keys: 0,
          expected_modules: 0.0,
          expected_keys: 0,
          formula_modules: "0 + 0 = 0",
          formula_keys: "0 + 0 = 0",
          strategy_mode: this.strategy_mode,
          rationale: "恭喜！您设定的所有装备词条目标均已全部达成，无需继续消耗模块与钥匙。",
          decision_tree: [],
          global_stats: global_stats,
          ceiling_analysis: ceiling_analysis,
          pieces_analysis: {}
        };
      }

      const piece_targets = this.allocate_targets_to_pieces();
      const pieces_analysis = {};

      for (const p of PIECES) {
        const gear = this.gear_set[p];
        const targets_for_p = piece_targets[p];
        const solver = new SingleGearDPSolver(targets_for_p, this.lock_mode, this.strategy_mode);
        const plan = solver.get_best_action_for_gear(gear);

        const curr_sat = solver.count_satisfied_targets(gear);
        const target_sat = Object.keys(targets_for_p).length;
        let needed_gain = Math.max(0, target_sat - curr_sat);

        let piece_val_gain = 0.0;
        let piece_weighted_val_gain = 0.0;
        for (const [t_attr, min_t] of Object.entries(targets_for_p)) {
          const t_val = (TIER_VALUES[t_attr] || [])[min_t - 1] || 0.0;
          const curr_attr_val = gear.lines.filter(l => l.attribute === t_attr).reduce((a, b) => a + b.value, 0.0);
          const glob_def = global_stats.sum_deficits[t_attr] || 0.0;
          if (glob_def > 0) {
            const val_gap = Math.min(glob_def, Math.max(0.0, t_val - curr_attr_val));
            const attr_w = (ATTRIBUTE_PRIORITIES[t_attr] || 50) / 100.0;
            piece_val_gain += val_gap;
            piece_weighted_val_gain += val_gap * attr_w;
          }
        }

        if (needed_gain === 0 && piece_weighted_val_gain > 0.1) {
          needed_gain = 1;
        }

        const eff_cost = (plan.recommended_action === "change_effects") ? plan.stage1_modules : plan.stage2_modules;
        let roi = 0.0;
        if (this.strategy_mode === "ceiling" && piece_weighted_val_gain > 0) {
          roi = piece_weighted_val_gain / Math.max(0.5, eff_cost);
        } else if (needed_gain > 0) {
          roi = needed_gain / Math.max(0.5, eff_cost);
        }

        pieces_analysis[p] = {
          piece: p,
          piece_name: PIECE_NAMES_CN[p],
          assigned_targets: targets_for_p,
          currently_satisfied: curr_sat,
          needed_gain: needed_gain,
          piece_val_gain: Math.round(piece_val_gain * 100) / 100,
          piece_weighted_val_gain: Math.round(piece_weighted_val_gain * 100) / 100,
          plan: plan,
          roi: roi
        };
      }

      const pieces_with_sub2_satisfied = PIECES.filter(p => {
        const assigned_cnt = Object.keys(pieces_analysis[p].assigned_targets).length;
        return pieces_analysis[p].currently_satisfied < Math.min(2, assigned_cnt);
      });

      let best_p = null;
      let best_score = -9999.0;

      for (const p of PIECES) {
        const analysis = pieces_analysis[p];
        if (analysis.needed_gain === 0) continue;

        const plan = analysis.plan;
        const gear = this.gear_set[p];
        const present_target_count = gear.lines.filter(l => l.attribute && l.attribute in this.target_counts).length;
        const is_blank_piece = (present_target_count === 0);
        const blank_pieces_exist = PIECES.some(other_p => {
          if (other_p === p) return false;
          return this.gear_set[other_p].lines.filter(l => l.attribute && l.attribute in this.target_counts).length === 0;
        });

        let washes_away_target = false;
        let washes_away_satisfied_attr = false;
        let washes_away_secondary_attr = false;
        if (plan.recommended_action === "change_effects") {
          gear.lines.forEach((line, l_idx) => {
            if (line.attribute && line.attribute in this.target_counts) {
              if (!plan.lock_indices.includes(l_idx)) {
                washes_away_target = true;
                const curr_tot = global_stats.total_sums[line.attribute] || 0.0;
                const t_tot = global_stats.target_sums[line.attribute] || 0.0;
                if (curr_tot >= t_tot - 1e-4) {
                  washes_away_satisfied_attr = true;
                }
              }
            } else if (line.attribute && this.is_secondary_enabled && this.secondary_attrs.includes(line.attribute)) {
              if (line.tier >= this.secondary_min_tier && !plan.lock_indices.includes(l_idx)) {
                washes_away_secondary_attr = true;
              }
            }
          });
        }

        const needed_primary_on_p = Object.keys(analysis.assigned_targets).filter(a => a in this.target_counts && !gear.lines.some(l => l.attribute === a)).length;

        let score = 0.0;
        if (this.strategy_mode === "speed") {
          score = analysis.roi * 100.0;

          const is_two_lock_fishing = (
            plan.recommended_action === "change_effects" &&
            plan.lock_indices.length === 2 &&
            !plan.lock_indices.includes(2)
          );
          if (is_two_lock_fishing && pieces_with_sub2_satisfied.length > 0) {
            score -= 500.0;
          }

          if (plan.recommended_action === "reset_attributes") score += 35.0;
          if (plan.lock_indices.includes(1)) score += 35.0;
          else if (plan.lock_indices.includes(2)) score += 50.0;

          // 1-lock slot 3 secondary preservation bonus
          if (plan.lock_indices.includes(2) && this.is_secondary_enabled) {
            if (this.secondary_attrs.includes(gear.lines[2].attribute)) {
              score += 35.0;
            }
          }

          // Anti-crowding inversion: do not lock slot 2 secondary to force primary into 3-slot
          if (plan.lock_indices.includes(1) &&
              this.is_secondary_enabled &&
              this.secondary_attrs.includes(gear.lines[1].attribute) &&
              !plan.lock_indices.includes(2) &&
              needed_primary_on_p > 0) {
            score -= 250.0;
          }

          if (is_blank_piece) score += 80.0;
          else if (plan.recommended_action === "change_effects" && plan.lock_indices.length === 0) {
            score += 10.0;
          }
        } else {
          score = analysis.roi * 50.0;

          if (plan.lock_indices.includes(2)) score += 80.0;
          if (plan.lock_indices.includes(1)) score += 45.0;
          if (plan.lock_indices.includes(0) && !plan.lock_indices.includes(2)) score -= 60.0;

          if ("elemental_damage" in analysis.assigned_targets && !gear.lines.some(l => l.attribute === "elemental_damage")) {
            score += 40.0;
          } else if ("atk" in analysis.assigned_targets && !gear.lines.some(l => l.attribute === "atk")) {
            score += 20.0;
          }

          if (is_blank_piece) score += 60.0;

          const is_two_lock_fishing = (
            plan.recommended_action === "change_effects" &&
            plan.lock_indices.length === 2 &&
            !plan.lock_indices.includes(2)
          );
          if (is_two_lock_fishing && pieces_with_sub2_satisfied.length > 0) {
            score -= 600.0;
          }

          if (plan.recommended_action === "reset_attributes") score += 40.0;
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
        for (const p of PIECES) {
          if (pieces_analysis[p].needed_gain > 0) {
            best_p = p;
            break;
          }
        }
      }

      const best_analysis = pieces_analysis[best_p];
      const best_plan = best_analysis.plan;
      const chosen_gear = this.gear_set[best_p];

      const recommended_locks = best_plan.lock_indices.slice();
      chosen_gear.lines.forEach((line, idx) => {
        if (line.lock_type === "module" && !recommended_locks.includes(idx)) {
          recommended_locks.push(idx);
        }
      });
      recommended_locks.sort((a, b) => a - b);

      const recommended_unlocks = [];
      chosen_gear.lines.forEach((line, idx) => {
        if (!recommended_locks.includes(idx) && line.is_locked) {
          if (line.lock_type !== "module") {
            recommended_unlocks.push(idx);
          }
        }
      });

      const action_name = (best_plan.recommended_action === "change_effects")
        ? "【变更效果】(Change Effects)"
        : "【重新设置数值】(Reset Attributes)";

      const cost_per_roll = best_plan.cost_per_roll;
      const num_locks = recommended_locks.length;
      let key_cost_per_roll = 0;
      if (num_locks === 1) key_cost_per_roll = CUSTOM_LOCK_KEY_COST[1];
      else if (num_locks >= 2) key_cost_per_roll = CUSTOM_LOCK_KEY_COST[1] + CUSTOM_LOCK_KEY_COST[2];

      let module_perm_fee = 0;
      if (num_locks === 1) module_perm_fee = CUSTOM_MODULE_PERM_LOCK_COST[1];
      else if (num_locks >= 2) module_perm_fee = CUSTOM_MODULE_PERM_LOCK_COST[1] + CUSTOM_MODULE_PERM_LOCK_COST[2];

      const target_names_str = Object.keys(best_analysis.assigned_targets).map(k => ATTRIBUTE_SHORT_CN[k] || k).join("、");
      const mode_title = (this.strategy_mode === "speed") ? "🚀 **速成达标**" : "👑 **极限上限**";
      const rationale_lines = [
        `${mode_title}：【${PIECE_NAMES_CN[best_p]}】承载目标 [${target_names_str}]。`
      ];

      if (global_stats.is_primary_satisfied && !global_stats.is_all_satisfied) {
        rationale_lines.push(`✨ **副词条补充阶段**：全部主词条已达成！当前正在为【${PIECE_NAMES_CN[best_p]}】补充圈选副词条以冲刺 12 词条满配。`);
      }

      if (best_plan.recommended_action === "reset_attributes") {
        rationale_lines.push("✨ **策略建议**：词条种类已集齐，直接【重新设置数值】冲高阶（新机制不重阶，无洗掉词条风险）。");
      } else {
        if (num_locks > 0) {
          const locked_names = recommended_locks.map(i => `第${i+1}栏 (${ATTRIBUTE_SHORT_CN[chosen_gear.lines[i].attribute] || ''} T${chosen_gear.lines[i].tier})`);
          rationale_lines.push(`🔒 **锁定方案**：锁定 ${locked_names.join(", ")}，洗剩余栏位成本最低。`);
          if (recommended_locks.includes(1) && !recommended_locks.includes(0)) {
            const slot2_attr = ATTRIBUTE_SHORT_CN[chosen_gear.lines[1].attribute] || '';
            const slot2_t = chosen_gear.lines[1].tier;
            rationale_lines.push(`💎 **保留2槽锁洗1槽**：第 2 栏【${slot2_attr} T${slot2_t}】出现率仅 50% 极其珍贵，果断锁定保护！利用 1 槽 100% 天然必出特性，以 2 模块/抽超低成本定向洗出 1 槽目标词条。`);
          }
        } else {
          rationale_lines.push("⚡ **洗练建议**：保持 **0 锁直接洗**（每次 1 模块），优先出 2/3 槽目标词条。");
          if (chosen_gear.lines[0].attribute in best_analysis.assigned_targets && chosen_gear.lines[0].tier < 12) {
            const slot1_attr_name = ATTRIBUTE_SHORT_CN[chosen_gear.lines[0].attribute] || '';
            const slot1_tier = chosen_gear.lines[0].tier;
            rationale_lines.push(`💡 **1 槽暂不锁**：当前 1 槽【${slot1_attr_name} T${slot1_tier}】为白字。1 槽天然必出，白字不值得锁；留 0 锁抽后槽，并保留未来冲击 T12+ 蓝黑极品空间。`);
          }
        }
      }

      if (this.lock_mode === "key" && best_plan.expected_keys > 0) {
        rationale_lines.push(
          `📊 **花费拆解**：洗词条阶段 **~${best_plan.stage1_modules} 颗石头** (${best_plan.stage1_keys} 把钥匙) + 单独洗数值阶段 **~${best_plan.stage2_modules} 颗石头** (${best_plan.stage2_keys} 把钥匙) = 总计 **~${best_plan.expected_modules} 颗石头** (${best_plan.expected_keys} 把钥匙)。`
        );
      } else {
        rationale_lines.push(
          `📊 **花费拆解**：洗词条阶段 **~${best_plan.stage1_modules} 颗石头** + 单独洗数值阶段 **~${best_plan.stage2_modules} 颗石头** = 总计 **~${best_plan.expected_modules} 颗石头**。`
        );
      }

      const progress_items = [];
      for (const [attr, t_sum] of Object.entries(global_stats.target_sums)) {
        const c_sum = global_stats.total_sums[attr] || 0.0;
        const attr_name = ATTRIBUTE_SHORT_CN[attr] || attr;
        if (c_sum >= t_sum - 1e-4) {
          progress_items.append ? progress_items.push(`${attr_name} ${c_sum.toFixed(2)}% (≥${t_sum.toFixed(2)}% ✓达标)`) : progress_items.push(`${attr_name} ${c_sum.toFixed(2)}% (≥${t_sum.toFixed(2)}% ✓达标)`);
        } else {
          progress_items.push(`${attr_name} ${c_sum.toFixed(2)}%/${t_sum.toFixed(2)}% (缺${(t_sum - c_sum).toFixed(2)}%)`);
        }
      }
      if (progress_items.length > 0) {
        rationale_lines.push(`🎯 **综合数值进度**：${progress_items.join("，")}。`);
      }

      if (this.strategy_mode === "ceiling") {
        rationale_lines.push("👑 **上限导向**：核心词条后置（2/3 槽锁死），1 槽保留 100% 必出特性用于后续冲极品黑字。");
      }

      const decision_tree = this._build_decision_tree(best_p, chosen_gear, best_plan, best_analysis.assigned_targets);

      return {
        status: "ready",
        recommended_piece: best_p,
        recommended_piece_name: PIECE_NAMES_CN[best_p],
        action_type: best_plan.recommended_action,
        action_name: action_name,
        locks: recommended_locks,
        unlocks: recommended_unlocks,
        cost_per_roll: cost_per_roll,
        key_cost_per_roll: key_cost_per_roll,
        perm_module_lock_cost: module_perm_fee,
        stage1_modules: best_plan.stage1_modules,
        stage1_keys: best_plan.stage1_keys,
        stage2_modules: best_plan.stage2_modules,
        stage2_keys: best_plan.stage2_keys,
        expected_modules: best_plan.expected_modules,
        expected_keys: best_plan.expected_keys,
        formula_modules: best_plan.formula_modules,
        formula_keys: best_plan.formula_keys,
        lock_mode: this.lock_mode,
        strategy_mode: this.strategy_mode,
        rationale: rationale_lines.join("\n\n"),
        decision_tree: decision_tree,
        global_stats: global_stats,
        ceiling_analysis: ceiling_analysis,
        pieces_analysis: pieces_analysis
      };
    }

    _build_decision_tree(piece, gear, plan, assigned_targets) {
      const tree = [];
      const target_keys = Object.keys(assigned_targets);

      if (plan.recommended_action === "reset_attributes") {
        tree.push({
          condition: "若数值阶级跃迁至期望标准 (T12+ 蓝黑字)",
          action: "果断【应用新数值】，该部位正式达标。",
          type: "success"
        });
        tree.push({
          condition: "若新数值未达标",
          action: "选择【维持原数值】，继续重设数值。",
          type: "retry"
        });
      } else {
        const missing_attrs = target_keys.filter(a => !gear.lines.some(l => l.attribute === a));
        if (missing_attrs.length > 0) {
          const sample_attr_name = ATTRIBUTE_SHORT_CN[missing_attrs[0]] || missing_attrs[0];
          tree.push({
            condition: `若下一抽洗出目标词条【${sample_attr_name}】`,
            action: "选择【应用新效果】并转锁，继续洗其余空位。",
            type: "success"
          });
        }
        tree.push({
          condition: "若出现其他目标词条（如攻击/装弹等）",
          action: "保留并根据全局 4 件套缺口评估是否转洗其他部位。",
          type: "pivot"
        });
        tree.push({
          condition: "若全为无效词条或空槽",
          action: "选择【维持原效果】，继续洗练。",
          type: "retry"
        });
      }

      return tree;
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
