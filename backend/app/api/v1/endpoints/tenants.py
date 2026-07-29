from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user, require_db
from app.schemas.tenant import TenantCreate, TenantRead
from app.services.entity_services import tenant_service

router = APIRouter(
    prefix="/tenants",
    tags=["tenants"],
    dependencies=[Depends(require_db)],
)


def _to_read(doc) -> TenantRead:
    data = doc.model_dump()
    data["id"] = str(doc.id)
    return TenantRead(**data)


@router.post("/", response_model=TenantRead, status_code=status.HTTP_201_CREATED)
async def create_tenant(payload: TenantCreate, _user=Depends(get_current_user)):
    doc = await tenant_service.create(payload.model_dump())
    return _to_read(doc)


@router.get("/", response_model=List[TenantRead])
async def list_tenants(skip: int = 0, limit: int = 50, _user=Depends(get_current_user)):
    docs = await tenant_service.list(skip=skip, limit=limit)
    return [_to_read(d) for d in docs]


@router.get("/{tenant_id}", response_model=TenantRead)
async def get_tenant(tenant_id: str, _user=Depends(get_current_user)):
    doc = await tenant_service.get(tenant_id)
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tenant not found")
    return _to_read(doc)
