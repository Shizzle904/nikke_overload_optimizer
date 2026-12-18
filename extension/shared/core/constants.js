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
})(typeof window !== 'undefined' ? window : globalThis);
