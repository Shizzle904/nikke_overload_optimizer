"""
Probability, Potential Scoring, and Discrete PMF Math Helpers for NIKKE Overload Gear.
"""

import math
from typing import Any, Dict, List, Optional, Tuple

from .config_loader import load_game_rules

try:
    import numpy as _np
except ImportError:  # pragma: no cover - numpy is optional; pure-Python sparse fallback used
    _np = None

_RULES = load_game_rules()
_V3 = _RULES["v3_strategy"]

ATTRIBUTE_WEIGHTS: Dict[str, int] = dict(_RULES["attribute_weights"])
ATTRIBUTE_PRIORITIES: Dict[str, int] = dict(_RULES["attribute_priorities"])
TIER_VALUES: Dict[str, List[float]] = {k: list(v) for k, v in _RULES["tier_values"].items()}

SLOT_POTENTIAL_WEIGHTS: List[float] = list(_V3["slot_potential_weights"])
BASE_PRIMARY_POTENTIAL: float = float(_V3["base_primary_potential"])
SECONDARY_POOL_POTENTIAL: float = float(_V3["secondary_pool_potential"])
DEFAULT_KEY_PER_MODULE_RATE: float = float(_V3["default_key_per_module_rate"])
SCARCITY_RATE_BOUNDS: Tuple[float, float] = (
    float(_V3["scarcity_rate_bounds"][0]),
    float(_V3["scarcity_rate_bounds"][1]),
)
SCARCITY_THRESHOLDS: Dict[str, int] = dict(_V3["scarcity_thresholds"])
POTENTIAL_GRADES: List[Tuple[float, str, str]] = [
    (float(row[0]), str(row[1]), str(row[2])) for row in _V3["potential_grades"]
]
TIER_MULTIPLIERS: Dict[str, float] = dict(_V3["tier_multipliers"])
PMF_BINS: int = int(_V3["pmf_bins"])
PMF_CAP: Dict[str, float] = dict(_V3["pmf_cap"])


def min_tier_for_value(attr_key: str, min_value: float) -> int:
    """Return the minimum Tier (1-15) whose value >= min_value."""
    if min_value <= 0:
        return 1
    if attr_key not in TIER_VALUES:
        return 11
    tiers = TIER_VALUES[attr_key]
    for idx, t_val in enumerate(tiers, start=1):
        if t_val >= min_value - 1e-6:
            return idx
    return 15


def get_potential_grade(score: float) -> Tuple[str, str]:
    """Map piece potential score to (grade_label, grade_tier_class)."""
    for threshold, label, tier_cls in POTENTIAL_GRADES:
        if score >= threshold:
            return (label, tier_cls)
    return ("C", "c")


def compute_slot_potential_score(
    slot_idx: int,
    attr_key: Optional[str],
    tier: int,
    primary_targets: Optional[List[str]] = None,
    secondary_pool: Optional[List[str]] = None,
    min_tier: int = 11,
    urgency: float = 1.0,
) -> Dict[str, Any]:
    """
    Compute target-aware potential score for a single gear slot.
    S_slot(i, a, t) = W_slot(i) * P_attr(a) * U(a) * M_tier(i, t, t_min)
    """
    if not attr_key or attr_key not in ATTRIBUTE_WEIGHTS:
        return {
            "score": 0.0,
            "is_primary": False,
            "is_secondary": False,
            "inversion_penalty": False,
            "tier_mult": 0.0,
        }

    primary_set = set(primary_targets or [])
    secondary_set = set(secondary_pool or [])
    is_primary = attr_key in primary_set
    is_secondary = (not is_primary) and (attr_key in secondary_set)

    if not is_primary and not is_secondary:
        return {
            "score": 0.0,
            "is_primary": False,
            "is_secondary": False,
            "inversion_penalty": False,
            "tier_mult": 0.0,
        }

    w_slot = SLOT_POTENTIAL_WEIGHTS[slot_idx] if 0 <= slot_idx < len(SLOT_POTENTIAL_WEIGHTS) else 1.0

    if is_primary:
        base_prio = float(ATTRIBUTE_PRIORITIES.get(attr_key, 10))
        p_attr = max(base_prio, BASE_PRIMARY_POTENTIAL)
        if ATTRIBUTE_WEIGHTS.get(attr_key, 12) == 10:
            p_attr *= 1.08
    else:
        p_attr = SECONDARY_POOL_POTENTIAL

    t = max(1, min(15, int(tier or 1)))
    t_min = max(1, min(15, int(min_tier or 11)))
    inversion_penalty = False

    if t >= 15:
        m_tier = float(TIER_MULTIPLIERS.get("t15", 1.65))
    elif t == 14:
        m_tier = float(TIER_MULTIPLIERS.get("t14", 1.45))
    elif t == 13:
        m_tier = float(TIER_MULTIPLIERS.get("t13", 1.32))
    elif t == 12:
        m_tier = float(TIER_MULTIPLIERS.get("t12", 1.20))
    elif t >= t_min:
        m_tier = 1.00 + 0.02 * (t - t_min)
    else:
        m_tier = 0.78 + 0.02 * t
        if slot_idx == 0:
            # Slot 1 white (< min_tier and < 12) inversion penalty: 100% base appearance makes locking bad
            m_tier *= float(TIER_MULTIPLIERS.get("slot1_inversion_penalty", 0.35))
            inversion_penalty = True

    score = w_slot * p_attr * max(0.5, float(urgency)) * m_tier
    return {
        "score": round(score, 2),
        "is_primary": is_primary,
        "is_secondary": is_secondary,
        "inversion_penalty": inversion_penalty,
        "tier_mult": round(m_tier, 3),
    }


