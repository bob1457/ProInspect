from app.models.tenant import Tenant
from app.repositories.base import BaseRepository


class TenantRepository(BaseRepository[Tenant]):
    def __init__(self) -> None:
        super().__init__(Tenant)


tenant_repo = TenantRepository()
