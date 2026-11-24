"""
Backward-compatible re-export shim for Blablalink crawler & character equipment importer.
Canonical implementation lives in `adapters.*`.
"""

from adapters.blablalink_api import (
    LARGE_PRIMES,
    NIKKE_CHARACTERS_DATA,
    BlablalinkAdapter,
    _generate_two_letter_hash,
    _generate_two_number_hash,
    _get_djb2_mod,
    _str2md5,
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
from adapters.cookie_parser import normalize_cookies

__all__ = [
    "LARGE_PRIMES",
    "NIKKE_CHARACTERS_DATA",
    "BlablalinkAdapter",
    "create_normal_obfuscated_path",
    "fetch_blablalink_character_details",
    "fetch_character_name_online",
    "fetch_from_blabla_api",
    "generate_starter_gear",
    "get_blabla_cdn_url",
    "get_nikke_name_code",
    "import_blablalink_character",
    "normalize_cookies",
    "parse_blabla_url",
    "parse_character_details_gear",
    "parse_nikke_option_id",
    "refresh_all_characters",
]
