"""
Abstract base interface for external NIKKE gear data source adapters.
"""

from abc import ABC, abstractmethod
from typing import Any, Dict, Optional, Tuple


class GearDataSourceAdapter(ABC):
    """Protocol/ABC for fetching and normalizing character Overload gear from external sources."""

    source_name: str = "base"

    @abstractmethod
    def parse_source_url(
        self, raw_url: str
    ) -> Tuple[Optional[str], Optional[int], Optional[str]]:
        """Parse a character source URL or identifier into (decoded_uid, nikke_id, raw_uid)."""

    @abstractmethod
    def fetch_character_details(
        self, decoded_uid: str, nikke_id: int, cookie: Any = ""
    ) -> Tuple[Optional[Dict[str, Any]], str]:
        """Fetch raw character details payload and commander role name from the upstream API."""

    @abstractmethod
    def import_character(self, raw_url: str, cookie: Any = "") -> Dict[str, Any]:
        """Import a single character profile and normalized 4-piece gear set."""

    @abstractmethod
    def refresh_all(
        self, characters: Dict[str, Any], cookie: Any = "", uid: str = ""
    ) -> Dict[str, Any]:
        """Batch-refresh a map of saved character records using stored credentials."""
