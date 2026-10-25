"""
Blablalink (Shifty's Pad) Crawler & Character Equipment Importer.
Parses ShiftyPad URLs, decodes UIDs, normalizes cookies (JSON/Header),
and fetches/maps 4-piece Overload gear lines directly from live game API or CDN.
"""

import base64
import hashlib
import json
import os
import sys
import urllib.parse
import urllib.request
from typing import Dict, Any, Optional, Tuple, List, Union

from core.constants import (
    PIECES,
    ATTRIBUTE_NAMES_CN,
    TIER_VALUES,
    value_to_closest_tier
)

LARGE_PRIMES = [224737, 1000639, 2654435761, 2654435769, 1000621, 4294967291]


def _str2md5(s: str) -> str:
    return hashlib.md5(s.encode('utf-8')).hexdigest()


def _get_djb2_mod(s: str, mod: int) -> int:
    """
    Simulates JavaScript's bitwise djb2 hash:
    ie = (ie * 33 + ord(ch)) & 4294967295
    In JS, bitwise AND produces a signed 32-bit integer.
    """
    h = mod
    for ch in s:
        h = (h * 33 + ord(ch)) & 0xFFFFFFFF
        if h >= 0x80000000:
            h -= 0x100000000
    return h


def _generate_two_letter_hash(s: str, prime: int) -> str:
    re = (_get_djb2_mod(s, prime) % prime + prime) % prime
    ie = (re // 26) % 26
    ae = re % 26
    return chr(97 + ie) + chr(97 + ae)


def _generate_two_number_hash(s: str, prime: int) -> str:
    re = (_get_djb2_mod(s, prime) % prime + prime) % prime
    ie = re % 99
    return f"{ie:02d}"


def create_normal_obfuscated_path(path: str) -> str:
    """Creates the exact CDN obfuscated path used by Blablalink's web client."""
    clean_path = path.lstrip('/')
    parts = [p for p in clean_path.split('/') if p]
    res_parts = []
    for i in range(len(parts)):
        if i == len(parts) - 1:
            ext = parts[i].split('.')[-1]
            res_parts.append(f"{_str2md5(clean_path)}.{ext}")
        else:
            prime = LARGE_PRIMES[i]
            prefix = f"{_generate_two_letter_hash(clean_path, prime)}-{_generate_two_number_hash(clean_path, prime)}"
            res_parts.append(prefix)
    return "/".join(res_parts)


def get_blabla_cdn_url(path: str) -> str:
    """Returns the direct CDN URL on sg-tools-cdn.blablalink.com for a given game asset path."""
    obf = create_normal_obfuscated_path(path)
    return f"https://sg-tools-cdn.blablalink.com/{obf}"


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
        cookie_dict = {str(k).strip(): str(v).strip() for k, v in raw.items() if k and v}
        cookie_str = "; ".join(f"{k}={v}" for k, v in cookie_dict.items())
        return cookie_str, cookie_dict

    if isinstance(raw, list):
        cookie_dict = {}
        for item in raw:
            if isinstance(item, dict) and "name" in item and "value" in item:
                cookie_dict[str(item["name"]).strip()] = str(item["value"]).strip()
        cookie_str = "; ".join(f"{k}={v}" for k, v in cookie_dict.items())
        return cookie_str, cookie_dict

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
    for p in s.split(";"):
        p = p.strip()
        if "=" in p:
            k, v = p.split("=", 1)
            cookie_dict[k.strip()] = v.strip()

    cookie_str = "; ".join(f"{k}={v}" for k, v in cookie_dict.items())
    return cookie_str, cookie_dict


# Load known characters database (177+ playable characters)
if getattr(sys, 'frozen', False) and hasattr(sys, '_MEIPASS'):
    _CUR_DIR = os.path.join(sys._MEIPASS, "server")
else:
    _CUR_DIR = os.path.dirname(os.path.abspath(__file__))
_CHARS_JSON = os.path.join(_CUR_DIR, "nikke_characters.json")
NIKKE_CHARACTERS_DATA: Dict[int, Dict[str, Any]] = {}

if os.path.isfile(_CHARS_JSON):
    try:
        with open(_CHARS_JSON, "r", encoding="utf-8") as f:
            raw_map = json.load(f)
            NIKKE_CHARACTERS_DATA = {int(k): v for k, v in raw_map.items()}
    except Exception:
        pass

# Fallback known characters if json file is missing
if not NIKKE_CHARACTERS_DATA:
    NIKKE_CHARACTERS_DATA = {
        100: {"name": "拉普拉斯 (Laplace)", "name_code": 1010, "type": "rl"},
        140: {"name": "舒格 (Sugar)", "name_code": 5002, "type": "shotgun"},
        580: {"name": "幻影 (Phantom)", "name_code": 5800, "type": "rifle"},
        520: {"name": "布蕾迪 (Bready)", "name_code": 5200, "type": "smg"},
        80: {"name": "桑迪 (Centi)", "name_code": 800, "type": "rl"},
        191: {"name": "爱丽丝 (Alice)", "name_code": 5004, "type": "sniper"},
        110: {"name": "莫德妮亚 (Modernia)", "name_code": 1100, "type": "mg"},
        44: {"name": "红莲:暗影 (Scarlet: Black Shadow)", "name_code": 440, "type": "rl"},
        40: {"name": "红莲 (Scarlet)", "name_code": 400, "type": "rifle"},
        190: {"name": "丽塔 (Liter)", "name_code": 1900, "type": "smg"},
        194: {"name": "蒂亚 (Tia)", "name_code": 1940, "type": "rl"},
        195: {"name": "娜嘉 (Naga)", "name_code": 1950, "type": "shotgun"},
        530: {"name": "皇冠 (Crown)", "name_code": 5300, "type": "mg"},
        540: {"name": "灰姑娘 (Cinderella)", "name_code": 5400, "type": "rl"},
        550: {"name": "小红帽 (Red Hood)", "name_code": 5500, "type": "sniper"},
        220: {"name": "白雪公主 (Snow White)", "name_code": 2200, "type": "rifle"},
    }


def fetch_character_name_online(nikke_id: int) -> Optional[str]:
    """Fetches localized character name from Blablalink official CDN."""
    zh_url = get_blabla_cdn_url(f"/roledata/{nikke_id}-v2-zh-tw.json")
    en_url = get_blabla_cdn_url(f"/roledata/{nikke_id}-v2-en.json")
    zh_name = None
    en_name = None
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}

    try:
        req = urllib.request.Request(zh_url, headers=headers)
        with urllib.request.urlopen(req, timeout=3) as r:
            zh_name = json.loads(r.read().decode('utf-8')).get('name_localkey')
    except Exception:
        pass

    try:
        req = urllib.request.Request(en_url, headers=headers)
        with urllib.request.urlopen(req, timeout=3) as r:
            en_name = json.loads(r.read().decode('utf-8')).get('name_localkey')
    except Exception:
        pass

    if zh_name and en_name:
        return f"{zh_name} ({en_name})"
    elif zh_name:
        return zh_name
    elif en_name:
        return en_name
    return None


