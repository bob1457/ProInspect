from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class LeaseCreate(BaseModel):
    property_id: str
    tenant_id: str
    landlord_id: str
    start_date: str = ""
    end_date: str = ""


class LeaseRead(LeaseCreate):
    id: str
    created_at: datetime
