"""
Integration tests for /api/v1/inspections.

Uses the in-memory mongomock-motor fixture from conftest.py.
No real MongoDB required.
"""

from __future__ import annotations

import pytest

SAMPLE_INSPECTION = {
    "inspection_type": "move_in",
    "status": "draft",
    "property_id": "prop_001",
    "tenant_id": "tenant_001",
    "landlord_id": "landlord_001",
    "lease_id": "lease_001",
    "dates": {
        "possession_date": "2026-07-01",
        "move_in_inspection_date": "2026-07-01",
    },
    "rooms": [
        {
            "room_id": "J",
            "name": "Entry",
            "items": [
                {
                    "label": "Walls and Trim",
                    "move_in": {"comment": "Fresh paint", "code": "V", "photos": []},
                    "move_out": {"comment": "", "code": None, "photos": []},
                }
            ],
        }
    ],
    "keys_and_controls": [
        {"type": "building_entrance_key", "issued_start": 2, "returned_end": 0}
    ],
    "repairs_start_of_tenancy": [
        {"description": "Replace broken closet door", "completed": False}
    ],
    "agreements": {
        "tenant_move_in_agree": True,
        "tenant_move_in_disagree_reason": "",
        "deposit_deductions": {"security_deposit": 0, "pet_deposit": 0, "items": []},
    },
}


@pytest.mark.asyncio
async def test_create_inspection(client):
    response = await client.post("/api/v1/inspections/", json=SAMPLE_INSPECTION)
    assert response.status_code == 201
    body = response.json()
    assert body["inspection_type"] == "move_in"
    assert "id" in body
    assert body["version"] == 1


@pytest.mark.asyncio
async def test_get_inspection(client):
    create_resp = await client.post("/api/v1/inspections/", json=SAMPLE_INSPECTION)
    inspection_id = create_resp.json()["id"]

    get_resp = await client.get(f"/api/v1/inspections/{inspection_id}")
    assert get_resp.status_code == 200
    assert get_resp.json()["id"] == inspection_id


@pytest.mark.asyncio
async def test_list_inspections(client):
    response = await client.get("/api/v1/inspections/")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


@pytest.mark.asyncio
async def test_update_inspection(client):
    create_resp = await client.post("/api/v1/inspections/", json=SAMPLE_INSPECTION)
    inspection_id = create_resp.json()["id"]

    update_resp = await client.put(
        f"/api/v1/inspections/{inspection_id}",
        json={"status": "in_progress"},
    )
    assert update_resp.status_code == 200
    body = update_resp.json()
    assert body["status"] == "in_progress"
    assert body["version"] == 2  # version incremented by service layer


@pytest.mark.asyncio
async def test_update_status(client):
    create_resp = await client.post("/api/v1/inspections/", json=SAMPLE_INSPECTION)
    inspection_id = create_resp.json()["id"]

    patch_resp = await client.patch(
        f"/api/v1/inspections/{inspection_id}/status",
        json={"status": "completed"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["status"] == "completed"


@pytest.mark.asyncio
async def test_delete_inspection(client):
    create_resp = await client.post("/api/v1/inspections/", json=SAMPLE_INSPECTION)
    inspection_id = create_resp.json()["id"]

    del_resp = await client.delete(f"/api/v1/inspections/{inspection_id}")
    assert del_resp.status_code == 204

    get_resp = await client.get(f"/api/v1/inspections/{inspection_id}")
    assert get_resp.status_code == 404


@pytest.mark.asyncio
async def test_require_db_returns_503(client):
    """When mongo.connected is False, data endpoints return 503."""
    from app.db.mongodb import mongo

    original = mongo.connected
    try:
        mongo.connected = False
        response = await client.get("/api/v1/inspections/")
        assert response.status_code == 503
    finally:
        mongo.connected = original
