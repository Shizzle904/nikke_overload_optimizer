"""
Single Source of Truth (SSoT) loader for NIKKE Overload Gear game rules and thresholds.
"""

import json
import os
from functools import lru_cache
from typing import Any, Dict

_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME_RULES_PATH = os.path.join(_PROJECT_ROOT, "config", "game_rules.json")


@lru_cache(maxsize=1)
def load_game_rules() -> Dict[str, Any]:
    """Load and cache the canonical game_rules.json specification."""
    with open(GAME_RULES_PATH, "r", encoding="utf-8") as f:
        return json.load(f)
