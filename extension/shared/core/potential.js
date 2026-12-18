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
})(typeof window !== 'undefined' ? window : globalThis);
