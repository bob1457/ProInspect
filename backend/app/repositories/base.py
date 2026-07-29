"""
Generic async repository backed by Beanie Documents.

Provides create / get / list / update / delete operations parameterised
over any Beanie Document subclass.  Concrete repositories extend this
and may add domain-specific finders.
"""

from __future__ import annotations

from typing import Any, Dict, Generic, List, Optional, Type, TypeVar

from beanie import Document

DocT = TypeVar("DocT", bound=Document)


class BaseRepository(Generic[DocT]):
    def __init__(self, model: Type[DocT]) -> None:
        self._model = model

    async def create(self, data: Dict[str, Any]) -> DocT:
        doc = self._model(**data)
        await doc.insert()
        return doc

    async def get(self, doc_id: str) -> Optional[DocT]:
        from beanie import PydanticObjectId  # noqa: PLC0415
        try:
            oid = PydanticObjectId(doc_id)
        except Exception:
            return None
        return await self._model.get(oid)

    async def list(self, skip: int = 0, limit: int = 50) -> List[DocT]:
        return await self._model.find_all().skip(skip).limit(limit).to_list()

    async def update(self, doc_id: str, data: Dict[str, Any]) -> Optional[DocT]:
        doc = await self.get(doc_id)
        if doc is None:
            return None
        await doc.set(data)
        return doc

    async def delete(self, doc_id: str) -> bool:
        doc = await self.get(doc_id)
        if doc is None:
            return False
        await doc.delete()
        return True
