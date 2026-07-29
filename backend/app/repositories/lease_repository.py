from app.models.lease import Lease
from app.repositories.base import BaseRepository


class LeaseRepository(BaseRepository[Lease]):
    def __init__(self) -> None:
        super().__init__(Lease)


lease_repo = LeaseRepository()
