"""
API DTOs for Inspection CRUD.

InspectionCreate  — payload for POST /inspections
InspectionUpdate  — payload for PUT /inspections/{id} (all fields optional)
InspectionRead    — response shape (adds id as string)
"""

from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field

from app.models.common import InspectionStatus, InspectionType
from app.models.inspection import (
    Address,
    Agreements,
    Attachments,
    Dates,
    DamageItem,
    KeyControl,
    Participants,
    RepairItem,
    Room,
    Signatures,
)


class InspectionCreate(BaseModel):
    property_id: Optional[str] = None
    tenant_id: Optional[str] = None
    landlord_id: Optional[str] = None
    lease_id: Optional[str] = None

    inspection_type: InspectionType
    status: InspectionStatus = InspectionStatus.draft

    dates: Dates = Field(default_factory=Dates)
    participants: Participants = Field(default_factory=Participants)
    rooms: List[Room] = Field(default_factory=list)
    keys_and_controls: List[KeyControl] = Field(default_factory=list)
    repairs_start_of_tenancy: List[RepairItem] = Field(default_factory=list)
    damage_end_of_tenancy: List[DamageItem] = Field(default_factory=list)
    agreements: Agreements = Field(default_factory=Agreements)
    signatures: Signatures = Field(default_factory=Signatures)
    forwarding_address: Address = Field(default_factory=Address)
    landlord_end_of_tenancy_address: Address = Field(default_factory=Address)
    attachments: Attachments = Field(default_factory=Attachments)


class InspectionUpdate(BaseModel):
    """All fields optional for partial updates."""
    property_id: Optional[str] = None
    tenant_id: Optional[str] = None
    landlord_id: Optional[str] = None
    lease_id: Optional[str] = None

    inspection_type: Optional[InspectionType] = None
    status: Optional[InspectionStatus] = None

    dates: Optional[Dates] = None
    participants: Optional[Participants] = None
    rooms: Optional[List[Room]] = None
    keys_and_controls: Optional[List[KeyControl]] = None
    repairs_start_of_tenancy: Optional[List[RepairItem]] = None
    damage_end_of_tenancy: Optional[List[DamageItem]] = None
    agreements: Optional[Agreements] = None
    signatures: Optional[Signatures] = None
    forwarding_address: Optional[Address] = None
    landlord_end_of_tenancy_address: Optional[Address] = None
    attachments: Optional[Attachments] = None


class StatusUpdate(BaseModel):
    status: InspectionStatus


class InspectionRead(InspectionCreate):
    id: str
    version: int
    created_at: datetime
    updated_at: datetime
