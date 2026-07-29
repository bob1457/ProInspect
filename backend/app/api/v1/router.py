from fastapi import APIRouter

from app.api.v1.endpoints import (
    health,
    inspections,
    landlords,
    leases,
    properties,
    tenants,
)

api_router = APIRouter(prefix="/api/v1")

# Health (no DB guard — always available)
api_router.include_router(health.router)

# Entity routers (all guarded by require_db)
api_router.include_router(inspections.router)
api_router.include_router(properties.router)
api_router.include_router(tenants.router)
api_router.include_router(landlords.router)
api_router.include_router(leases.router)
