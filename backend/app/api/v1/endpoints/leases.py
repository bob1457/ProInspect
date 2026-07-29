from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user, require_db
from app.schemas.lease import LeaseCreate, LeaseRead
from app.services.entity_services import lease_service

router = APIRouter(
    prefix="/leases",
    tags=["leases"],
    dependencies=[Depends(require_db)],
)


def _to_read(doc) -> LeaseRead:
    data = doc.model_dump()
    data["id"] = str(doc.id)
    return LeaseRead(**data)


@router.post("/", response_model=LeaseRead, status_code=status.HTTP_201_CREATED)
async def create_lease(payload: LeaseCreate, _user=Depends(get_current_user)):
    doc = await lease_service.create(payload.model_dump())
    return _to_read(doc)


@router.get("/", response_model=List[LeaseRead])
async def list_leases(skip: int = 0, limit: int = 50, _user=Depends(get_current_user)):
    docs = await lease_service.list(skip=skip, limit=limit)
    return [_to_read(d) for d in docs]


@router.get("/{lease_id}", response_model=LeaseRead)
async def get_lease(lease_id: str, _user=Depends(get_current_user)):
    doc = await lease_service.get(lease_id)
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lease not found")
    return _to_read(doc)
