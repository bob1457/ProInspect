from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class LandlordCreate(BaseModel):
    full_name: str
    email: str = ""
    phone: str = ""


class LandlordRead(LandlordCreate):
    id: str
    created_at: datetime
