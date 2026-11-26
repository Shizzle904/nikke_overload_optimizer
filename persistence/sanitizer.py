"""
Character and account schema sanitization and normalization utilities.
"""

import time
from typing import Any, Dict, List, Optional, Tuple


DEFAULT_TARGET_COUNTS: Dict[str, int] = {
    "elemental_damage": 4,
    "atk": 4,
    "max_ammo": 2,
}

DEFAULT_MIN_TIERS: Dict[str, int] = {
    "elemental_damage": 11,
    "atk": 11,
    "max_ammo": 11,
}


def sanitize_account_id(account_id: Any) -> str:
    """Restrict account ID to filesystem-safe alphanumeric, hyphen, and underscore characters."""
    if not account_id:
        return ""
    return "".join(c for c in str(account_id) if c.isalnum() or c in ("-", "_"))


def get_clean_starter_gear() -> Dict[str, Any]:
    """Generate an empty generic 4-piece Overload starter gear set."""
    pieces = ("head", "torso", "arms", "legs")
    return {
        p: {
            "lines": [
                {"attribute": None, "tier": 11, "lock_type": "none"},
                {"attribute": None, "tier": 11, "lock_type": "none"},
                {"attribute": None, "tier": 11, "lock_type": "none"},
            ]
        }
        for p in pieces
    }


def sanitize_line(raw_line: Any) -> Dict[str, Any]:
    """Normalize a single Overload gear line dictionary."""
    if not isinstance(raw_line, dict):
        return {"attribute": None, "tier": 11, "lock_type": "none"}
    attr = raw_line.get("attribute") or None
    try:
        tier = max(1, min(15, int(raw_line.get("tier", 11) or 11)))
    except (TypeError, ValueError):
        tier = 11
    lock_type = raw_line.get("lock_type", "none")
    if lock_type not in ("none", "key", "module"):
        lock_type = "key" if raw_line.get("is_locked") else "none"
    sanitized = {"attribute": attr, "tier": tier, "lock_type": lock_type}
    if "value" in raw_line:
        sanitized["value"] = raw_line["value"]
    if "is_locked" in raw_line or lock_type != "none":
        sanitized["is_locked"] = lock_type in ("key", "module")
    return sanitized


def sanitize_gear_set(raw_gear: Any) -> Dict[str, Any]:
    """Normalize a 4-piece gear_set dictionary, padding missing pieces or lines."""
    base = get_clean_starter_gear()
    if not isinstance(raw_gear, dict):
        return base
    for piece in ("head", "torso", "arms", "legs"):
        piece_data = raw_gear.get(piece)
        if not isinstance(piece_data, dict):
            continue
        raw_lines = piece_data.get("lines")
        if not isinstance(raw_lines, list):
            continue
        lines: List[Dict[str, Any]] = [sanitize_line(l) for l in raw_lines[:3]]
        while len(lines) < 3:
            lines.append({"attribute": None, "tier": 11, "lock_type": "none"})
        base[piece] = {"lines": lines}
    return base


def normalize_character_record(char_id: str, raw_char: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize a legacy or modern character configuration record."""
    return {
        "id": raw_char.get("id", char_id),
        "name": raw_char.get("name", char_id),
        "share_url": raw_char.get("share_url", ""),
        "template_id": raw_char.get("template_id", raw_char.get("templateId", "standard_dps")),
        "target_counts": dict(raw_char.get("target_counts", raw_char.get("targetCounts", DEFAULT_TARGET_COUNTS))),
        "min_tiers": dict(raw_char.get("min_tiers", raw_char.get("minTiers", DEFAULT_MIN_TIERS))),
        "gear_set": raw_char.get("gear_set", raw_char.get("gearSet", raw_char)),
        "updated_at": raw_char.get("updated_at", time.strftime("%Y-%m-%d %H:%M:%S")),
    }


def normalize_imported_account_payload(
    data: Any, default_account_factory
) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    """
    Validate and normalize an imported JSON payload into an account dictionary.
    Supports both modern account schemas (`characters` key) and legacy profile maps.
    Returns (normalized_account_dict, error_message).
    """
    if not isinstance(data, dict):
        return None, "未能识别出有效的账号或角色配置数据"

    if "characters" in data:
        acc_data = data
    elif any(
        isinstance(v, dict) and ("gearSet" in v or "head" in v)
        for v in data.values()
    ):
        acc_data = default_account_factory()
        acc_data["characters"] = {}
        for k, v in data.items():
            if isinstance(v, dict) and ("gearSet" in v or "head" in v):
                acc_data["characters"][k] = normalize_character_record(k, v)
    else:
        return None, "未能识别出有效的账号或角色配置数据"

    raw_id = acc_data.get("account_id") or acc_data.get("uid") or "imported_account"
    safe_id = sanitize_account_id(raw_id) or "imported_account"
    acc_data["account_id"] = safe_id
    return acc_data, None
