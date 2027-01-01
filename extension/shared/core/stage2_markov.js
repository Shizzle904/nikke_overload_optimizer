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
})(typeof window !== 'undefined' ? window : globalThis);
