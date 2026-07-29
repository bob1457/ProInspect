from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user, require_db
from app.schemas.landlord import LandlordCreate, LandlordRead
from app.services.entity_services import landlord_service

router = APIRouter(
    prefix="/landlords",
    tags=["landlords"],
    dependencies=[Depends(require_db)],
)


def _to_read(doc) -> LandlordRead:
    data = doc.model_dump()
    data["id"] = str(doc.id)
    return LandlordRead(**data)


@router.post("/", response_model=LandlordRead, status_code=status.HTTP_201_CREATED)
async def create_landlord(payload: LandlordCreate, _user=Depends(get_current_user)):
    doc = await landlord_service.create(payload.model_dump())
    return _to_read(doc)


@router.get("/", response_model=List[LandlordRead])
async def list_landlords(skip: int = 0, limit: int = 50, _user=Depends(get_current_user)):
    docs = await landlord_service.list(skip=skip, limit=limit)
    return [_to_read(d) for d in docs]


@router.get("/{landlord_id}", response_model=LandlordRead)
async def get_landlord(landlord_id: str, _user=Depends(get_current_user)):
    doc = await landlord_service.get(landlord_id)
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Landlord not found")
    return _to_read(doc)
