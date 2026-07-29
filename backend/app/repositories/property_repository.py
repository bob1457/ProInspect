from app.models.property import Property
from app.repositories.base import BaseRepository


class PropertyRepository(BaseRepository[Property]):
    def __init__(self) -> None:
        super().__init__(Property)


property_repo = PropertyRepository()