def get_nikke_name_code(nikke_id: int) -> Optional[int]:
    """Retrieves official name_code for API requests."""
    if nikke_id in NIKKE_CHARACTERS_DATA:
        code = NIKKE_CHARACTERS_DATA[nikke_id].get("name_code")
        if code:
            return int(code)

    # Dynamic fallback to character_id_map.json on CDN
    map_url = get_blabla_cdn_url("/character/character_id_map.json")
    try:
        headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
        req = urllib.request.Request(map_url, headers=headers)
        with urllib.request.urlopen(req, timeout=4) as r:
            data = json.loads(r.read().decode("utf-8"))
            for item in data:
                if item.get("resource_id") == nikke_id:
                    code = item.get("name_code")
                    if code:
                        return int(code)
    except Exception:
        pass
    return None


def parse_nikke_option_id(option_id: int) -> Tuple[Optional[str], int, float]:
    """
    Parses a Blablalink / NIKKE equip option ID into (attribute, tier, value).
    Handles both in-game state_effect_id (7000501 ~ 7001315) and option table IDs.
    """
    if not option_id or option_id <= 0:
        return None, 11, 0.0

    # 1. Official State Effect ID (7000501..7001315)
    base_prefix = option_id // 100
    sub_id = option_id % 100

    attr_by_prefix = {
        70005: "elemental_damage",
        70006: "hit_rate",
        70007: "max_ammo",
        70008: "atk",
        70009: "charge_damage",
        70010: "charge_speed",
        70011: "crit_rate",
        70012: "crit_damage",
        70013: "def",
    }

    if base_prefix in attr_by_prefix:
        attr = attr_by_prefix[base_prefix]
        tier = max(1, min(15, sub_id))
        val = TIER_VALUES.get(attr, [0.0] * 15)[tier - 1]
        return attr, tier, val

    # 2. Option table group ID (1001001..1009003)
    table_group = option_id // 10
    rank = option_id % 10
    group_by_table = {
        100100: "elemental_damage",
        100200: "hit_rate",
        100300: "max_ammo",
        100400: "atk",
        100500: "charge_damage",
        100600: "charge_speed",
        100700: "crit_rate",
        100800: "crit_damage",
        100900: "def",
    }
    if table_group in group_by_table:
        attr = group_by_table[table_group]
        tier = 11 if rank == 3 else (8 if rank == 2 else 3)
        val = TIER_VALUES.get(attr, [0.0] * 15)[tier - 1]
        return attr, tier, val

    return None, 11, 0.0


