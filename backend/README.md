# ProInspect — Python FastAPI Backend

## Overview

Standalone Python 3.11+ service providing a REST API for the ProInspect application.
Implements the full **RTB-27 Condition Inspection Report** data model via FastAPI + Beanie ODM + MongoDB.

The app starts and responds normally even when MongoDB is not yet available; the `/health` endpoint reports `"database": "disconnected"` and all data endpoints return `503` until a database is wired in.

---

## Prerequisites

- Python 3.11+
- MongoDB 7.x (only needed when you want data to actually persist — see Docker section below)

---

## Running locally (without Docker)

```bash
# 1. Navigate to this folder
cd backend

# 2. Create and activate a virtual environment
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

# 3. Install dependencies
pip install -r requirements.txt

# 4. Copy the env template and adjust if needed
cp .env.example .env

# 5. Start the server (app boots even without a running MongoDB)
uvicorn app.main:app --reload --port 8000
```

Visit http://localhost:8000/docs for the interactive Swagger UI.

**Without MongoDB running**, the `/health` endpoint returns:
```json
{"status": "ok", "database": "disconnected"}
```
Data endpoints return `503 Service Unavailable` until the DB is available.

---

## Running with Docker Compose (backend + MongoDB together)

From the **repo root**:

```bash
docker compose up --build
```

This starts:
- `mongo` — MongoDB 7 on port 27017
- `backend` — FastAPI on port 8000

Once up, `/health` returns:
```json
{"status": "ok", "database": "connected"}
```

---

## Running tests (no live DB required)

```bash
cd backend
pytest -v
```

Tests use `mongomock-motor` for an in-memory MongoDB mock — no real DB needed.

---

## API

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health + DB status |
| POST | `/api/v1/inspections` | Create inspection |
| GET | `/api/v1/inspections` | List inspections |
| GET | `/api/v1/inspections/{id}` | Get inspection |
| PUT | `/api/v1/inspections/{id}` | Full update |
| PATCH | `/api/v1/inspections/{id}/status` | Update status |
| DELETE | `/api/v1/inspections/{id}` | Delete inspection |
| POST/GET/GET/{id} | `/api/v1/properties` | Property CRUD (placeholder) |
| POST/GET/GET/{id} | `/api/v1/tenants` | Tenant CRUD (placeholder) |
| POST/GET/GET/{id} | `/api/v1/landlords` | Landlord CRUD (placeholder) |
| POST/GET/GET/{id} | `/api/v1/leases` | Lease CRUD (placeholder) |

Full interactive docs at `http://localhost:8000/docs`.

---

## Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `MONGODB_URL` | `mongodb://localhost:27017` | MongoDB connection string |
| `MONGODB_DB_NAME` | `proinspect` | Database name |
| `APP_ENV` | `development` | Environment name |
| `CORS_ORIGINS` | `http://localhost:3001` | Allowed CORS origins (comma-separated) |
