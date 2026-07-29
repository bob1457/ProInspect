"""
Inspection CRUD endpoints.

All routes (except listing) are guarded by require_db so they fail with
a clean 503 when MongoDB is not yet available.
"""

from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user, require_db
from app.schemas.inspection import (
    InspectionCreate,
    InspectionRead,
    InspectionUpdate,
    StatusUpdate,
)
from app.services.inspection_service import inspection_service

router = APIRouter(
    prefix="/inspections",
    tags=["inspections"],
    dependencies=[Depends(require_db)],
)


def _to_read(doc) -> InspectionRead:
    data = doc.model_dump()
    data["id"] = str(doc.id)
    return InspectionRead(**data)


@router.post("/", response_model=InspectionRead, status_code=status.HTTP_201_CREATED)
async def create_inspection(
    payload: InspectionCreate,
    _user=Depends(get_current_user),
):
    doc = await inspection_service.create(payload.model_dump())
    return _to_read(doc)


@router.get("/", response_model=List[InspectionRead])
async def list_inspections(
    skip: int = 0,
    limit: int = 50,
    _user=Depends(get_current_user),
):
    docs = await inspection_service.list(skip=skip, limit=limit)
    return [_to_read(d) for d in docs]


@router.get("/{inspection_id}", response_model=InspectionRead)
async def get_inspection(
    inspection_id: str,
    _user=Depends(get_current_user),
):
    doc = await inspection_service.get(inspection_id)
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inspection not found")
    return _to_read(doc)


@router.put("/{inspection_id}", response_model=InspectionRead)
async def update_inspection(
    inspection_id: str,
    payload: InspectionUpdate,
    _user=Depends(get_current_user),
):
    # Only include explicitly-set (non-None) fields in the update dict
    update_data = payload.model_dump(exclude_none=True)
    doc = await inspection_service.update(inspection_id, update_data)
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inspection not found")
    return _to_read(doc)


@router.patch("/{inspection_id}/status", response_model=InspectionRead)
async def update_status(
    inspection_id: str,
    payload: StatusUpdate,
    _user=Depends(get_current_user),
):
    doc = await inspection_service.update_status(inspection_id, payload.status)
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inspection not found")
    return _to_read(doc)


@router.delete("/{inspection_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_inspection(
    inspection_id: str,
    _user=Depends(get_current_user),
):
    deleted = await inspection_service.delete(inspection_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inspection not found")
