from __future__ import annotations

from fastapi import APIRouter

from app.db.mongodb import mongo

router = APIRouter(tags=["health"])


@router.get("/health", summary="Health & database status")
async def health() -> dict:
    """
    Always responds 200.  Reports whether MongoDB is reachable.
    Does NOT require the DB guard — safe to call at any time.
    """
    return {
        "status": "ok",
        "database": "connected" if mongo.connected else "disconnected",
    }