def compute_effective_exchange_rate(
    inventory_modules: Optional[int] = None,
    inventory_keys: Optional[int] = None,
    expected_rolls: float = 0.0,
) -> float:
    """
    Dynamically adjust effective Keys-per-Module rate around benchmark 30.0 ([18.0, 48.0])
    based on current user inventory scarcity.
    """
    rate = DEFAULT_KEY_PER_MODULE_RATE
    if inventory_modules is None or inventory_keys is None:
        return rate
    inv_m = max(0, int(inventory_modules))
    inv_k = max(0, int(inventory_keys))
    if inv_m == 0 and inv_k == 0:
        return rate

    min_rate, max_rate = SCARCITY_RATE_BOUNDS
    min_keys_warn = int(SCARCITY_THRESHOLDS.get("min_keys_warn", 60))
    min_modules_warn = int(SCARCITY_THRESHOLDS.get("min_modules_warn", 15))
    rich_keys_thresh = int(SCARCITY_THRESHOLDS.get("rich_keys_threshold", 200))
    min_modules_rich = int(SCARCITY_THRESHOLDS.get("min_modules_rich", 5))

    half_expected_keys = max(float(min_keys_warn), expected_rolls * 15.0)
    if inv_k < min_keys_warn or (
        expected_rolls > 0 and inv_k < half_expected_keys and inv_m >= min_modules_rich
    ):
        scarcity = 1.0 - min(1.0, inv_k / half_expected_keys)
        rate = max(min_rate, DEFAULT_KEY_PER_MODULE_RATE - (DEFAULT_KEY_PER_MODULE_RATE - min_rate) * scarcity)
    elif inv_m < min_modules_warn and inv_k >= rich_keys_thresh:
        mod_scarcity = 1.0 - min(1.0, inv_m / float(min_modules_warn))
        rate = min(max_rate, DEFAULT_KEY_PER_MODULE_RATE + (max_rate - DEFAULT_KEY_PER_MODULE_RATE) * mod_scarcity)
    return round(rate, 2)


def compute_erlang_cdf(available: float, expected_mean: float, steps_shape: float = 2.0) -> float:
    """
    Compute Erlang-k cumulative probability P(Cost <= available) for mean expected cost `expected_mean`.
    Approximates sum of `k` geometric/exponential roll milestones cleanly without external dependencies.
    """
    if expected_mean <= 0:
        return 1.0
    if available <= 0:
        return 0.0
    k = max(1, min(12, int(round(steps_shape))))
    x = (k * float(available)) / float(expected_mean)
    if x >= 500.0:
        return 0.999
    term = 1.0
    tail_sum = 1.0
    for j in range(1, k):
        term *= x / j
        tail_sum += term
    cdf = 1.0 - math.exp(-x) * tail_sum
    return round(max(0.01, min(0.999, cdf)), 4)


def geometric_quantile_rolls(p_init: float, p_retry: Optional[float] = None, q: float = 0.90) -> int:
    """
    Exact quantile (number of rolls) for a 1st-step-heterogeneous geometric distribution:
    P(N = 1) = p_init, P(N = k) = (1 - p_init) * (1 - p_retry)^(k-2) * p_retry for k >= 2.
    """
    p0 = max(1e-6, min(1.0, float(p_init)))
    pr = p0 if p_retry is None else max(1e-6, min(1.0, float(p_retry)))
    target_q = max(0.0, min(0.999999, float(q)))
    if target_q <= 0.0:
        return 1
    if p0 >= target_q - 1e-12:
        return 1
    if pr >= 1.0 - 1e-12:
        return 2
    rem_ratio = (1.0 - target_q) / max(1e-12, 1.0 - p0)
    extra_rolls = math.ceil(math.log(rem_ratio) / math.log(1.0 - pr))
    return 1 + max(1, int(extra_rolls))


