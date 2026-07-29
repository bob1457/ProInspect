from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class PropertyCreate(BaseModel):
    name: str
    address: str = ""


class PropertyRead(PropertyCreate):
    id: str
    created_at: datetime
