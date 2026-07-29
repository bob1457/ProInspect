from app.models.inspection import Inspection
from app.repositories.base import BaseRepository


class InspectionRepository(BaseRepository[Inspection]):
    def __init__(self) -> None:
        super().__init__(Inspection)

    async def list_by_property(self, property_id: str) -> list[Inspection]:
        return await Inspection.find(Inspection.property_id == property_id).to_list()

    async def list_by_tenant(self, tenant_id: str) -> list[Inspection]:
        return await Inspection.find(Inspection.tenant_id == tenant_id).to_list()


inspection_repo = InspectionRepository()
