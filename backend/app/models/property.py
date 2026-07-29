"""
Minimal placeholder Property document.
TODO: expand with full property schema (address, type, units, etc.)
"""

from __future__ import annotations

from datetime import datetime, timezone

from beanie import Document
from pydantic import Field


class Property(Document):
    name: str
    address: str = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "properties"
