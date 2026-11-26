"""
Target combination template presets loaded from config/game_rules.json (SSoT).
"""

import copy
from typing import Any, Dict, List

from .config_loader import load_game_rules


def _build_python_templates() -> List[Dict[str, Any]]:
    rules = load_game_rules()
    out: List[Dict[str, Any]] = []
    for tpl in rules["templates"]:
        if not tpl.get("python_visible", True):
            continue
        item = copy.deepcopy(tpl)
        # Preserve historical Python fields (`description`, canonical `id`, `min_tier`)
        item.setdefault("description", item.get("desc", ""))
        item.setdefault("min_tier", 11)
        out.append(item)
    return out


TARGET_TEMPLATES: List[Dict[str, Any]] = _build_python_templates()

_ALIAS_INDEX: Dict[str, Dict[str, Any]] = {}
for _tpl in TARGET_TEMPLATES:
    _ALIAS_INDEX[_tpl["id"]] = _tpl
    for _alias in _tpl.get("aliases", []):
        _ALIAS_INDEX[_alias] = _tpl


def get_template_by_id(template_id: str) -> Dict[str, Any]:
    """Return matching template by canonical ID or historical alias, defaulting to first template."""
    return _ALIAS_INDEX.get(template_id, TARGET_TEMPLATES[0])
