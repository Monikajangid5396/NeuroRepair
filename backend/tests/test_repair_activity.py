"""Repair activity tracking and API contract tests."""

import re
import pytest

from fastapi import HTTPException
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient

from app.main import app
from app.routes import projects

from app.services.repair_activity import (
    RepairActivityStore,
    ActivityLimitError,
)

REPO = "a" * 32
OTHER = "b" * 32
BASE = "/api/projects"

HEADERS = {
    "X-NeuroRepair-Lab-Token": "activity-test-token",
}


@pytest.fixture
def store():
    return RepairActivityStore(capacity=8)


@pytest.fixture
def client(monkeypatch, store):

    monkeypatch.setenv(
        "NEUROREPAIR_LAB_TOKEN",
        "activity-test-token",
    )

    monkeypatch.setattr(
        projects,
        "repair_activity_store",
        store,
    )

    with TestClient(app) as client:
        yield client


def test_running_activity(store):

    request_id = store.start(REPO, "localize")

    assert re.fullmatch(r"[0-9a-f]{32}", request_id)

    records = store.list_project(REPO)

    assert len(records) == 1
    assert records[0]["status"] == "running"
    assert records[0]["request_id"] == request_id
    assert records[0]["finished_at"] is None


def test_completed_activity(store):

    request_id = store.start(REPO, "localize")

    store.finish(request_id, "completed", 200)

    record = store.list_project(REPO)[0]

    assert record["status"] == "completed"
    assert record["http_status"] == 200
    assert record["finished_at"] is not None


def test_failed_activity(store):

    request_id = store.start(REPO, "localize")

    store.finish(request_id, "failed", 503)

    record = store.list_project(REPO)[0]

    assert record["status"] == "failed"
    assert record["http_status"] == 503


def test_cancelled_activity(store):

    request_id = store.start(REPO, "localize")

    store.finish(request_id, "cancelled")

    record = store.list_project(REPO)[0]

    assert record["status"] == "cancelled"
    assert record["http_status"] is None


def test_repository_isolation(store):

    store.start(REPO, "localize")
    store.start(OTHER, "propose-patch")

    assert len(store.list_project(REPO)) == 1
    assert len(store.list_project(OTHER)) == 1

    assert store.list_project(REPO)[0][
        "repository_id"
    ] == REPO


def test_capacity_limit():

    store = RepairActivityStore(capacity=1)

    store.start(REPO, "localize")

    with pytest.raises(ActivityLimitError):
        store.start(REPO, "propose-patch")


def test_completed_activity_eviction():

    store = RepairActivityStore(capacity=1)

    first = store.start(REPO, "localize")

    store.finish(first, "completed", 200)

    second = store.start(OTHER, "localize")

    assert first != second
    assert store.list_project(REPO) == []
    assert len(store.list_project(OTHER)) == 1


def test_unique_request_ids(store):

    first = store.start(REPO, "localize")
    second = store.start(REPO, "localize")

    assert first != second


def test_unauthorized_activity_history(client):

    response = client.get(f"{BASE}/{REPO}/activity")

    assert response.status_code == 401


def test_empty_activity_history(client):

    response = client.get(
        f"{BASE}/{REPO}/activity",
        headers=HEADERS,
    )

    assert response.status_code == 200
    assert response.json()["activity"] == []
    assert response.json()["storage_mode"] == "session"


@pytest.mark.parametrize("operation", [
    "localize",
    "propose-patch",
    "verify-behavior",
    "adaptive-repair",
])
def test_successful_api_tracking(
    client, store, monkeypatch, operation
):

    async def fake_forward(*args, **kwargs):
        return JSONResponse({"status": "test-response"})

    monkeypatch.setattr(
        projects,
        "forward_project_request",
        fake_forward,
    )

    response = client.post(
        f"{BASE}/{REPO}/{operation}",
        headers=HEADERS,
        json={},
    )

    assert response.status_code == 200

    request_id = response.headers[
        "X-NeuroRepair-Request-Id"
    ]

    records = store.list_project(REPO)

    assert len(records) == 1
    assert records[0]["request_id"] == request_id
    assert records[0]["operation"] == operation
    assert records[0]["status"] == "completed"


def test_failed_api_tracking(
    client, store, monkeypatch
):

    async def fake_forward(*args, **kwargs):
        raise HTTPException(503, "Test failure")

    monkeypatch.setattr(
        projects,
        "forward_project_request",
        fake_forward,
    )

    response = client.post(
        f"{BASE}/{REPO}/localize",
        headers=HEADERS,
        json={},
    )

    assert response.status_code == 503

    record = store.list_project(REPO)[0]

    assert record["status"] == "failed"
    assert record["http_status"] == 503

    assert response.headers[
        "X-NeuroRepair-Request-Id"
    ] == record["request_id"]


def test_unauthorized_request_not_recorded(client, store):

    response = client.post(
        f"{BASE}/{REPO}/localize",
        json={},
    )

    assert response.status_code == 401
    assert store.list_project(REPO) == []


def test_activity_limit_validation(client):

    response = client.get(
        f"{BASE}/{REPO}/activity?limit=101",
        headers=HEADERS,
    )

    assert response.status_code == 422


def test_invalid_repository_id(client):

    response = client.get(
        f"{BASE}/invalid/activity",
        headers=HEADERS,
    )

    assert response.status_code == 404
