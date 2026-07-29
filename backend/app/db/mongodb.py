"""
MongoDB connection manager with graceful degradation.

If MongoDB is unreachable on startup the app continues to run and serves
a 'disconnected' status on /health.  All data endpoints fail with 503.
This mirrors the graceful-fallback pattern used by getGeminiClient() in server.ts.
"""

from __future__ import annotations

import logging
from typing import List, Type

import motor.motor_asyncio
from beanie import Document, init_beanie

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class MongoDB:
    def __init__(self) -> None:
        self._client: motor.motor_asyncio.AsyncIOMotorClient | None = None
        self.connected: bool = False

    async def connect(self) -> None:
        settings = get_settings()
        try:
            self._client = motor.motor_asyncio.AsyncIOMotorClient(
                settings.mongodb_url,
                serverSelectionTimeoutMS=3000,  # fail fast — don't block startup
            )
            # Force a round-trip to confirm the server is reachable
            await self._client.admin.command("ping")

            document_models = self._get_document_models()
            await init_beanie(
                database=self._client[settings.mongodb_db_name],
                document_models=document_models,
            )
            self.connected = True
            logger.info("MongoDB connected to '%s'.", settings.mongodb_db_name)
        except Exception as exc:
            self.connected = False
            logger.warning(
                "MongoDB unavailable — running in degraded mode. "
                "Data endpoints will return 503 until the database is reachable. "
                "Reason: %s",
                exc,
            )

    async def disconnect(self) -> None:
        if self._client is not None:
            self._client.close()
            self.connected = False
            logger.info("MongoDB connection closed.")

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _get_document_models() -> List[Type[Document]]:
        # Import here to avoid circular imports at module load time
        from app.models.inspection import Inspection
        from app.models.landlord import Landlord
        from app.models.lease import Lease
        from app.models.property import Property
        from app.models.tenant import Tenant

        return [Inspection, Property, Tenant, Landlord, Lease]


# Singleton shared across the application
mongo = MongoDB()
