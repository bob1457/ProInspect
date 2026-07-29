"""
FastAPI dependencies shared across routers.
"""

from __future__ import annotations

from typing import Any, Dict

from fastapi import Depends, HTTPException, status

from app.db.mongodb import mongo


# ---------------------------------------------------------------------------
# Auth stub
# TODO: Replace with real JWT verification (e.g. python-jose / authlib).
#       For now returns a static placeholder user so all endpoints are
#       reachable without a token during development.
# ---------------------------------------------------------------------------

async def get_current_user() -> Dict[str, Any]:
    """
    Stub auth dependency.  Always returns a dev placeholder user.
    Replace body with real JWT decode + DB lookup when auth is implemented.
    """
    return {"id": "dev-user", "role": "inspector"}


CurrentUser = Depends(get_current_user)


# ---------------------------------------------------------------------------
# DB guard
# ---------------------------------------------------------------------------

async def require_db() -> None:
    """
    Raises HTTP 503 when MongoDB is not connected.
    Inject as a dependency on any route that needs the database.
    """
    if not mongo.connected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable — please try again later.",
        )
