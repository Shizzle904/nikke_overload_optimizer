"""
External data source adapters for NIKKE Overload Gear Optimizer.
"""

from .base import GearDataSourceAdapter
from .blablalink_api import (
    BlablalinkAdapter,
    LARGE_PRIMES,
    NIKKE_CHARACTERS_DATA,
    create_normal_obfuscated_path,
    fetch_blablalink_character_details,
    fetch_character_name_online,
    fetch_from_blabla_api,
    generate_starter_gear,
    get_blabla_cdn_url,
    get_nikke_name_code,
    import_blablalink_character,
    parse_blabla_url,
    parse_character_details_gear,
    parse_nikke_option_id,
    refresh_all_characters,
)
from .cookie_parser import (
    build_cookie_header,
    extract_cookie_value,
    extract_game_openid,
    has_required_auth_cookies,
    normalize_cookies,
)

__all__ = [
    "GearDataSourceAdapter",
    "BlablalinkAdapter",
    "LARGE_PRIMES",
    "NIKKE_CHARACTERS_DATA",
    "create_normal_obfuscated_path",
    "fetch_blablalink_character_details",
    "fetch_character_name_online",
    "fetch_from_blabla_api",
    "generate_starter_gear",
    "get_blabla_cdn_url",
    "get_nikke_name_code",
    "import_blablalink_character",
    "parse_blabla_url",
    "parse_character_details_gear",
    "parse_nikke_option_id",
    "refresh_all_characters",
    "build_cookie_header",
    "extract_cookie_value",
    "extract_game_openid",
    "has_required_auth_cookies",
    "normalize_cookies",
]
