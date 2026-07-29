"""
Inspection service — business logic layer.

Wraps the repository and enforces cross-cutting concerns:
  - version counter incremented on every update
  - updated_at stamped on every update
  - status-transition guard placeholder (TODO: enforce valid transitions)
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from app.models.common import InspectionStatus
from app.models.inspection import Inspection
from app.repositories.inspection_repository import inspection_repo


class InspectionService:
    async def create(self, data: Dict[str, Any]) -> Inspection:
        return await inspection_repo.create(data)

    async def get(self, doc_id: str) -> Optional[Inspection]:
        return await inspection_repo.get(doc_id)

    async def list(self, skip: int = 0, limit: int = 50) -> List[Inspection]:
        return await inspection_repo.list(skip=skip, limit=limit)

    async def update(self, doc_id: str, data: Dict[str, Any]) -> Optional[Inspection]:
        doc = await inspection_repo.get(doc_id)
        if doc is None:
            return None
        data["version"] = doc.version + 1
        data["updated_at"] = datetime.now(timezone.utc)
        return await inspection_repo.update(doc_id, data)

    async def update_status(
        self, doc_id: str, new_status: InspectionStatus
    ) -> Optional[Inspection]:
        # TODO: enforce valid status transitions (e.g. archived → draft disallowed)
        return await self.update(doc_id, {"status": new_status})

    async def delete(self, doc_id: str) -> bool:
        return await inspection_repo.delete(doc_id)


inspection_service = InspectionService()
