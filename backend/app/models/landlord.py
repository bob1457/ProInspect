"""
Minimal placeholder Landlord document.
TODO: expand with full landlord schema (company, contact info, etc.)
"""

from __future__ import annotations

from datetime import datetime, timezone

from beanie import Document
from pydantic import Field


class Landlord(Document):
    full_name: str
    email: str = ""
    phone: str = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "landlords"
