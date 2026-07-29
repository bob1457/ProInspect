"""Tests for GET /api/v1/health."""

import pytest


@pytest.mark.asyncio
async def test_health_ok(client):
    response = await client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "database" in body


@pytest.mark.asyncio
async def test_health_disconnected_state(client):
    """Temporarily set connected=False and confirm the response changes."""
    from app.db.mongodb import mongo

    original = mongo.connected
    try:
        mongo.connected = False
        response = await client.get("/api/v1/health")
        assert response.status_code == 200
        assert response.json()["database"] == "disconnected"
    finally:
        mongo.connected = original
