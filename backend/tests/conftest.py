"""
pytest fixtures shared across all tests.

Uses mongomock-motor for an in-memory MongoDB — no real database required.
Tests run fully offline.

Compatibility note: beanie 2.x calls list_collection_names(authorizedCollections=True, nameOnly=True)
which mongomock-motor does not support.  We patch the database method to drop those kwargs before
forwarding, restoring full compatibility without needing a different package version.
"""

from __future__ import annotations

import pytest
from beanie import init_beanie
from httpx import ASGITransport, AsyncClient
from mongomock_motor import AsyncMongoMockClient


def _patch_list_collection_names(db):
    """
    Wrap db.list_collection_names so that keyword args unsupported by mongomock
    (authorizedCollections, nameOnly) are silently dropped before the call.
    """
    original = db.list_collection_names

    async def patched(*args, **kwargs):
        kwargs.pop("authorizedCollections", None)
        kwargs.pop("nameOnly", None)
        return await original(*args, **kwargs)

    db.list_collection_names = patched


@pytest.fixture(scope="session")
def anyio_backend():
    return "asyncio"


@pytest.fixture(scope="session")
async def mock_motor_client():
    """Return a mongomock-motor client shared for the test session."""
    return AsyncMongoMockClient()


@pytest.fixture(scope="session", autouse=True)
async def init_db(mock_motor_client):
    """Initialise Beanie against the in-memory mock database."""
    from app.models.inspection import Inspection
    from app.models.landlord import Landlord
    from app.models.lease import Lease
    from app.models.property import Property
    from app.models.tenant import Tenant

    db = mock_motor_client["proinspect_test"]
    _patch_list_collection_names(db)

    await init_beanie(
        database=db,
        document_models=[Inspection, Property, Tenant, Landlord, Lease],
    )


@pytest.fixture(scope="session")
async def client(init_db):
    """
    HTTPX AsyncClient wired to the FastAPI app.
    We patch mongo.connected = True so require_db() passes in tests.
    The lifespan hook is bypassed (Beanie already initialised by init_db).
    """
    from app.db.mongodb import mongo
    from app.main import app

    # Tell the app the DB is "connected" (mongomock is already initialised above)
    mongo.connected = True

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
