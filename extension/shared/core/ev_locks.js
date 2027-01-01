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
})(typeof window !== 'undefined' ? window : globalThis);
