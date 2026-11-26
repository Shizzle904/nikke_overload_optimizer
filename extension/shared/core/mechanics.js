/**
 * Overload Gear Mechanics & Roll Simulation (2026.09 dual anti-duplication rules).
 */
(function (global) {
  'use strict';

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  var C = ns.constants || (typeof require === 'function' ? require('./constants.js') : {});

  var TIER_VALUES = C.TIER_VALUES;
  var TIER_WEIGHTS = C.TIER_WEIGHTS;
  var SLOT_CHANCES = C.SLOT_CHANCES;
  var ATTRIBUTE_WEIGHTS = C.ATTRIBUTE_WEIGHTS;

  /** Return true if a gear line carries any active lock (key, module, or legacy boolean). */
  function is_line_locked(line) {
    if (!line) return false;
    return Boolean(
      line.is_locked === true ||
      line.lock_type === 'key' ||
      line.lock_type === 'module' ||
      line.lock_type === 'locked'
    );
  }

  /** Represents a single overload gear attribute slot. */
  class LineState {
    constructor(attribute = null, tier = 11, lock_type = 'none') {
      this.attribute = attribute;
      this.tier = tier;
      this.lock_type = lock_type || 'none';
      this._is_locked = (this.lock_type === 'key' || this.lock_type === 'module' || this.lock_type === 'locked');
    }

    get is_locked() {
      return this._is_locked || this.lock_type === 'key' || this.lock_type === 'module' || this.lock_type === 'locked';
    }

    set is_locked(val) {
      this._is_locked = Boolean(val);
      if (val) {
        if (!this.lock_type || this.lock_type === 'none') {
          this.lock_type = 'key';
        }
      } else {
        this.lock_type = 'none';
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
      var lockType = 'none';
      if (data.lock_type === 'key' || data.lock_type === 'module' || data.lock_type === 'locked') {
        lockType = data.lock_type;
      } else if (data.is_locked || data.lock) {
        lockType = 'key';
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

  /** Represents a single overload gear piece with 3 line slots. */
  class GearState {
    constructor(lines = null) {
      if (!lines) {
        this.lines = [new LineState(), new LineState(), new LineState()];
      } else {
        this.lines = lines.map(function (l) { return l.clone(); });
        while (this.lines.length < 3) {
          this.lines.push(new LineState());
        }
      }
    }

    get locked_count() {
      return this.lines.filter(function (l) { return l.is_locked; }).length;
    }

    clone() {
      return new GearState(this.lines);
    }

    to_dict() {
      return {
        lines: this.lines.map(function (l) { return l.to_dict(); })
      };
    }

    static from_dict(data) {
      if (!data) return new GearState();
      var rawLines = data.lines || [];
      var lines = rawLines.map(function (ld) { return LineState.from_dict(ld); });
      return new GearState(lines);
    }
  }

  /** Draw a random tier (1..15) according to TIER_WEIGHTS. */
  function draw_tier() {
    var r = Math.random();
    var cum = 0.0;
    for (var i = 0; i < TIER_WEIGHTS.length; i++) {
      cum += TIER_WEIGHTS[i];
      if (r <= cum || i === TIER_WEIGHTS.length - 1) {
        return i + 1;
      }
    }
    return 15;
  }

  /** Draw a random tier (1..15) excluding a specified tier. */
  function draw_tier_excluding(exclude_tier) {
    if (exclude_tier < 1 || exclude_tier > 15) return draw_tier();
    var remainingWeights = TIER_WEIGHTS.slice();
    remainingWeights[exclude_tier - 1] = 0.0;
    var totalRemaining = remainingWeights.reduce(function (a, b) { return a + b; }, 0);
    if (totalRemaining <= 0) return draw_tier();

    var r = Math.random() * totalRemaining;
    var cum = 0.0;
    for (var i = 0; i < remainingWeights.length; i++) {
      cum += remainingWeights[i];
      if (r <= cum || i === remainingWeights.length - 1) {
        return i + 1;
      }
    }
    return 15;
  }

  var _CONDITIONAL_TIER_PROBS = (function () {
    var table = [TIER_WEIGHTS.slice()];
    for (var exTier = 1; exTier <= 15; exTier++) {
      var weights = TIER_WEIGHTS.slice();
      weights[exTier - 1] = 0.0;
      var total = 0.0;
      for (var wi = 0; wi < weights.length; wi++) total += weights[wi];
      if (total <= 0) {
        table.push(TIER_WEIGHTS.slice());
      } else {
        table.push(weights.map(function (w) { return w / total; }));
      }
    }
    return table;
  })();

  /** Return normalized 15-element tier probability vector excluding exclude_tier. */
  function get_conditional_tier_probs(exclude_tier) {
    if (exclude_tier === undefined || exclude_tier === null || exclude_tier < 1 || exclude_tier > 15) {
      return _CONDITIONAL_TIER_PROBS[0].slice();
    }
    return _CONDITIONAL_TIER_PROBS[exclude_tier | 0].slice();
  }

  /** Draw an attribute key without replacement from weights_dict excluding drawn_attrs_set. */
  function draw_attribute_without_replacement(weights_dict, drawn_attrs_set) {
    var pool = {};
    var entriesAll = Object.entries(weights_dict);
    for (var idx = 0; idx < entriesAll.length; idx++) {
      var attr = entriesAll[idx][0];
      var w = entriesAll[idx][1];
      if (!drawn_attrs_set.has(attr)) {
        pool[attr] = w;
      }
    }
    var totalW = Object.values(pool).reduce(function (a, b) { return a + b; }, 0);
    if (totalW === 0) return null;

    var r = Math.random() * totalW;
    var cum = 0.0;
    var entries = Object.entries(pool);
    for (var i = 0; i < entries.length; i++) {
      var a = entries[i][0];
      var wt = entries[i][1];
      cum += wt;
      if (r <= cum || i === entries.length - 1) {
        return a;
      }
    }
    return null;
  }

  /** Simulate one "Change Effects" roll with 2026.09 duplicate-tier protection. */
  function roll_change_effects(gear) {
    var gearObj = (gear instanceof GearState) ? gear : GearState.from_dict(gear);
    var new_lines = [];
    var locked_attrs = new Set();
    for (var li = 0; li < gearObj.lines.length; li++) {
      var l = gearObj.lines[li];
      if (is_line_locked(l) && l.attribute) {
        locked_attrs.add(l.attribute);
      }
    }

    var drawn_in_this_roll = new Set(locked_attrs);

    for (var slot_idx = 0; slot_idx < 3; slot_idx++) {
      var old_line = gearObj.lines[slot_idx];

      if (is_line_locked(old_line)) {
        new_lines.push(old_line.clone());
        continue;
      }

      var p_open = SLOT_CHANCES[slot_idx];
      if (Math.random() > p_open) {
        new_lines.push(new LineState(null, 11, 'none'));
        continue;
      }

      var drawn_attr = draw_attribute_without_replacement(ATTRIBUTE_WEIGHTS, drawn_in_this_roll);
      if (!drawn_attr) {
        new_lines.push(new LineState(null, 11, 'none'));
        continue;
      }
      drawn_in_this_roll.add(drawn_attr);

      var drawn_tier = draw_tier();

      // 2026.09 Update Rule 1: Duplicate effect protection on Change Effects
      if (old_line.attribute === drawn_attr && old_line.tier === drawn_tier) {
        drawn_tier = draw_tier_excluding(old_line.tier);
      }

      new_lines.push(new LineState(drawn_attr, drawn_tier, 'none'));
    }

    return new GearState(new_lines);
  }

  /** Simulate one "Reset Attributes" roll with 2026.09 duplicate-tier exclusion. */
  function roll_reset_attributes(gear) {
    var gearObj = (gear instanceof GearState) ? gear : GearState.from_dict(gear);
    var new_lines = [];
    for (var slot_idx = 0; slot_idx < 3; slot_idx++) {
      var line = gearObj.lines[slot_idx];
      if (is_line_locked(line) || !line.attribute) {
        new_lines.push(line.clone());
        continue;
      }

      // 2026.09 Update Rule 2: Duplicate value protection on Reset Attributes
      var new_tier = draw_tier_excluding(line.tier);
      new_lines.push(new LineState(line.attribute, new_tier, line.lock_type));
    }
    return new GearState(new_lines);
  }

  var mechanics = {
    is_line_locked: is_line_locked,
    LineState: LineState,
    GearState: GearState,
    draw_tier: draw_tier,
    draw_tier_excluding: draw_tier_excluding,
    get_conditional_tier_probs: get_conditional_tier_probs,
    draw_attribute_without_replacement: draw_attribute_without_replacement,
    roll_change_effects: roll_change_effects,
    roll_reset_attributes: roll_reset_attributes
  };

  ns.mechanics = mechanics;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = mechanics;
  }
})(typeof window !== 'undefined' ? window : globalThis);