def parse_character_details_gear(char_data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Parses live character details returned by Blablalink into a gear_set dict."""
    if not isinstance(char_data, dict):
        return None

    prefix_map = {
        "head": "head_equip_option",
        "torso": "torso_equip_option",
        "arms": "arm_equip_option",
        "legs": "leg_equip_option"
    }

    gear_set: Dict[str, Any] = {}
    for piece_key, prefix in prefix_map.items():
        lines = []
        for slot in [1, 2, 3]:
            opt_id = char_data.get(f"{prefix}{slot}_id", 0)
            attr, tier, val = parse_nikke_option_id(opt_id)
            lines.append({
                "attribute": attr,
                "tier": tier,
                "value": val,
                "is_locked": False
            })
        gear_set[piece_key] = {"lines": lines}

    return gear_set


def parse_blabla_url(raw_url: str) -> Tuple[Optional[str], Optional[int], Optional[str]]:
    """
    Parses a Blablalink URL or raw query string.
    Returns: (decoded_uid, nikke_id, raw_uid)
    e.g. ('29080-10000000000000000000', 100, 'MjkwODAtMTAwMDAwMDAwMDAwMDAwMDAwMA==')
    """
    clean_url = raw_url.strip()
    if not clean_url:
        return None, None, None

    parsed = urllib.parse.urlparse(clean_url)
    qs = urllib.parse.parse_qs(parsed.query or parsed.path)

    raw_uid = None
    if "uid" in qs and qs["uid"]:
        raw_uid = qs["uid"][0]

    nikke_id = None
    if "nikke" in qs and qs["nikke"]:
        try:
            nikke_id = int(qs["nikke"][0])
        except ValueError:
            pass

    if nikke_id is None and clean_url.isdigit():
        nikke_id = int(clean_url)

    decoded_uid = None
    if raw_uid:
        try:
            padded = raw_uid + "=" * ((4 - len(raw_uid) % 4) % 4)
            decoded_uid = base64.b64decode(padded).decode("utf-8", errors="ignore")
        except Exception:
            decoded_uid = raw_uid

    return decoded_uid, nikke_id, raw_uid


def fetch_from_blabla_api(decoded_uid: str, nikke_id: int, cookie_input: Any = "") -> Tuple[Optional[Dict[str, Any]], str]:
    """
    Calls Blablalink's live API to fetch real player gear:
    1. Normalizes cookies (supports JSON array or standard cookie string).
    2. Calls GetSavedRoleInfo to automatically retrieve the player's real area_id and role_name.
    3. Calls GetUserCharacterDetails with verified name_code.
    Returns: (live_character_details_dict, role_name_str)
    """
    cookie_str, cookie_dict = normalize_cookies(cookie_input)
    if not cookie_str:
        return None, ""

    # Determine intl_open_id
    open_id = ""
    if "game_openid" in cookie_dict:
        open_id = cookie_dict["game_openid"]
    elif decoded_uid and "-" in decoded_uid:
        open_id = decoded_uid.split("-", 1)[1]
    elif decoded_uid:
        open_id = decoded_uid

    # Default area_id
    area_id = 84
    role_name = ""

    # Call GetSavedRoleInfo to get exact area_id and role
    role_url = "https://api.blablalink.com/api/game/proxy/Game/GetSavedRoleInfo"
    base_headers = {
        "Content-Type": "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Origin": "https://www.blablalink.com",
        "Referer": f"https://www.blablalink.com/shiftyspad/nikke?nikke={nikke_id}",
        "Cookie": cookie_str,
        "x-language": "zh-TW",
        "x-channel-type": "2"
    }

    try:
        req_role = urllib.request.Request(role_url, data=b"{}", headers=base_headers)
        with urllib.request.urlopen(req_role, timeout=5) as r:
            res_role = json.loads(r.read().decode("utf-8"))
            if res_role.get("code") == 0 and res_role.get("data"):
                r_info = res_role["data"].get("role_info", {})
                if r_info.get("area_id"):
                    area_id = int(r_info["area_id"])
                if r_info.get("role_name"):
                    role_name = r_info["role_name"]
    except Exception:
        pass

    # Lookup official name_code
    name_code = get_nikke_name_code(nikke_id)
    if not name_code:
        name_code = 1010 if nikke_id == 100 else nikke_id

    # Call GetUserCharacterDetails
    char_url = "https://api.blablalink.com/api/game/proxy/Game/GetUserCharacterDetails"
    payload = {
        "intl_open_id": open_id,
        "nikke_area_id": area_id,
        "name_codes": [name_code]
    }

    headers = dict(base_headers)
    headers["x-common-params"] = json.dumps({
        "game_id": "16",
        "area_id": "global",
        "source": "pc_web",
        "intl_game_id": "29080",
        "language": "zh-TW",
        "env": "prod",
        "data_statistics_scene": "outer",
        "data_statistics_page_id": f"https://www.blablalink.com/shiftyspad/nikke?nikke={nikke_id}",
        "data_statistics_client_type": "pc_web",
        "data_statistics_lang": "zh-TW"
    })

    try:
        data_bytes = json.dumps(payload).encode("utf-8")
        req_char = urllib.request.Request(char_url, data=data_bytes, headers=headers)
        with urllib.request.urlopen(req_char, timeout=6) as res:
            res_body = json.loads(res.read().decode("utf-8"))
            if res_body.get("code") == 0 and res_body.get("data"):
                details = res_body["data"].get("character_details", [])
                if details:
                    return details[0], role_name
    except Exception:
        pass

    return None, role_name


def generate_starter_gear(nikke_id: int) -> Dict[str, Any]:
    """Generates weapon-appropriate Overload gear baseline if live API is unavailable."""
    meta = NIKKE_CHARACTERS_DATA.get(nikke_id, {})
    w_type = meta.get("type", "rifle")

    if w_type == "sniper":
        return {
            "head": {"lines": [{"attribute": "charge_speed", "tier": 11, "value": 4.71, "is_locked": False}, {"attribute": "atk", "tier": 11, "value": 11.81, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "torso": {"lines": [{"attribute": "elemental_damage", "tier": 11, "value": 23.56, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "arms": {"lines": [{"attribute": "charge_speed", "tier": 11, "value": 4.71, "is_locked": False}, {"attribute": "elemental_damage", "tier": 11, "value": 23.56, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "legs": {"lines": [{"attribute": "max_ammo", "tier": 11, "value": 68.93, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]}
        }
    elif w_type == "mg":
        return {
            "head": {"lines": [{"attribute": "max_ammo", "tier": 11, "value": 68.93, "is_locked": False}, {"attribute": "atk", "tier": 11, "value": 11.81, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "torso": {"lines": [{"attribute": "elemental_damage", "tier": 11, "value": 23.56, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "arms": {"lines": [{"attribute": "max_ammo", "tier": 11, "value": 68.93, "is_locked": False}, {"attribute": "hit_rate", "tier": 11, "value": 11.81, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "legs": {"lines": [{"attribute": "atk", "tier": 11, "value": 11.81, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]}
        }
    elif w_type == "shotgun":
        return {
            "head": {"lines": [{"attribute": "hit_rate", "tier": 11, "value": 11.81, "is_locked": False}, {"attribute": "atk", "tier": 11, "value": 11.81, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "torso": {"lines": [{"attribute": "max_ammo", "tier": 11, "value": 68.93, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "arms": {"lines": [{"attribute": "hit_rate", "tier": 11, "value": 11.81, "is_locked": False}, {"attribute": "elemental_damage", "tier": 11, "value": 23.56, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "legs": {"lines": [{"attribute": "max_ammo", "tier": 11, "value": 68.93, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]}
        }
    elif w_type == "rl":
        return {
            "head": {"lines": [{"attribute": "elemental_damage", "tier": 11, "value": 23.56, "is_locked": False}, {"attribute": "atk", "tier": 11, "value": 11.81, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "torso": {"lines": [{"attribute": "charge_damage", "tier": 11, "value": 11.81, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "arms": {"lines": [{"attribute": "max_ammo", "tier": 11, "value": 68.93, "is_locked": False}, {"attribute": "elemental_damage", "tier": 11, "value": 23.56, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "legs": {"lines": [{"attribute": "atk", "tier": 11, "value": 11.81, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]}
        }
    elif w_type == "smg":
        return {
            "head": {"lines": [{"attribute": "max_ammo", "tier": 11, "value": 68.93, "is_locked": False}, {"attribute": "def", "tier": 11, "value": 11.81, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "torso": {"lines": [{"attribute": "atk", "tier": 11, "value": 11.81, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "arms": {"lines": [{"attribute": "max_ammo", "tier": 11, "value": 68.93, "is_locked": False}, {"attribute": "atk", "tier": 11, "value": 11.81, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "legs": {"lines": [{"attribute": "elemental_damage", "tier": 11, "value": 23.56, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]}
        }
    else:  # rifle
        return {
            "head": {"lines": [{"attribute": "elemental_damage", "tier": 11, "value": 23.56, "is_locked": False}, {"attribute": "atk", "tier": 11, "value": 11.81, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "torso": {"lines": [{"attribute": "atk", "tier": 11, "value": 11.81, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "arms": {"lines": [{"attribute": "elemental_damage", "tier": 11, "value": 23.56, "is_locked": False}, {"attribute": "max_ammo", "tier": 11, "value": 68.93, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]},
            "legs": {"lines": [{"attribute": "max_ammo", "tier": 11, "value": 68.93, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}, {"attribute": None, "tier": 11, "value": 0.0, "is_locked": False}]}
        }


def import_blablalink_character(raw_url: str, cookie: Any = "") -> Dict[str, Any]:
    """
    Main entry point for importing character gear from Blablalink.
    Extracts character name and gear data from live API, authentic dataset, or CDN.
    """
    decoded_uid, nikke_id, raw_uid = parse_blabla_url(raw_url)

    if not nikke_id:
        return {
            "success": False,
            "error": "未能从链接中识别出角色编号 (nikke_id)。请检查链接格式是否包含 ?nikke=100 等参数。"
        }

    # 1. Resolve character name
    char_meta = NIKKE_CHARACTERS_DATA.get(nikke_id)
    if not char_meta:
        online_name = fetch_character_name_online(nikke_id)
        if online_name:
            char_meta = {"name": online_name, "name_code": nikke_id, "type": "rifle"}
            NIKKE_CHARACTERS_DATA[nikke_id] = char_meta
        else:
            char_meta = {"name": f"角色 #{nikke_id}", "name_code": nikke_id, "type": "rifle"}

    char_name = char_meta["name"]

    # 2. Try Live API fetch if cookie provided
    gear_set = None
    source = "weapon_baseline"
    message = ""
    is_live = False
    need_cookie = False

    role_name = ""
    cookie_str, cookie_dict = normalize_cookies(cookie)

    if cookie_str:
        live_char, role_name = fetch_from_blabla_api(decoded_uid or "", nikke_id, cookie)
        if live_char:
            parsed_gear = parse_character_details_gear(live_char)
            if parsed_gear:
                gear_set = parsed_gear
                source = "live_api"
                is_live = True
                role_suffix = f" (指挥官: {role_name})" if role_name else ""
                message = f"已通过 Blablalink API 实时同步【{char_name}】{role_suffix}在游戏内的真实超载装备！"

    # 3. Fallback if live API did not return gear
    if not gear_set:
        need_cookie = True
        gear_set = generate_starter_gear(nikke_id)
        source = "weapon_baseline"
        if cookie_str:
            message = (
                f"已识别角色【{char_name}】(编号 #{nikke_id})。您填写的 Cookie 未能读取到该角色装备（可能登录已过期，"
                f"或该角色尚未在游戏内装备 4 件 T10 超载装备），已为您载入该武器类型的基准词条。"
            )
        else:
            message = (
                f"已识别角色【{char_name}】(编号 #{nikke_id})。提示：读取游戏内私人超载装备需登录认证（未提供 Cookie）。"
                f"当前载入的是该武器类型的基准词条。如需同步游戏内真实装备，请展开下方填入登录 Cookie 后重新导入，或直接在界面修改词条。"
            )

    return {
        "success": True,
        "is_live": is_live,
        "need_cookie": need_cookie,
        "nikke_id": nikke_id,
        "character_name": char_name,
        "commander_name": role_name or "",
        "uid": decoded_uid or "",
        "gear_set": gear_set,
        "source": source,
        "message": message
    }
