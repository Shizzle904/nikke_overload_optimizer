"""
Persistence layer for NIKKE Overload Gear Optimizer.
"""

from .account_store import (
    StorageManager,
    create_default_account,
    get_accounts_dir,
    get_app_state_path,
    get_base_userdata_dir,
    prompt_save_file_dialog,
)
from .sanitizer import (
    DEFAULT_MIN_TIERS,
    DEFAULT_TARGET_COUNTS,
    get_clean_starter_gear,
    normalize_character_record,
    normalize_imported_account_payload,
    sanitize_account_id,
    sanitize_gear_set,
    sanitize_line,
)

__all__ = [
    "StorageManager",
    "create_default_account",
    "get_accounts_dir",
    "get_app_state_path",
    "get_base_userdata_dir",
    "prompt_save_file_dialog",
    "DEFAULT_MIN_TIERS",
    "DEFAULT_TARGET_COUNTS",
    "get_clean_starter_gear",
    "normalize_character_record",
    "normalize_imported_account_payload",
    "sanitize_account_id",
    "sanitize_gear_set",
    "sanitize_line",
]
