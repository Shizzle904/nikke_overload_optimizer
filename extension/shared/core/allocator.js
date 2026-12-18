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
})(typeof window !== 'undefined' ? window : globalThis);
