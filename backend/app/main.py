from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.db.mongodb import mongo

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup → yield → shutdown lifecycle hook."""
    await mongo.connect()
    yield
    await mongo.disconnect()


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title="ProInspect API",
        description="RTB-27 Condition Inspection Report backend",
        version="0.1.0",
        lifespan=lifespan,
    )

    # CORS — allow the Vite frontend dev server (and any other configured origins)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Mount API router
    from app.api.v1.router import api_router  # noqa: PLC0415
    app.include_router(api_router)

    return app


app = create_app()
