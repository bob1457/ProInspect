"""
Minimal placeholder Tenant document.
TODO: expand with full tenant schema (contact info, lease history, etc.)
"""

from __future__ import annotations

from datetime import datetime, timezone

from beanie import Document
from pydantic import Field


class Tenant(Document):
    full_name: str
    email: str = ""
    phone: str = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "tenants"