def pmf_quantile(
    pmf: List[float],
    q: float = 0.90,
    shift: int = 0,
    step_hint: int = 1,
) -> int:
    """
    Extract exact integer quantile from a discrete module-cost PMF array shifted by `shift`.
    Includes tail geometric extrapolation if `cdf` at the end of `pmf` is slightly below `q`.
    """
    if not pmf:
        return max(0, int(shift))
    target_q = max(0.0, min(0.999999, float(q)))
    cdf = 0.0
    for idx, p in enumerate(pmf):
        cdf += p
        if cdf >= target_q - 1e-12:
            return int(shift + idx)

    step = max(1, int(step_hint))
    tail_end = pmf[-1]
    tail_prev = pmf[-1 - step] if len(pmf) > step else 0.0
    if tail_prev > 1e-15 and tail_end > 1e-15 and tail_end < tail_prev:
        r = max(0.5, min(0.999, tail_end / tail_prev))
    else:
        r = 0.95
    rem_tail = max(1e-12, 1.0 - cdf)
    rem_target = max(1e-12, 1.0 - target_q)
    extra_steps = max(1, int(math.ceil(math.log(rem_target / rem_tail) / math.log(r))))
    return int(shift + (len(pmf) - 1) + extra_steps * step)


def pmf_cdf_at(pmf: Optional[List[float]], budget: float, shift: int = 0) -> float:
    """Compute exact cumulative probability P(Cost <= budget) from a discrete PMF shifted by `shift`."""
    if not pmf:
        return 1.0
    if budget < shift:
        return 0.0
    idx_cap = min(len(pmf) - 1, int(math.floor(float(budget) - int(shift))))
    cdf = sum(pmf[: idx_cap + 1])
    if len(pmf) == 1 and pmf[0] >= 1.0 - 1e-9:
        return 1.0
    if cdf >= 1.0 - 1e-9 and idx_cap >= len(pmf) - 1:
        return 0.999
    return round(max(0.0, min(0.999, cdf)), 4)


