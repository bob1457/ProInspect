"""
Full RTB-27 Condition Inspection Report — canonical Beanie Document.

Sections mapped from the attachment:
  A-I   → top-level metadata (property_id, tenant_id, landlord_id, lease_id,
           inspection_type, status, dates, participants)
  J-V   → rooms (room_id A-Z per RTB-27, nested items with move_in/move_out)
  W     → keys_and_controls
  X     → repairs_start_of_tenancy
  Y,1,2 → agreements (tenant agree/disagree + deposit deductions)
  Z     → damage_end_of_tenancy
  3,4   → signatures
  5     → forwarding_address
  6     → landlord_end_of_tenancy_address
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import List, Optional

from beanie import Document
from pydantic import BaseModel, Field

from app.models.common import ConditionCode, InspectionStatus, InspectionType


# ---------------------------------------------------------------------------
# Embedded sub-models
# ---------------------------------------------------------------------------


class Dates(BaseModel):
    possession_date: Optional[str] = None
    move_in_inspection_date: Optional[str] = None
    move_out_date: Optional[str] = None
    move_out_inspection_date: Optional[str] = None


class Participants(BaseModel):
    tenant_agent_move_in: Optional[str] = None
    tenant_agent_move_out: Optional[str] = None


class RoomItemCondition(BaseModel):
    """Condition recorded at one point in time (move-in OR move-out)."""
    comment: str = ""
    code: Optional[ConditionCode] = None
    photos: List[str] = Field(default_factory=list)  # URLs / storage keys


class RoomItem(BaseModel):
    """A single line-item inside a room (e.g. 'Walls and Trim')."""
    label: str
    move_in: RoomItemCondition = Field(default_factory=RoomItemCondition)
    move_out: RoomItemCondition = Field(default_factory=RoomItemCondition)


class Room(BaseModel):
    """One RTB-27 section / area (e.g. room_id='J', name='Entry')."""
    room_id: str   # RTB-27 section letter, e.g. "J", "K", …, "V"
    name: str
    items: List[RoomItem] = Field(default_factory=list)


class KeyControl(BaseModel):
    """Section W — keys & access controls."""
    type: str           # e.g. "building_entrance_key", "mailbox_key"
    issued_start: int = 0
    returned_end: int = 0


class RepairItem(BaseModel):
    """Section X — agreed repairs at start of tenancy."""
    description: str
    completed: bool = False


class DamageItem(BaseModel):
    """Section Z — damage noted at end of tenancy."""
    description: str
    estimated_cost: float = 0.0
    photos: List[str] = Field(default_factory=list)


class DepositDeductionItem(BaseModel):
    reason: str
    amount: float = 0.0


class DepositDeductions(BaseModel):
    security_deposit: float = 0.0
    pet_deposit: float = 0.0
    items: List[DepositDeductionItem] = Field(default_factory=list)


class Agreements(BaseModel):
    """Sections Y, 1, 2 — tenant agreements + deposit deductions."""
    tenant_move_in_agree: Optional[bool] = None
    tenant_move_in_disagree_reason: str = ""
    tenant_move_out_agree: Optional[bool] = None
    tenant_move_out_disagree_reason: str = ""
    deposit_deductions: DepositDeductions = Field(default_factory=DepositDeductions)


class Signatures(BaseModel):
    """Sections 3 & 4 — signature image URLs or base64 strings."""
    tenant_move_in: Optional[str] = None
    landlord_move_in: Optional[str] = None
    tenant_move_out: Optional[str] = None
    landlord_move_out: Optional[str] = None


class Address(BaseModel):
    """Reusable address block (Section 5 & 6)."""
    first_name: str = ""
    last_name: str = ""
    unit: str = ""
    street: str = ""
    city: str = ""
    province: str = ""
    postal_code: str = ""
    email: str = ""


class AttachmentRef(BaseModel):
    url: str
    label: str = ""
    timestamp: Optional[str] = None


class Attachments(BaseModel):
    photos: List[AttachmentRef] = Field(default_factory=list)
    videos: List[AttachmentRef] = Field(default_factory=list)
    documents: List[AttachmentRef] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Top-level Beanie Document
# ---------------------------------------------------------------------------


class Inspection(Document):
    # Foreign keys (plain string IDs until relations are modelled)
    property_id: Optional[str] = None
    tenant_id: Optional[str] = None
    landlord_id: Optional[str] = None
    lease_id: Optional[str] = None

    inspection_type: InspectionType
    status: InspectionStatus = InspectionStatus.draft

    dates: Dates = Field(default_factory=Dates)
    participants: Participants = Field(default_factory=Participants)

    # RTB-27 sections J–V
    rooms: List[Room] = Field(default_factory=list)

    # RTB-27 section W
    keys_and_controls: List[KeyControl] = Field(default_factory=list)

    # RTB-27 section X
    repairs_start_of_tenancy: List[RepairItem] = Field(default_factory=list)

    # RTB-27 section Z
    damage_end_of_tenancy: List[DamageItem] = Field(default_factory=list)

    # RTB-27 sections Y, 1, 2
    agreements: Agreements = Field(default_factory=Agreements)

    # RTB-27 sections 3 & 4
    signatures: Signatures = Field(default_factory=Signatures)

    # RTB-27 section 5
    forwarding_address: Address = Field(default_factory=Address)

    # RTB-27 section 6
    landlord_end_of_tenancy_address: Address = Field(default_factory=Address)

    attachments: Attachments = Field(default_factory=Attachments)

    version: int = 1
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "inspections"
        use_revision = False
