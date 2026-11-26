"""
Cookie normalization and authentication field extraction helpers for Blablalink API adapters.
"""

import json
from typing import Any, Dict, Optional, Tuple


def build_cookie_header(cookie_dict: Dict[str, str]) -> str:
    """Serialize a clean cookie dictionary into an HTTP Cookie header string."""
    return "; ".join(f"{k}={v}" for k, v in cookie_dict.items() if k and v is not None)


def normalize_cookies(raw: Any) -> Tuple[str, Dict[str, str]]:
    """
    Normalizes cookies from multiple user input formats:
    1. JSON array exported by extensions (e.g. Cookie-Editor):
       [{"name": "game_token", "value": "..."}, ...]
    2. JSON dict:
       {"game_token": "...", "game_openid": "..."}
    3. Standard HTTP Cookie header string:
       "game_token=...; game_openid=..."
    4. String containing "Cookie:" or "document.cookie ="

    Returns: (standard_cookie_header_string, cookie_dictionary)
    """
    if not raw:
        return "", {}

    if isinstance(raw, dict):
        cookie_dict = {
            str(k).strip(): str(v).strip()
            for k, v in raw.items()
            if k and v
        }
        return build_cookie_header(cookie_dict), cookie_dict

    if isinstance(raw, list):
        cookie_dict: Dict[str, str] = {}
        for item in raw:
            if isinstance(item, dict) and "name" in item and "value" in item:
                cookie_dict[str(item["name"]).strip()] = str(item["value"]).strip()
        return build_cookie_header(cookie_dict), cookie_dict

    s = str(raw).strip()
    if (s.startswith("[") and s.endswith("]")) or (s.startswith("{") and s.endswith("}")):
        try:
            parsed = json.loads(s)
            return normalize_cookies(parsed)
        except Exception:
            pass

    if s.lower().startswith("cookie:"):
        s = s[7:].strip()
    if s.startswith("document.cookie"):
        eq_idx = s.find("=")
        if eq_idx != -1:
            s = s[eq_idx + 1:].strip()
    s = s.strip("'\"")

    cookie_dict = {}
    for part in s.split(";"):
        part = part.strip()
        if "=" in part:
            k, v = part.split("=", 1)
            cookie_dict[k.strip()] = v.strip()

    return build_cookie_header(cookie_dict), cookie_dict


def extract_cookie_value(raw: Any, key: str, default: str = "") -> str:
    """Extract a specific cookie field from any supported cookie input format."""
    _, cookie_dict = normalize_cookies(raw)
    return cookie_dict.get(key, default)


def extract_game_openid(
    cookie_dict: Dict[str, str], decoded_uid: Optional[str] = None
) -> str:
    """Resolve `intl_open_id` from normalized cookies or decoded ShiftyPad UID."""
    if "game_openid" in cookie_dict and cookie_dict["game_openid"]:
        return cookie_dict["game_openid"]
    if decoded_uid and "-" in decoded_uid:
        return decoded_uid.split("-", 1)[1]
    if decoded_uid:
        return decoded_uid
    return ""


def has_required_auth_cookies(raw: Any) -> bool:
    """Return True if the cookie input contains usable session credentials."""
    cookie_str, cookie_dict = normalize_cookies(raw)
    if not cookie_str:
        return False
    return bool(cookie_dict.get("game_token") or cookie_dict.get("game_openid") or cookie_dict)
