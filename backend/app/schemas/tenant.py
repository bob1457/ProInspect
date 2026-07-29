from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class TenantCreate(BaseModel):
    full_name: str
    email: str = ""
    phone: str = ""


class TenantRead(TenantCreate):
    id: str
    created_at: datetime
