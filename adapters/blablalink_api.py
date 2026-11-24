"""
Blablalink (Shifty's Pad) API & CDN Adapter for NIKKE Overload Gear Optimizer.
Handles CDN path obfuscation, URL/OptionID decoding, live API queries, and batch refresh.
"""

import base64
import hashlib
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from typing import Any, Dict, List, Optional, Tuple

from core.constants import TIER_VALUES, value_to_closest_tier
from .base import GearDataSourceAdapter
from .cookie_parser import extract_game_openid, normalize_cookies

LARGE_PRIMES = [224737, 1000639, 2654435761, 2654435769, 1000621, 4294967291]

_OPTION_ATTR_BY_PREFIX: Dict[int, str] = {
    70005: "elemental_damage", 70006: "hit_rate", 70007: "max_ammo",
    70008: "atk", 70009: "charge_damage", 70010: "charge_speed",
    70011: "crit_rate", 70012: "crit_damage", 70013: "def",
}
_OPTION_GROUP_BY_TABLE: Dict[int, str] = {
    100100: "elemental_damage", 100200: "hit_rate", 100300: "max_ammo",
    100400: "atk", 100500: "charge_damage", 100600: "charge_speed",
    100700: "crit_rate", 100800: "crit_damage", 100900: "def",
}
_STARTER_GEAR_PRESETS: Dict[str, Dict[str, List[Tuple[str, float]]]] = {
    "sniper": {"head": [("charge_speed", 4.92), ("atk", 11.81)], "torso": [("elemental_damage", 23.56)], "arms": [("charge_speed", 4.92), ("elemental_damage", 23.56)], "legs": [("max_ammo", 68.93)]},
    "mg": {"head": [("max_ammo", 68.93), ("atk", 11.81)], "torso": [("elemental_damage", 23.56)], "arms": [("max_ammo", 68.93), ("hit_rate", 11.81)], "legs": [("atk", 11.81)]},
    "shotgun": {"head": [("hit_rate", 11.81), ("atk", 11.81)], "torso": [("max_ammo", 68.93)], "arms": [("hit_rate", 11.81), ("elemental_damage", 23.56)], "legs": [("max_ammo", 68.93)]},
    "rl": {"head": [("elemental_damage", 23.56), ("atk", 11.81)], "torso": [("charge_damage", 11.81)], "arms": [("max_ammo", 68.93), ("elemental_damage", 23.56)], "legs": [("atk", 11.81)]},
    "smg": {"head": [("max_ammo", 68.93), ("def", 11.81)], "torso": [("atk", 11.81)], "arms": [("max_ammo", 68.93), ("atk", 11.81)], "legs": [("elemental_damage", 23.56)]},
    "rifle": {"head": [("elemental_damage", 23.56), ("atk", 11.81)], "torso": [("atk", 11.81)], "arms": [("elemental_damage", 23.56), ("max_ammo", 68.93)], "legs": [("max_ammo", 68.93)]},
}
_FALLBACK_CHARACTERS: Dict[int, Dict[str, Any]] = {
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


def _str2md5(s: str) -> str:
    return hashlib.md5(s.encode("utf-8")).hexdigest()


def _get_djb2_mod(s: str, mod: int) -> int:
    """Simulate JavaScript's signed 32-bit bitwise djb2 hash."""
    h = mod
    for ch in s:
        h = (h * 33 + ord(ch)) & 0xFFFFFFFF
        if h >= 0x80000000:
            h -= 0x100000000
    return h


def _generate_two_letter_hash(s: str, prime: int) -> str:
    re = (_get_djb2_mod(s, prime) % prime + prime) % prime
    return chr(97 + (re // 26) % 26) + chr(97 + re % 26)


def _generate_two_number_hash(s: str, prime: int) -> str:
    re = (_get_djb2_mod(s, prime) % prime + prime) % prime
    return f"{re % 99:02d}"


def create_normal_obfuscated_path(path: str) -> str:
    """Create the exact CDN obfuscated path used by Blablalink's web client."""
    clean_path = path.lstrip("/")
    parts = [p for p in clean_path.split("/") if p]
    res_parts = []
    for i, part in enumerate(parts):
        if i == len(parts) - 1:
            res_parts.append(f"{_str2md5(clean_path)}.{part.split('.')[-1]}")
        else:
            prime = LARGE_PRIMES[i]
            res_parts.append(f"{_generate_two_letter_hash(clean_path, prime)}-{_generate_two_number_hash(clean_path, prime)}")
    return "/".join(res_parts)


def get_blabla_cdn_url(path: str) -> str:
    """Return the direct CDN URL on sg-tools-cdn.blablalink.com for a game asset path."""
    return f"https://sg-tools-cdn.blablalink.com/{create_normal_obfuscated_path(path)}"


def _load_characters_data() -> Dict[int, Dict[str, Any]]:
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        server_dir = os.path.join(sys._MEIPASS, "server")
    else:
        server_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "server")
    chars_json = os.path.join(server_dir, "nikke_characters.json")
    if os.path.isfile(chars_json):
        try:
            with open(chars_json, "r", encoding="utf-8") as f:
                return {int(k): v for k, v in json.load(f).items()}
        except Exception:
            pass
    return dict(_FALLBACK_CHARACTERS)


NIKKE_CHARACTERS_DATA: Dict[int, Dict[str, Any]] = _load_characters_data()


def fetch_character_name_online(nikke_id: int) -> Optional[str]:
    """Fetch localized character name from Blablalink official CDN."""
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
    names: List[Optional[str]] = []
    for lang in ("zh-tw", "en"):
        val = None
        try:
            req = urllib.request.Request(get_blabla_cdn_url(f"/roledata/{nikke_id}-v2-{lang}.json"), headers=headers)
            with urllib.request.urlopen(req, timeout=3) as r:
                val = json.loads(r.read().decode("utf-8")).get("name_localkey")
        except Exception:
            pass
        names.append(val)
    zh_name, en_name = names
    return f"{zh_name} ({en_name})" if (zh_name and en_name) else (zh_name or en_name)


def get_nikke_name_code(nikke_id: int) -> Optional[int]:
    """Retrieve official name_code for API requests."""
    if nikke_id in NIKKE_CHARACTERS_DATA and NIKKE_CHARACTERS_DATA[nikke_id].get("name_code"):
        return int(NIKKE_CHARACTERS_DATA[nikke_id]["name_code"])
    try:
        headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
        req = urllib.request.Request(get_blabla_cdn_url("/character/character_id_map.json"), headers=headers)
        with urllib.request.urlopen(req, timeout=4) as r:
            for item in json.loads(r.read().decode("utf-8")):
                if item.get("resource_id") == nikke_id and item.get("name_code"):
                    return int(item["name_code"])
    except Exception:
        pass
    return None


def parse_nikke_option_id(option_id: int) -> Tuple[Optional[str], int, float]:
    """Parse a Blablalink/NIKKE equip option ID into (attribute, tier, value)."""
    if not option_id or option_id <= 0:
        return None, 11, 0.0
    base_prefix, sub_id = option_id // 100, option_id % 100
    if base_prefix in _OPTION_ATTR_BY_PREFIX:
        attr = _OPTION_ATTR_BY_PREFIX[base_prefix]
        tier = max(1, min(15, sub_id))
        return attr, tier, TIER_VALUES.get(attr, [0.0] * 15)[tier - 1]
    table_group, rank = option_id // 10, option_id % 10
    if table_group in _OPTION_GROUP_BY_TABLE:
        attr = _OPTION_GROUP_BY_TABLE[table_group]
        tier = 11 if rank == 3 else (8 if rank == 2 else 3)
        return attr, tier, TIER_VALUES.get(attr, [0.0] * 15)[tier - 1]
    return None, 11, 0.0


def parse_character_details_gear(char_data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Parse live character details returned by Blablalink into a gear_set dict."""
    if not isinstance(char_data, dict):
        return None
    prefix_map = {"head": "head_equip_option", "torso": "torso_equip_option", "arms": "arm_equip_option", "legs": "leg_equip_option"}
    gear_set: Dict[str, Any] = {}
    for piece_key, prefix in prefix_map.items():
        lines = []
        for slot in (1, 2, 3):
            attr, tier, val = parse_nikke_option_id(char_data.get(f"{prefix}{slot}_id", 0))
            if attr and val > 0 and tier <= 0:
                tier = value_to_closest_tier(attr, val)
            lines.append({"attribute": attr, "tier": tier, "value": val, "is_locked": False})
        gear_set[piece_key] = {"lines": lines}
    return gear_set


def parse_blabla_url(raw_url: str) -> Tuple[Optional[str], Optional[int], Optional[str]]:
    """Parse a Blablalink URL or raw query string into (decoded_uid, nikke_id, raw_uid)."""
    clean_url = raw_url.strip()
    if not clean_url:
        return None, None, None
    parsed = urllib.parse.urlparse(clean_url)
    qs = urllib.parse.parse_qs(parsed.query or parsed.path)
    raw_uid = qs["uid"][0] if qs.get("uid") else None
    nikke_id = None
    if qs.get("nikke"):
        try:
            nikke_id = int(qs["nikke"][0])
        except ValueError:
            pass
    if nikke_id is None and clean_url.isdigit():
        nikke_id = int(clean_url)
    decoded_uid = None
    if raw_uid:
        try:
            decoded_uid = base64.b64decode(raw_uid + "=" * ((4 - len(raw_uid) % 4) % 4)).decode("utf-8", errors="ignore")
        except Exception:
            decoded_uid = raw_uid
    return decoded_uid, nikke_id, raw_uid


def fetch_blablalink_character_details(decoded_uid: str, nikke_id: int, cookie_input: Any = "") -> Tuple[Optional[Dict[str, Any]], str]:
    """Call Blablalink's live API (GetSavedRoleInfo + GetUserCharacterDetails) for player gear."""
    cookie_str, cookie_dict = normalize_cookies(cookie_input)
    if not cookie_str:
        return None, ""
    open_id = extract_game_openid(cookie_dict, decoded_uid)
    area_id, role_name = 84, ""
    base_headers = {
        "Content-Type": "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Origin": "https://www.blablalink.com",
        "Referer": f"https://www.blablalink.com/shiftyspad/nikke?nikke={nikke_id}",
        "Cookie": cookie_str, "x-language": "zh-TW", "x-channel-type": "2",
    }
    try:
        req_role = urllib.request.Request("https://api.blablalink.com/api/game/proxy/Game/GetSavedRoleInfo", data=b"{}", headers=base_headers)
        with urllib.request.urlopen(req_role, timeout=5) as r:
            res_role = json.loads(r.read().decode("utf-8"))
            if res_role.get("code") == 0 and res_role.get("data"):
                r_info = res_role["data"].get("role_info", {})
                area_id = int(r_info["area_id"]) if r_info.get("area_id") else area_id
                role_name = r_info.get("role_name") or role_name
    except Exception:
        pass

    name_code = get_nikke_name_code(nikke_id) or (1010 if nikke_id == 100 else nikke_id)
    payload = {"intl_open_id": open_id, "nikke_area_id": area_id, "name_codes": [name_code]}
    headers = dict(base_headers)
    headers["x-common-params"] = json.dumps({
        "game_id": "16", "area_id": "global", "source": "pc_web", "intl_game_id": "29080",
        "language": "zh-TW", "env": "prod", "data_statistics_scene": "outer",
        "data_statistics_page_id": f"https://www.blablalink.com/shiftyspad/nikke?nikke={nikke_id}",
        "data_statistics_client_type": "pc_web", "data_statistics_lang": "zh-TW",
    })
    try:
        req_char = urllib.request.Request("https://api.blablalink.com/api/game/proxy/Game/GetUserCharacterDetails", data=json.dumps(payload).encode("utf-8"), headers=headers)
        with urllib.request.urlopen(req_char, timeout=6) as res:
            res_body = json.loads(res.read().decode("utf-8"))
            if res_body.get("code") == 0 and res_body.get("data"):
                details = res_body["data"].get("character_details", [])
                if details:
                    return details[0], role_name
    except Exception:
        pass
    return None, role_name


fetch_from_blabla_api = fetch_blablalink_character_details


def generate_starter_gear(nikke_id: int) -> Dict[str, Any]:
    """Generate weapon-appropriate Overload gear baseline when live API is unavailable."""
    w_type = NIKKE_CHARACTERS_DATA.get(nikke_id, {}).get("type", "rifle")
    preset = _STARTER_GEAR_PRESETS.get(w_type, _STARTER_GEAR_PRESETS["rifle"])
    gear_set: Dict[str, Any] = {}
    for piece in ("head", "torso", "arms", "legs"):
        lines = [{"attribute": attr, "tier": 11, "value": val, "is_locked": False} for attr, val in preset[piece]]
        while len(lines) < 3:
            lines.append({"attribute": None, "tier": 11, "value": 0.0, "is_locked": False})
        gear_set[piece] = {"lines": lines}
    return gear_set


def import_blablalink_character(raw_url: str, cookie: Any = "") -> Dict[str, Any]:
    """Import character name and 4-piece gear from Blablalink live API or weapon baseline."""
    decoded_uid, nikke_id, _ = parse_blabla_url(raw_url)
    if not nikke_id:
        return {"success": False, "error": "未能从链接中识别出角色编号 (nikke_id)。请检查链接格式是否包含 ?nikke=100 等参数。"}

    char_meta = NIKKE_CHARACTERS_DATA.get(nikke_id)
    if not char_meta:
        online_name = fetch_character_name_online(nikke_id)
        char_meta = {"name": online_name or f"角色 #{nikke_id}", "name_code": nikke_id, "type": "rifle"}
        if online_name:
            NIKKE_CHARACTERS_DATA[nikke_id] = char_meta
    char_name = char_meta["name"]

    gear_set, source, is_live, need_cookie, role_name = None, "weapon_baseline", False, False, ""
    cookie_str, _ = normalize_cookies(cookie)
    if cookie_str:
        live_char, role_name = fetch_blablalink_character_details(decoded_uid or "", nikke_id, cookie)
        if live_char and (parsed_gear := parse_character_details_gear(live_char)):
            gear_set, source, is_live = parsed_gear, "live_api", True
            role_suffix = f" (指挥官: {role_name})" if role_name else ""
            message = f"已通过 Blablalink API 实时同步【{char_name}】{role_suffix}在游戏内的真实超载装备！"

    if not gear_set:
        need_cookie, gear_set = True, generate_starter_gear(nikke_id)
        if cookie_str:
            message = f"已识别角色【{char_name}】(编号 #{nikke_id})。您填写的 Cookie 未能读取到该角色装备（可能登录已过期，或该角色尚未在游戏内装备 4 件 T10 超载装备），已为您载入该武器类型的基准词条。"
        else:
            message = f"已识别角色【{char_name}】(编号 #{nikke_id})。提示：读取游戏内私人超载装备需登录认证（未提供 Cookie）。当前载入的是该武器类型的基准词条。如需同步游戏内真实装备，请展开下方填入登录 Cookie 后重新导入，或直接在界面修改词条。"

    return {
        "success": True, "is_live": is_live, "need_cookie": need_cookie, "nikke_id": nikke_id,
        "character_name": char_name, "commander_name": role_name or "", "uid": decoded_uid or "",
        "gear_set": gear_set, "source": source, "message": message,
    }


def refresh_all_characters(characters: Dict[str, Any], cookie: Any = "", uid: str = "") -> Dict[str, Any]:
    """Batch-refresh all saved character records while preserving manual module/key locks."""
    refreshed_count, failed_names, commander_name = 0, [], ""
    for cid, cdata in list(characters.items()):
        nikke_id, url = None, cdata.get("share_url", "")
        if url:
            try:
                _, nikke_id, _ = parse_blabla_url(url)
            except Exception:
                pass
        if not nikke_id:
            try:
                nikke_id = int(cid)
            except ValueError:
                pass
        if not nikke_id:
            failed_names.append(cdata.get("name", cid))
            continue

        raw_url = url or f"https://www.blablalink.com/shiftyspad/nikke?uid={uid}&nikke={nikke_id}"
        res = import_blablalink_character(raw_url=raw_url, cookie=cookie)
        if res.get("success") and res.get("gear_set"):
            new_gear, old_gear = res["gear_set"], cdata.get("gear_set", {})
            for p in ("head", "torso", "arms", "legs"):
                if p in new_gear and p in old_gear:
                    old_lines = old_gear[p].get("lines", [])
                    for idx, line in enumerate(new_gear[p].get("lines", [])):
                        if idx < len(old_lines) and old_lines[idx].get("lock_type") in ("module", "key"):
                            line["lock_type"] = old_lines[idx]["lock_type"]
                            line["is_locked"] = True
            cdata["gear_set"] = new_gear
            cdata["last_synced_at"] = time.strftime("%Y-%m-%d %H:%M:%S")
            commander_name = commander_name or res.get("commander_name", "")
            refreshed_count += 1
        else:
            failed_names.append(cdata.get("name", cid))
    return {"refreshed_count": refreshed_count, "failed_names": failed_names, "commander_name": commander_name}


class BlablalinkAdapter(GearDataSourceAdapter):
    """Concrete GearDataSourceAdapter backed by Blablalink Shifty's Pad API & CDN."""

    source_name = "blablalink"

    def parse_source_url(self, raw_url: str) -> Tuple[Optional[str], Optional[int], Optional[str]]:
        return parse_blabla_url(raw_url)

    def fetch_character_details(self, decoded_uid: str, nikke_id: int, cookie: Any = "") -> Tuple[Optional[Dict[str, Any]], str]:
        return fetch_blablalink_character_details(decoded_uid, nikke_id, cookie)

    def import_character(self, raw_url: str, cookie: Any = "") -> Dict[str, Any]:
        return import_blablalink_character(raw_url, cookie)

    def refresh_all(self, characters: Dict[str, Any], cookie: Any = "", uid: str = "") -> Dict[str, Any]:
        return refresh_all_characters(characters, cookie=cookie, uid=uid)
