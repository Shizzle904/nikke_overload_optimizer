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
})(typeof window !== 'undefined' ? window : globalThis);
