/**
 * Stage-2 (Reset Attributes) Keep-Old vs Apply-New policy model for UI guidance (v2.1).
 * 1:1 mirror of core/s2_policy.py.
 */
(function (global) {
  'use strict';

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  var C = ns.constants || (typeof require === 'function' ? require('./constants.js') : {});
  var Mech = ns.mechanics || (typeof require === 'function' ? require('./mechanics.js') : {});

  var REROLL_MODULE_COST = C.REROLL_MODULE_COST;
  var ATTRIBUTE_SHORT_CN = C.ATTRIBUTE_SHORT_CN || {};
  var get_conditional_tier_probs = Mech.get_conditional_tier_probs;

  var REP_TIER = [1, 6, 11];
  var EPS = 1e-9;
  var HIGH_REQ_TIER = 11;
  var CLASS_NAMES = ['L', 'M', 'H', 'S'];

  function tier_class(tier, req_t) {
    if (tier >= req_t) return 3;
    if (tier <= 5) return 0;
    if (tier <= 10) return 1;
    return 2;
  }

  function _class_probs(cur_tier, req_t) {
    var cp = get_conditional_tier_probs(cur_tier);
    var acc = [0.0, 0.0, 0.0, 0.0];
    for (var t = 1; t <= 15; t++) {
      var p = cp[t - 1];
      if (p > 0.0) acc[tier_class(t, req_t)] += p;
    }
    return acc;
  }

  function _roll_cost(num_locks) {
    var k = Math.min(2, Math.max(0, parseInt(num_locks, 10) || 0));
    return Number(REROLL_MODULE_COST[k] || 1);
  }

  function _key(st) { return st.join(','); }
  function _countMet(st) { var c = 0; for (var i = 0; i < st.length; i++) if (st[i] === 3) c++; return c; }

  function S2PolicyModel(req_tiers, base_locks) {
    this.req = req_tiers.map(function (r) { return Math.max(1, Math.min(15, parseInt(r, 10) || 11)); });
    this.n = this.req.length;
    this.base = Math.min(2, Math.max(0, parseInt(base_locks, 10) || 0));
    this.valid = [];
    this.rep_probs = [];
    for (var i = 0; i < this.n; i++) {
      var rt = this.req[i];
      var vc = [];
      var pm = {};
      var los = [1, 6, 11];
      for (var c = 0; c < 3; c++) {
        if (rt > los[c]) {
          vc.push(c);
          pm[c] = _class_probs(REP_TIER[c], rt);
        }
      }
      vc.push(3);
      this.valid.push(vc);
      this.rep_probs.push(pm);
    }
    this.v_opt = {};
    this.v_greedy = {};
    this._solve();
  }

  S2PolicyModel.prototype._states = function () {
    var out = [[]];
    for (var i = 0; i < this.n; i++) {
      var nxt = [];
      for (var s = 0; s < out.length; s++) {
        for (var v = 0; v < this.valid[i].length; v++) nxt.push(out[s].concat([this.valid[i][v]]));
      }
      out = nxt;
    }
    return out;
  };

  S2PolicyModel.prototype.state_cost = function (st) {
    return _roll_cost(this.base + _countMet(st));
  };

  S2PolicyModel.prototype._outcomes = function (st) {
    var res = [{ v: [], p: 1.0 }];
    for (var i = 0; i < st.length; i++) {
      var c = st[i];
      if (c === 3) {
        res = res.map(function (o) { return { v: o.v.concat([3]), p: o.p }; });
        continue;
      }
      var probs = this.rep_probs[i][c];
      var nxt = [];
      for (var r = 0; r < res.length; r++) {
        for (var c2 = 0; c2 < 4; c2++) {
          var q = probs[c2];
          if (q > 1e-12) nxt.push({ v: res[r].v.concat([c2]), p: res[r].p * q });
        }
      }
      res = nxt;
    }
    return res;
  };

  S2PolicyModel.prototype._solve = function () {
    var self = this;
    var states = this._states();
    var byUnmet = {};
    var outs = {};
    states.forEach(function (st) {
      var k = st.length - _countMet(st);
      (byUnmet[k] = byUnmet[k] || []).push(st);
      outs[_key(st)] = self._outcomes(st);
    });
    var ks = Object.keys(byUnmet).map(Number).sort(function (a, b) { return a - b; });
    [[this.v_opt, false], [this.v_greedy, true]].forEach(function (pair) {
      var table = pair[0];
      var greedy = pair[1];
      ks.forEach(function (k) {
        var group = byUnmet[k];
        group.forEach(function (st) { table[_key(st)] = k === 0 ? 0.0 : 1e6; });
        if (k === 0) return;
        for (var it = 0; it < 80; it++) {
          var diff = 0.0;
          for (var g = 0; g < group.length; g++) {
            var st = group[g];
            var sk = _key(st);
            var v_cur = table[sk];
            var met_cur = _countMet(st);
            var p_keep = 0.0;
            var acc = 0.0;
            var os = outs[sk];
            for (var oi = 0; oi < os.length; oi++) {
              var nk = _key(os[oi].v);
              var pr = os[oi].p;
              if (nk === sk) { p_keep += pr; continue; }
              var vn = table[nk];
              var take = greedy ? (_countMet(os[oi].v) > met_cur) : (vn < v_cur - 1e-12);
              if (take) acc += pr * vn;
              else p_keep += pr;
            }
            var v_new = (self.state_cost(st) + acc) / Math.max(1e-9, 1.0 - p_keep);
            diff = Math.max(diff, Math.abs(v_new - v_cur));
            table[sk] = v_new;
          }
          if (diff < 1e-10) break;
        }
      });
    });
  };

  S2PolicyModel.prototype.lock_form = function (tiers) {
    var self = this;
    return tiers.map(function (t, i) { return tier_class(parseInt(t, 10), self.req[i]); });
  };

  S2PolicyModel.prototype.evaluate = function (tiers) {
    var st = this.lock_form(tiers);
    var v_lock = this.v_opt[_key(st)] || 0.0;
    var nMet = _countMet(st);
    if (nMet === 0 || nMet === this.n) {
      return { value: v_lock, lock_now: true, v_lock: v_lock, v_roll: v_lock };
    }
    var outs = [{ v: [], p: 1.0 }];
    for (var i = 0; i < tiers.length; i++) {
      var probs = _class_probs(parseInt(tiers[i], 10), this.req[i]);
      var nxt = [];
      for (var r = 0; r < outs.length; r++) {
        for (var c2 = 0; c2 < 4; c2++) {
          var q = probs[c2];
          if (q > 1e-12) nxt.push({ v: outs[r].v.concat([c2]), p: outs[r].p * q });
        }
      }
      outs = nxt;
    }
    var c0 = _roll_cost(this.base);
    var r_val = v_lock;
    for (var it = 0; it < 80; it++) {
      var acc = 0.0;
      var p_keep = 0.0;
      for (var oi = 0; oi < outs.length; oi++) {
        var vn = this.v_opt[_key(outs[oi].v)] || 0.0;
        if (vn < r_val - 1e-12) acc += outs[oi].p * vn;
        else p_keep += outs[oi].p;
      }
      var r_new = (c0 + acc) / Math.max(1e-9, 1.0 - p_keep);
      if (Math.abs(r_new - r_val) < 1e-10) { r_val = r_new; break; }
      r_val = r_new;
    }
    var lock_now = v_lock <= r_val + EPS;
    return { value: Math.min(v_lock, r_val), lock_now: lock_now, v_lock: v_lock, v_roll: r_val };
  };

  S2PolicyModel.prototype.greedy_value = function (tiers) {
    return this.v_greedy[_key(this.lock_form(tiers))] || 0.0;
  };

  var _MODEL_CACHE = new Map();

  function get_model(req_tiers, base_locks) {
    var req = req_tiers.map(function (r) { return parseInt(r, 10); });
    var base = Math.min(2, Math.max(0, parseInt(base_locks, 10) || 0));
    var key = req.join(',') + '|' + base;
    var m = _MODEL_CACHE.get(key);
    if (!m) {
      m = new S2PolicyModel(req, base);
      if (_MODEL_CACHE.size > 256) _MODEL_CACHE.clear();
      _MODEL_CACHE.set(key, m);
    }
    return m;
  }

  function _r2(x) { return Math.round(x * 100) / 100; }
  function _r1(x) { return Math.round(x * 10) / 10; }

  function decide_keep_or_apply(req_tiers, base_locks, old_tiers, new_tiers) {
    var model = get_model(req_tiers, base_locks);
    var ev_old = model.evaluate(old_tiers);
    var ev_new = model.evaluate(new_tiers);
    var apply_new = ev_new.value < ev_old.value - 1e-6;
    var new_cls = model.lock_form(new_tiers);
    var old_cls = model.lock_form(old_tiers);
    var lock_slots = [];
    var hold_unlocked = [];
    if (apply_new) {
      var met_new = [];
      new_cls.forEach(function (c, i) { if (c === 3) met_new.push(i); });
      if (ev_new.lock_now) lock_slots = met_new;
      else hold_unlocked = met_new;
    }
    var n_met_new = _countMet(new_cls);
    var reason;
    var i;
    var anyHit = false;
    var anyDown = false;
    for (i = 0; i < model.n; i++) {
      if (new_cls[i] === 3 && old_cls[i] < 3) anyHit = true;
      if (new_cls[i] === 0 && (old_cls[i] === 1 || old_cls[i] === 2)) anyDown = true;
    }
    if (!apply_new) reason = 'keep';
    else if (n_met_new === model.n) reason = 'done';
    else if (anyHit) reason = 'hit';
    else if (anyDown) reason = 'downgrade';
    else reason = 'improve';
    return {
      apply: Boolean(apply_new),
      reason: reason,
      lock_slots: lock_slots,
      hold_unlocked: hold_unlocked,
      value_old: _r2(ev_old.value),
      value_new: _r2(ev_new.value),
      saving: _r2(Math.max(0.0, ev_old.value - ev_new.value))
    };
  }

  function build_s2_policy_hints(slots, base_locks) {
    var baseInt = parseInt(base_locks, 10) || 0;
    if (!slots || slots.length === 0) {
      return {
        active: false, downgrade_active: false, delayed_lock_active: false,
        estimated_saving_modules: 0.0, slots: [], banner_text: '',
        model: { req_tiers: [], base_locks: baseInt, cur_tiers: [], slot_indices: [] }
      };
    }
    var req = slots.map(function (s) { return parseInt(s.req_tier, 10); });
    var cur = slots.map(function (s) { return parseInt(s.cur_tier, 10); });
    var model = get_model(req, base_locks);
    var ev = model.evaluate(cur);
    var greedy = model.greedy_value(cur);
    var saving = _r1(Math.max(0.0, greedy - ev.value));
    var st = model.lock_form(cur);
    var any_unmet = st.some(function (c) { return c < 3; });
    var out_slots = slots.map(function (s, i) {
      var c = st[i];
      var status = 'normal';
      var tip = '';
      if (c === 3) {
        if (any_unmet && !ev.lock_now) {
          status = 'delayed_unlock';
          tip = '暂不锁：维持低单抽成本，等同件难槽达标后再补洗';
        }
      } else if (req[i] >= HIGH_REQ_TIER) {
        if (c === 0) {
          status = 'hold_low';
          tip = '已在 T1~T5 低档：没洗到目标时点【保留】，别升到中高档';
        } else {
          status = 'seek_downgrade';
          tip = '洗出 T1~T5 时点【应用】降到低档，下一抽命中率更高';
        }
      }
      return {
        slot: parseInt(s.slot, 10), attr: s.attr, attr_short: s.attr_short || '',
        current_tier: cur[i], req_tier: req[i], tier_class: CLASS_NAMES[c],
        status: status, tip: tip
      };
    });
    var downgrade_active = out_slots.some(function (o) { return o.status === 'hold_low' || o.status === 'seek_downgrade'; });
    var delayed_active = out_slots.some(function (o) { return o.status === 'delayed_unlock'; });
    var active = (downgrade_active && saving >= 1.0) || delayed_active;
    var banner = '';
    if (active) {
      var parts = [];
      var nm = function (arr) { return arr.map(function (o) { return '#' + (o.slot + 1); }).join('、'); };
      if (delayed_active) {
        parts.push('暂不锁 ' + nm(out_slots.filter(function (o) { return o.status === 'delayed_unlock'; })) + '，先一起洗难槽');
      }
      var seek = out_slots.filter(function (o) { return o.status === 'seek_downgrade'; });
      var hold = out_slots.filter(function (o) { return o.status === 'hold_low'; });
      if (seek.length) parts.push(nm(seek) + ' 洗出 T1~T5 点【应用】');
      if (hold.length) parts.push(nm(hold) + ' 没中就点【保留】守住低档');
      banner = '卡低档提率：' + parts.join('；');
      if (saving >= 1.0) banner += '，预计省 ~' + saving.toFixed(1) + ' 石';
    }
    return {
      active: Boolean(active),
      downgrade_active: Boolean(downgrade_active),
      delayed_lock_active: Boolean(delayed_active),
      estimated_saving_modules: saving,
      slots: out_slots,
      banner_text: banner,
      model: {
        req_tiers: req, base_locks: model.base, cur_tiers: cur,
        slot_indices: slots.map(function (s) { return parseInt(s.slot, 10); })
      }
    };
  }

  /** Mixin for SingleGearDPSolver (mirror of Stage2MarkovMixin.build_s2_policy_hints). */
  function build_s2_policy_hints_for_gear(gear, fixed_locks) {
    var slots = [];
    for (var idx = 0; idx < gear.lines.length; idx++) {
      var line = gear.lines[idx];
      if (fixed_locks.has(idx) || !line || !line.attribute) continue;
      var attr = line.attribute;
      var min_t;
      var eff_req_t;
      if (attr in this.target_attrs) {
        min_t = this.target_attrs[attr];
        eff_req_t = Math.max(min_t, this.floor_required_tiers[attr] || 1);
      } else if (this.secondary_needed > 0 && this.secondary_pool.includes(attr)) {
        min_t = eff_req_t = this.secondary_min_tier;
      } else {
        continue;
      }
      var req_t = line.tier < min_t ? min_t : eff_req_t;
      slots.push({
        slot: idx, attr: attr, attr_short: ATTRIBUTE_SHORT_CN[attr] || attr,
        cur_tier: parseInt(line.tier, 10), req_tier: parseInt(req_t, 10)
      });
    }
    return build_s2_policy_hints(slots, Math.min(2, fixed_locks.size));
  }

  var s2Policy = {
    tier_class: tier_class,
    S2PolicyModel: S2PolicyModel,
    get_model: get_model,
    decide_keep_or_apply: decide_keep_or_apply,
    build_s2_policy_hints: build_s2_policy_hints,
    methods: { build_s2_policy_hints: build_s2_policy_hints_for_gear }
  };
  ns.s2_policy = s2Policy;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = s2Policy;
  }
})(typeof window !== 'undefined' ? window : globalThis);
