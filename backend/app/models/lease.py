"""
Minimal placeholder Lease document.
TODO: expand with full lease schema (dates, rent amount, terms, etc.)
"""

from __future__ import annotations

from datetime import datetime, timezone

from beanie import Document
from pydantic import Field


class Lease(Document):
    property_id: str
    tenant_id: str
    landlord_id: str
    start_date: str = ""
    end_date: str = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "leases"
