"""Minimal placeholder services for Property, Tenant, Landlord, Lease."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.models.landlord import Landlord
from app.models.lease import Lease
from app.models.property import Property
from app.models.tenant import Tenant
from app.repositories.landlord_repository import landlord_repo
from app.repositories.lease_repository import lease_repo
from app.repositories.property_repository import property_repo
from app.repositories.tenant_repository import tenant_repo


class PropertyService:
    async def create(self, data: Dict[str, Any]) -> Property:
        return await property_repo.create(data)

    async def get(self, doc_id: str) -> Optional[Property]:
        return await property_repo.get(doc_id)

    async def list(self, skip: int = 0, limit: int = 50) -> List[Property]:
        return await property_repo.list(skip=skip, limit=limit)


class TenantService:
    async def create(self, data: Dict[str, Any]) -> Tenant:
        return await tenant_repo.create(data)

    async def get(self, doc_id: str) -> Optional[Tenant]:
        return await tenant_repo.get(doc_id)

    async def list(self, skip: int = 0, limit: int = 50) -> List[Tenant]:
        return await tenant_repo.list(skip=skip, limit=limit)


class LandlordService:
    async def create(self, data: Dict[str, Any]) -> Landlord:
        return await landlord_repo.create(data)

    async def get(self, doc_id: str) -> Optional[Landlord]:
        return await landlord_repo.get(doc_id)

    async def list(self, skip: int = 0, limit: int = 50) -> List[Landlord]:
        return await landlord_repo.list(skip=skip, limit=limit)


class LeaseService:
    async def create(self, data: Dict[str, Any]) -> Lease:
        return await lease_repo.create(data)

    async def get(self, doc_id: str) -> Optional[Lease]:
        return await lease_repo.get(doc_id)

    async def list(self, skip: int = 0, limit: int = 50) -> List[Lease]:
        return await lease_repo.list(skip=skip, limit=limit)


property_service = PropertyService()
tenant_service = TenantService()
landlord_service = LandlordService()
lease_service = LeaseService()
