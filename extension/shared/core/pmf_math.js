/**
 * Potential Scoring, Scarcity Exchange Rate, Erlang CDF & Exact PMF Quantile/Summary Math.
 */
(function (global) {
  'use strict';

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  var C = ns.constants || (typeof require === 'function' ? require('./constants.js') : {});

  var TIER_VALUES = C.TIER_VALUES;
  var ATTRIBUTE_WEIGHTS = C.ATTRIBUTE_WEIGHTS;
  var ATTRIBUTE_PRIORITIES = C.ATTRIBUTE_PRIORITIES;
  var SLOT_POTENTIAL_WEIGHTS = C.SLOT_POTENTIAL_WEIGHTS;
  var BASE_PRIMARY_POTENTIAL = C.BASE_PRIMARY_POTENTIAL;
  var SECONDARY_POOL_POTENTIAL = C.SECONDARY_POOL_POTENTIAL;
  var DEFAULT_KEY_PER_MODULE_RATE = C.DEFAULT_KEY_PER_MODULE_RATE;

  /** Return the minimum tier (1..15) whose value meets or exceeds min_value. */
  function min_tier_for_value(attr_key, min_value) {
    if (min_value <= 0) return 1;
    if (!attr_key || !TIER_VALUES[attr_key]) return 11;
    var tiers = TIER_VALUES[attr_key];
    for (var idx = 0; idx < tiers.length; idx++) {
      if (tiers[idx] >= min_value - 1e-6) return idx + 1;
    }
    return 15;
  }

  /** Map a piece potential score to [grade, cssClass]. */
  function get_potential_grade(score) {
    if (score >= 680) return ['SSS', 'sss'];
    if (score >= 500) return ['S', 's'];
    if (score >= 340) return ['A', 'a'];
    if (score >= 180) return ['B', 'b'];
    return ['C', 'c'];
  }

  /** Compute the v3 potential score for a single gear slot. */
  function compute_slot_potential_score(
    slot_idx,
    attr_key,
    tier,
    primary_targets,
    secondary_pool,
    min_tier,
    urgency
  ) {
    if (primary_targets === undefined) primary_targets = null;
    if (secondary_pool === undefined) secondary_pool = null;
    if (min_tier === undefined) min_tier = 11;
    if (urgency === undefined) urgency = 1.0;

    if (!attr_key || !(attr_key in ATTRIBUTE_WEIGHTS)) {
      return {
        score: 0.0,
        is_primary: false,
        is_secondary: false,
        inversion_penalty: false,
        tier_mult: 0.0
      };
    }

    var primary_set = new Set(primary_targets || []);
    var secondary_set = new Set(secondary_pool || []);
    var is_primary = primary_set.has(attr_key);
    var is_secondary = !is_primary && secondary_set.has(attr_key);

    if (!is_primary && !is_secondary) {
      return {
        score: 0.0,
        is_primary: false,
        is_secondary: false,
        inversion_penalty: false,
        tier_mult: 0.0
      };
    }

    var w_slot = (slot_idx >= 0 && slot_idx < SLOT_POTENTIAL_WEIGHTS.length)
      ? SLOT_POTENTIAL_WEIGHTS[slot_idx]
      : 1.0;

    var p_attr;
    if (is_primary) {
      var base_prio = ATTRIBUTE_PRIORITIES[attr_key] !== undefined ? ATTRIBUTE_PRIORITIES[attr_key] : 10;
      p_attr = Math.max(base_prio, BASE_PRIMARY_POTENTIAL);
      if ((ATTRIBUTE_WEIGHTS[attr_key] !== undefined ? ATTRIBUTE_WEIGHTS[attr_key] : 12) === 10) {
        p_attr *= 1.08;
      }
    } else {
      p_attr = SECONDARY_POOL_POTENTIAL;
    }

    var t = Math.max(1, Math.min(15, parseInt(tier || 1, 10) || 1));
    var t_min = Math.max(1, Math.min(15, parseInt(min_tier || 11, 10) || 11));
    var inversion_penalty = false;
    var m_tier;

    if (t >= 15) m_tier = 1.65;
    else if (t === 14) m_tier = 1.45;
    else if (t === 13) m_tier = 1.32;
    else if (t === 12) m_tier = 1.20;
    else if (t >= t_min) m_tier = 1.00 + 0.02 * (t - t_min);
    else {
      m_tier = 0.78 + 0.02 * t;
      if (slot_idx === 0) {
        m_tier *= 0.35;
        inversion_penalty = true;
      }
    }

    var score = w_slot * p_attr * Math.max(0.5, Number(urgency) || 1.0) * m_tier;
    return {
      score: Math.round(score * 100) / 100,
      is_primary: is_primary,
      is_secondary: is_secondary,
      inversion_penalty: inversion_penalty,
      tier_mult: Math.round(m_tier * 1000) / 1000
    };
  }

  /** Compute scarcity-adjusted effective keys-per-module exchange rate. */
  function compute_effective_exchange_rate(inventory_modules, inventory_keys, expected_rolls) {
    if (inventory_modules === undefined) inventory_modules = null;
    if (inventory_keys === undefined) inventory_keys = null;
    if (expected_rolls === undefined) expected_rolls = 0.0;

    var rate = DEFAULT_KEY_PER_MODULE_RATE;
    if (inventory_modules === null || inventory_modules === undefined || inventory_keys === null || inventory_keys === undefined) {
      return rate;
    }
    var inv_m = Math.max(0, parseInt(inventory_modules, 10) || 0);
    var inv_k = Math.max(0, parseInt(inventory_keys, 10) || 0);
    if (inv_m === 0 && inv_k === 0) return rate;

    var half_expected_keys = Math.max(60.0, expected_rolls * 15.0);
    if (inv_k < 60 || (expected_rolls > 0 && inv_k < half_expected_keys && inv_m >= 5)) {
      var scarcity = 1.0 - Math.min(1.0, inv_k / half_expected_keys);
      rate = Math.max(18.0, DEFAULT_KEY_PER_MODULE_RATE - 12.0 * scarcity);
    } else if (inv_m < 15 && inv_k >= 200) {
      var mod_scarcity = 1.0 - Math.min(1.0, inv_m / 15.0);
      rate = Math.min(48.0, DEFAULT_KEY_PER_MODULE_RATE + 18.0 * mod_scarcity);
    }
    return Math.round(rate * 100) / 100;
  }

  /** Compute Erlang CDF P(X <= available) for expected mean and shape k. */
  function compute_erlang_cdf(available, expected_mean, steps_shape) {
    if (steps_shape === undefined) steps_shape = 2.0;
    if (expected_mean <= 0) return 1.0;
    if (available <= 0) return 0.0;
    var k = Math.max(1, Math.min(12, Math.round(steps_shape)));
    var x = (k * Number(available)) / Number(expected_mean);
    if (x >= 500.0) return 0.999;
    var term = 1.0;
    var tail_sum = 1.0;
    for (var j = 1; j < k; j++) {
      term *= x / j;
      tail_sum += term;
    }
    var cdf = 1.0 - Math.exp(-x) * tail_sum;
    return Math.round(Math.max(0.01, Math.min(0.999, cdf)) * 10000) / 10000;
  }

  /** Return exact q-quantile roll count for a geometric sequence with distinct first-roll probability. */
  function geometric_quantile_rolls(p_init, p_retry, q) {
    if (p_retry === undefined) p_retry = null;
    if (q === undefined) q = 0.90;
    var p0 = Math.max(1e-6, Math.min(1.0, Number(p_init)));
    var pr = (p_retry === null || p_retry === undefined) ? p0 : Math.max(1e-6, Math.min(1.0, Number(p_retry)));
    var target_q = Math.max(0.0, Math.min(0.999999, Number(q)));
    if (target_q <= 0.0) return 1;
    if (p0 >= target_q - 1e-12) return 1;
    if (pr >= 1.0 - 1e-12) return 2;
    var rem_ratio = (1.0 - target_q) / Math.max(1e-12, 1.0 - p0);
    var extra_rolls = Math.ceil(Math.log(rem_ratio) / Math.log(1.0 - pr));
    return 1 + Math.max(1, extra_rolls);
  }

  /** Compute quantile from an exact PMF vector with geometric tail extrapolation beyond support. */
  function pmf_quantile(pmf, q, shift, step_hint) {
    if (q === undefined) q = 0.90;
    if (shift === undefined) shift = 0;
    if (step_hint === undefined) step_hint = 1;
    var baseShift = parseInt(shift || 0, 10) || 0;
    if (!pmf || pmf.length === 0) return Math.max(0, baseShift);
    var target_q = Math.max(0.0, Math.min(0.999999, Number(q)));
    var cdf = 0.0;
    for (var idx = 0; idx < pmf.length; idx++) {
      cdf += pmf[idx];
      if (cdf >= target_q - 1e-12) {
        return baseShift + idx;
      }
    }
    var step = Math.max(1, parseInt(step_hint || 1, 10) || 1);
    var tail_end = pmf[pmf.length - 1];
    var tail_prev = pmf.length > step ? pmf[pmf.length - 1 - step] : 0.0;
    var r = 0.95;
    if (tail_prev > 1e-15 && tail_end > 1e-15 && tail_end < tail_prev) {
      r = Math.max(0.5, Math.min(0.999, tail_end / tail_prev));
    }
    var rem_tail = Math.max(1e-12, 1.0 - cdf);
    var rem_target = Math.max(1e-12, 1.0 - target_q);
    var extra_steps = Math.max(1, Math.ceil(Math.log(rem_target / rem_tail) / Math.log(r)));
    return baseShift + (pmf.length - 1) + extra_steps * step;
  }

  /** Evaluate CDF at a given budget on a shifted PMF vector. */
  function pmf_cdf_at(pmf, budget, shift) {
    if (shift === undefined) shift = 0;
    if (!pmf || pmf.length === 0) return 1.0;
    var baseShift = parseInt(shift || 0, 10) || 0;
    var b = Number(budget);
    if (b < baseShift) return 0.0;
    var idx_cap = Math.min(pmf.length - 1, Math.floor(b - baseShift));
    var cdf = 0.0;
    for (var i = 0; i <= idx_cap; i++) cdf += pmf[i];
    if (pmf.length === 1 && pmf[0] >= 1.0 - 1e-9) return 1.0;
    if (cdf >= 1.0 - 1e-9 && idx_cap >= pmf.length - 1) return 0.999;
    return Math.round(Math.max(0.0, Math.min(0.999, cdf)) * 10000) / 10000;
  }

  /** Build binned histogram, quantiles, and luck-zone breakdown from a PMF distribution. */
  function summarize_pmf_distribution(pmf, shift, expected_modules, num_bins, inventory_modules) {
    if (shift === undefined) shift = 0;
    if (expected_modules === undefined) expected_modules = 0.0;
    if (num_bins === undefined) num_bins = 32;
    if (inventory_modules === undefined) inventory_modules = null;

    var base_pmf = (pmf && pmf.length > 0) ? pmf : [1.0];
    var base_shift = parseInt(shift || 0, 10) || 0;
    var expVal = Number(expected_modules || 0.0);
    var pmf_len = base_pmf.length;

    // Single O(len) prefix pass that mirrors cumulative addition in pmf_quantile / pmf_cdf_at
    var prefix = new Float64Array(pmf_len + 1);
    var q_targets = [0.25, 0.50, 0.75, 0.90, 0.95];
    var q_vals = [-1, -1, -1, -1, -1];
    var qi = 0;
    var acc = 0.0;
    for (var idx = 0; idx < pmf_len; idx++) {
      acc += base_pmf[idx];
      prefix[idx + 1] = acc;
      while (qi < 5 && acc >= q_targets[qi] - 1e-12) {
        q_vals[qi] = base_shift + idx;
        qi++;
      }
    }

    var _q_val = function (i) {
      return q_vals[i] >= 0 ? q_vals[i] : pmf_quantile(base_pmf, q_targets[i], base_shift);
    };

    var _cdf_at = function (budget) {
      var b = Number(budget);
      if (b < base_shift) return 0.0;
      var idx_cap = Math.min(pmf_len - 1, Math.floor(b - base_shift));
      var cdf = prefix[idx_cap + 1];
      if (pmf_len === 1 && base_pmf[0] >= 1.0 - 1e-9) return 1.0;
      if (cdf >= 1.0 - 1e-9 && idx_cap >= pmf_len - 1) return 0.999;
      return Math.round(Math.max(0.0, Math.min(0.999, cdf)) * 10000) / 10000;
    };

    var p25 = _q_val(0);
    var p50 = Math.max(p25, _q_val(1));
    var p75 = Math.max(p50, _q_val(2));
    var p90 = Math.max(p75, _q_val(3));
    var p95 = Math.max(p90, _q_val(4));

    var x_min = 0;
    var max_support = Math.max(4, base_shift + pmf_len - 1, p95);
    var pad = Math.max(2, Math.floor((p95 - p50) * 0.25 + 0.5));
    var raw_hi = Math.max(p95 + pad, Math.ceil(expVal * 1.25));
    var x_max = Math.max(4, Math.min(max_support, raw_hi));
    if (p95 === base_shift && p95 <= 3) {
      x_max = Math.max(4, p95 + 2);
    }

    var span = Math.max(1, x_max - x_min + 1);
    var n_bins = Math.min(Math.max(1, parseInt(num_bins || 32, 10) || 32), span);

    var bins = [];
    var max_density = 0.0;
    for (var b = 0; b < n_bins; b++) {
      var lo = x_min + Math.floor((b * span) / n_bins);
      var hi = x_min + Math.floor(((b + 1) * span) / n_bins) - 1;
      if (hi < lo) hi = lo;
      var width = hi - lo + 1;
      var rel_lo = Math.max(0, lo - base_shift);
      var rel_hi = Math.min(pmf_len, hi - base_shift + 1);
      var prob = rel_hi > rel_lo ? Math.max(0.0, prefix[rel_hi] - prefix[rel_lo]) : 0.0;
      var density = prob / width;
      if (density > max_density) max_density = density;
      bins.push({
        x0: lo,
        x1: hi,
        mid: Math.round(((lo + hi) / 2.0) * 10) / 10,
        prob: Math.round(prob * 100000) / 100000,
        density: Math.round(density * 1000000) / 1000000,
        cdf: _cdf_at(hi)
      });
    }

    var c50 = _cdf_at(p50);
    var c90 = Math.max(c50, _cdf_at(p90));
    var c95 = Math.max(c90, _cdf_at(p95));

    var zones = [
      { id: 'lucky', label: '欧皇区 (前50%)', min: 0, max: p50, prob: Math.round(c50 * 10000) / 10000, cum: Math.round(c50 * 10000) / 10000 },
      { id: 'normal', label: '常规区 (50%~90%)', min: p50, max: p90, prob: Math.round(Math.max(0.0, c90 - c50) * 10000) / 10000, cum: Math.round(c90 * 10000) / 10000 },
      { id: 'unlucky', label: '偏非区 (90%~95%)', min: p90, max: p95, prob: Math.round(Math.max(0.0, c95 - c90) * 10000) / 10000, cum: Math.round(c95 * 10000) / 10000 },
      { id: 'tail', label: '极非长尾 (>95%)', min: p95, max: null, prob: Math.round(Math.max(0.0, 1.0 - c95) * 10000) / 10000, cum: 1.0 }
    ];

    var inv_cdf = (inventory_modules !== null && inventory_modules !== undefined)
      ? _cdf_at(inventory_modules)
      : null;

    return {
      x_min: x_min,
      x_max: x_max,
      max_density: Math.round(max_density * 1000000) / 1000000,
      expected_modules: Math.round(expVal * 10) / 10,
      p25: p25,
      p50: p50,
      p75: p75,
      p90: p90,
      p95: p95,
      inventory_cdf: inv_cdf,
      bins: bins,
      zones: zones
    };
  }

  /** Convolve independent shifted PMFs over sparse nonzero support up to max_cap. */
  /** Precompute roots of unity for iterative radix-2 FFT. */
  function fft_make_twiddle(n) {
    var wr = new Float64Array(n), wi = new Float64Array(n);
    for (var k = 0; k < n; k++) { var ang = -2 * Math.PI * k / n; wr[k] = Math.cos(ang); wi[k] = Math.sin(ang); }
    return { wr: wr, wi: wi };
  }

  /** In-place iterative radix-2 Cooley-Tukey FFT on real/imag Float64Arrays (length power of two). */
  function fft_transform(re, im, inv, tw) {
    var n = re.length;
    for (var i = 1, j = 0; i < n; i++) {
      var bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { var tr = re[i]; re[i] = re[j]; re[j] = tr; var ti = im[i]; im[i] = im[j]; im[j] = ti; }
    }
    for (var len = 2; len <= n; len <<= 1) {
      var half = len >> 1, step = n / len;
      for (var i2 = 0; i2 < n; i2 += len) {
        for (var j2 = 0, k2 = 0; j2 < half; j2++, k2 += step) {
          var wr = tw.wr[k2], wim = inv ? -tw.wi[k2] : tw.wi[k2];
          var oe = re[i2 + j2 + half], oi = im[i2 + j2 + half];
          var tre = oe * wr - oi * wim, tim = oe * wim + oi * wr;
          re[i2 + j2 + half] = re[i2 + j2] - tre; im[i2 + j2 + half] = im[i2 + j2] - tim;
          re[i2 + j2] += tre; im[i2 + j2] += tim;
        }
      }
    }
    if (inv) { for (var i3 = 0; i3 < n; i3++) { re[i3] /= n; im[i3] /= n; } }
  }

  /** Convolve two dense Float64Arrays via FFT, returning first `out_len` samples. */
  function fft_convolve(a, b, out_len) {
    var n = a.length + b.length - 1;
    var sz = 1; while (sz < n) sz <<= 1;
    var tw = fft_make_twiddle(sz);
    var ar = new Float64Array(sz), ai = new Float64Array(sz), br = new Float64Array(sz), bi = new Float64Array(sz);
    ar.set(a); br.set(b);
    fft_transform(ar, ai, false, tw);
    fft_transform(br, bi, false, tw);
    for (var i = 0; i < sz; i++) { var tr = ar[i] * br[i] - ai[i] * bi[i]; ai[i] = ar[i] * bi[i] + ai[i] * br[i]; ar[i] = tr; }
    fft_transform(ar, ai, true, tw);
    var out = new Float64Array(Math.min(out_len, sz));
    out.set(ar.subarray(0, out.length));
    return out;
  }

  /** Convolve independent shifted PMFs over sparse nonzero support up to max_cap.
   *  Wide supports (>=128) use O(n log n) FFT (exact to ~1e-14, identical quantiles); narrow keep scalar sparse. */
  function convolve_sparse_pmfs(pairs, max_cap) {
    if (!pairs || pairs.length === 0) return { pmf: [1.0], shift: 0 };
    var cap = Math.max(0, (max_cap === undefined || max_cap === null) ? 4000 : (max_cap | 0));
    var total_shift = 0;
    var cur = null;
    var cur_hi = 0;

    for (var pi = 0; pi < pairs.length; pi++) {
      var pair = pairs[pi];
      var pmf = pair.pmf || pair[0];
      var shift = parseInt(pair.shift !== undefined ? pair.shift : (pair[1] || 0), 10) || 0;
      total_shift += shift;
      if (!pmf || pmf.length === 0) continue;

      var limit = Math.min(cap, pmf.length - 1);
      var last_nz = -1;
      for (var j = limit; j >= 0; j--) { if (pmf[j] > 1e-12) { last_nz = j; break; } }
      if (last_nz < 0) continue;
      var hi_b = last_nz;
      var b = new Float64Array(hi_b + 1);
      for (var j2 = 0; j2 <= limit; j2++) { var v = pmf[j2]; if (v > 1e-12) b[j2] = v; }

      if (cur === null) { cur = b; cur_hi = hi_b; continue; }

      var next_hi = Math.min(cap, cur_hi + hi_b);
      if (cur.length + b.length - 1 >= 128) {
        cur = fft_convolve(cur, b, next_hi + 1);
      } else {
        var nxt = new Float64Array(next_hi + 1);
        for (var i = 0; i <= Math.min(cur_hi, cap); i++) {
          var va = cur[i];
          if (va <= 1e-12) continue;
          var rem = cap - i;
          for (var jb = 0; jb <= hi_b; jb++) {
            if (jb > rem) break;
            var vb = b[jb];
            if (vb <= 1e-12) continue;
            nxt[i + jb] += va * vb;
          }
        }
        cur = nxt;
      }
      cur_hi = next_hi;
    }

    if (cur === null) return { pmf: [1.0], shift: total_shift };
    return { pmf: cur, shift: total_shift };
  }

  var pmfMath = {
    min_tier_for_value: min_tier_for_value,
    get_potential_grade: get_potential_grade,
    compute_slot_potential_score: compute_slot_potential_score,
    compute_effective_exchange_rate: compute_effective_exchange_rate,
    compute_erlang_cdf: compute_erlang_cdf,
    geometric_quantile_rolls: geometric_quantile_rolls,
    pmf_quantile: pmf_quantile,
    pmf_cdf_at: pmf_cdf_at,
    summarize_pmf_distribution: summarize_pmf_distribution,
    convolve_sparse_pmfs: convolve_sparse_pmfs
  };

  ns.pmf_math = pmfMath;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = pmfMath;
  }
})(typeof window !== 'undefined' ? window : globalThis);
