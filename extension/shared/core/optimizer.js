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
})(typeof window !== 'undefined' ? window : globalThis);
