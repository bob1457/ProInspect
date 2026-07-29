from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user, require_db
from app.schemas.property import PropertyCreate, PropertyRead
from app.services.entity_services import property_service

router = APIRouter(
    prefix="/properties",
    tags=["properties"],
    dependencies=[Depends(require_db)],
)


def _to_read(doc) -> PropertyRead:
    data = doc.model_dump()
    data["id"] = str(doc.id)
    return PropertyRead(**data)


@router.post("/", response_model=PropertyRead, status_code=status.HTTP_201_CREATED)
async def create_property(payload: PropertyCreate, _user=Depends(get_current_user)):
    doc = await property_service.create(payload.model_dump())
    return _to_read(doc)


@router.get("/", response_model=List[PropertyRead])
async def list_properties(skip: int = 0, limit: int = 50, _user=Depends(get_current_user)):
    docs = await property_service.list(skip=skip, limit=limit)
    return [_to_read(d) for d in docs]


@router.get("/{property_id}", response_model=PropertyRead)
async def get_property(property_id: str, _user=Depends(get_current_user)):
    doc = await property_service.get(property_id)
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Property not found")
    return _to_read(doc)
