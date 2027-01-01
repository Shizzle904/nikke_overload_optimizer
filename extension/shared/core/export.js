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
})(typeof window !== 'undefined' ? window : globalThis);