def summarize_pmf_distribution(
    pmf: Optional[List[float]],
    shift: int = 0,
    expected_modules: float = 0.0,
    num_bins: int = PMF_BINS,
    inventory_modules: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Build a compact binned PDF/CDF curve summary and 4-zone interval breakdown
    for visualization and exact quantile analysis (mirrors JS implementation).
    """
    base_pmf = list(pmf) if pmf else [1.0]
    base_shift = int(shift or 0)
    pmf_len = len(base_pmf)

    # Single O(len) prefix pass that mirrors cumulative addition in pmf_quantile / pmf_cdf_at
    prefix = [0.0] * (pmf_len + 1)
    q_targets = (0.25, 0.50, 0.75, 0.90, 0.95)
    q_vals: List[Optional[int]] = [None, None, None, None, None]
    qi = 0
    acc = 0.0
    for idx, p in enumerate(base_pmf):
        acc += p
        prefix[idx + 1] = acc
        while qi < 5 and acc >= q_targets[qi] - 1e-12:
            q_vals[qi] = base_shift + idx
            qi += 1

    def _q_val(i: int) -> int:
        v = q_vals[i]
        return v if v is not None else pmf_quantile(base_pmf, q_targets[i], shift=base_shift)

    def _cdf_at(budget: float) -> float:
        b = float(budget)
        if b < base_shift:
            return 0.0
        idx_cap = min(pmf_len - 1, int(math.floor(b - base_shift)))
        cdf = prefix[idx_cap + 1]
        if pmf_len == 1 and base_pmf[0] >= 1.0 - 1e-9:
            return 1.0
        if cdf >= 1.0 - 1e-9 and idx_cap >= pmf_len - 1:
            return 0.999
        return round(max(0.0, min(0.999, cdf)), 4)

    p25 = _q_val(0)
    p50 = max(p25, _q_val(1))
    p75 = max(p50, _q_val(2))
    p90 = max(p75, _q_val(3))
    p95 = max(p90, _q_val(4))

    x_min = 0
    max_support = max(4, base_shift + pmf_len - 1, p95)
    pad = max(2, int(math.floor((p95 - p50) * 0.25 + 0.5)))
    raw_hi = max(p95 + pad, int(math.ceil(float(expected_modules or 0.0) * 1.25)))
    x_max = max(4, min(max_support, raw_hi))
    if p95 == base_shift and p95 <= 3:
        x_max = max(4, p95 + 2)

    span = max(1, x_max - x_min + 1)
    n_bins = min(max(1, int(num_bins)), span)

    bins: List[Dict[str, Any]] = []
    max_density = 0.0
    for b in range(n_bins):
        lo = x_min + (b * span) // n_bins
        hi = max(lo, x_min + ((b + 1) * span) // n_bins - 1)
        width = hi - lo + 1
        rel_lo = max(0, lo - base_shift)
        rel_hi = min(pmf_len, hi - base_shift + 1)
        prob = max(0.0, prefix[rel_hi] - prefix[rel_lo]) if rel_hi > rel_lo else 0.0
        density = prob / width
        max_density = max(max_density, density)
        bins.append({
            "x0": lo, "x1": hi, "mid": round((lo + hi) / 2.0, 1),
            "prob": round(prob, 5), "density": round(density, 6),
            "cdf": _cdf_at(hi),
        })

    c50 = _cdf_at(p50)
    c90 = max(c50, _cdf_at(p90))
    c95 = max(c90, _cdf_at(p95))

    zones = [
        {"id": "lucky", "label": "欧皇区 (前50%)", "min": 0, "max": p50, "prob": round(c50, 4), "cum": round(c50, 4)},
        {"id": "normal", "label": "常规区 (50%~90%)", "min": p50, "max": p90, "prob": round(max(0.0, c90 - c50), 4), "cum": round(c90, 4)},
        {"id": "unlucky", "label": "偏非区 (90%~95%)", "min": p90, "max": p95, "prob": round(max(0.0, c95 - c90), 4), "cum": round(c95, 4)},
        {"id": "tail", "label": "极非长尾 (>95%)", "min": p95, "max": None, "prob": round(max(0.0, 1.0 - c95), 4), "cum": 1.0},
    ]

    inv_cdf = _cdf_at(inventory_modules) if inventory_modules is not None else None
    return {
        "x_min": x_min,
        "x_max": x_max,
        "max_density": round(max_density, 6),
        "expected_modules": round(float(expected_modules or 0.0), 1),
        "p25": p25,
        "p50": p50,
        "p75": p75,
        "p90": p90,
        "p95": p95,
        "inventory_cdf": inv_cdf,
        "bins": bins,
        "zones": zones,
    }


def convolve_sparse_pmfs(
    pairs: List[Tuple[List[float], int]],
    max_cap: int = 4000,
) -> Tuple[List[float], int]:
    """
    Convolve independent shifted discrete PMF distributions over nonzero sparse support,
    truncating total variable cost at `max_cap` (preserving truncated tail mass < 1).
    """
    if not pairs:
        return [1.0], 0
    cap = max(0, int(max_cap))
    total_shift = 0
    cur_pmf: Optional[List[float]] = None
    cur_lo = 0
    cur_hi = 0

    for pmf, shift in pairs:
        total_shift += int(shift or 0)
        if not pmf:
            continue
        limit = min(cap, len(pmf) - 1)
        nz: List[Tuple[int, float]] = []
        for j in range(limit + 1):
            v = pmf[j]
            if v > 1e-12:
                nz.append((j, v))
        if not nz:
            continue

        if cur_pmf is None:
            hi0 = nz[-1][0]
            cur_pmf = [0.0] * (hi0 + 1)
            for j, v in nz:
                cur_pmf[j] = v
            cur_lo = nz[0][0]
            cur_hi = hi0
            continue

        hi_b = nz[-1][0]
        next_hi = min(cap, cur_hi + hi_b)
        if _np is not None:
            # Dense numpy convolution: identical index arithmetic to the sparse loop below,
            # O(cap^2) in C instead of Python. Truncation at next_hi preserves tail semantics.
            b = [0.0] * (hi_b + 1)
            for j, v in nz:
                b[j] = v
            conv = _np.convolve(_np.asarray(cur_pmf, dtype=_np.float64), _np.asarray(b, dtype=_np.float64))
            cur_pmf = conv[: next_hi + 1].tolist()
            cur_hi = next_hi
            cur_lo = min(cap, cur_lo + nz[0][0])
        else:
            nxt = [0.0] * (next_hi + 1)
            for i in range(cur_lo, min(cur_hi, cap) + 1):
                va = cur_pmf[i]
                if va <= 1e-12:
                    continue
                rem = cap - i
                for j, vb in nz:
                    if j > rem:
                        break
                    nxt[i + j] += va * vb
            cur_pmf = nxt
            cur_lo = min(cap, cur_lo + nz[0][0])
            cur_hi = next_hi

    if cur_pmf is None:
        return [1.0], total_shift
    return cur_pmf, total_shift
