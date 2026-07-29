from app.models.landlord import Landlord
from app.repositories.base import BaseRepository


class LandlordRepository(BaseRepository[Landlord]):
    def __init__(self) -> None:
        super().__init__(Landlord)


landlord_repo = LandlordRepository()
