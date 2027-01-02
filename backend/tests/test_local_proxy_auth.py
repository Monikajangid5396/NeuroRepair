"""Local backend authorization and configuration tests."""

import pytest

from fastapi.testclient import TestClient

from app.main import app

from app.core.config import (
    AI_ENGINE_URL,
    get_lab_token,
    cloud_enabled,
    execution_enabled,
)


PROTECTED_ENDPOINTS = [
    "/api/repository/analyze",
    "/api/repository/localize",
    "/api/repository/propose-patch",
    "/api/repository/repair",
]


@pytest.fixture
def client(monkeypatch):

    monkeypatch.setenv(
        "NEUROREPAIR_REQUIRE_LOCAL_PROXY", "1"
    )

    monkeypatch.setenv(
        "NEUROREPAIR_LAB_TOKEN",
        "test-session-token",
    )

    monkeypatch.setenv(
        "NEUROREPAIR_ENABLE_CLOUD", "0"
    )

    monkeypatch.setenv(
        "NEUROREPAIR_ENABLE_EXECUTION", "0"
    )

    with TestClient(app) as test_client:
        yield test_client


@pytest.mark.parametrize(
    "endpoint", PROTECTED_ENDPOINTS
)
def test_missing_token_rejected(client, endpoint):

    response = client.post(endpoint, json={})

    assert response.status_code == 401

    assert response.headers[
        "cache-control"
    ] == "no-store"


@pytest.mark.parametrize(
    "endpoint", PROTECTED_ENDPOINTS
)
def test_wrong_token_rejected(client, endpoint):

    response = client.post(
        endpoint,
        json={},
        headers={
            "X-NeuroRepair-Lab-Token": "incorrect"
        },
    )

    assert response.status_code == 401


@pytest.mark.parametrize(
    "endpoint", PROTECTED_ENDPOINTS
)
def test_valid_token_reaches_validation(
    client,
    endpoint,
):

    response = client.post(
        endpoint,
        json={},
        headers={
            "X-NeuroRepair-Lab-Token":
                "test-session-token"
        },
    )

    # Authorized, but request payload is invalid.
    # No AI engine request should be made.
    assert response.status_code == 422


@pytest.mark.parametrize(
    "endpoint", PROTECTED_ENDPOINTS
)
def test_missing_configuration(
    client,
    monkeypatch,
    endpoint,
):

    monkeypatch.delenv(
        "NEUROREPAIR_LAB_TOKEN",
        raising=False,
    )

    response = client.post(endpoint, json={})

    assert response.status_code == 503


def test_public_health_available(client):

    response = client.get("/health")

    assert response.status_code == 200


def test_token_not_disclosed(client):

    response = client.post(
        "/api/repository/analyze",
        json={},
    )

    assert response.status_code == 401
    assert "test-session-token" not in response.text


def test_token_rotation(client, monkeypatch):

    monkeypatch.setenv(
        "NEUROREPAIR_LAB_TOKEN",
        "rotated-test-token",
    )

    old = client.post(
        "/api/repository/analyze",
        json={},
        headers={
            "X-NeuroRepair-Lab-Token":
                "test-session-token"
        },
    )

    new = client.post(
        "/api/repository/analyze",
        json={},
        headers={
            "X-NeuroRepair-Lab-Token":
                "rotated-test-token"
        },
    )

    assert old.status_code == 401
    assert new.status_code == 422


def test_legacy_standalone_compatibility(
    client,
    monkeypatch,
):

    monkeypatch.setenv(
        "NEUROREPAIR_REQUIRE_LOCAL_PROXY", "0"
    )

    response = client.post(
        "/api/repository/analyze",
        json={},
    )

    assert response.status_code == 422


def test_local_endpoint_fixed(monkeypatch):

    monkeypatch.setenv(
        "AI_ENGINE_URL",
        "https://example.invalid",
    )

    assert AI_ENGINE_URL == (
        "http://127.0.0.1:8001"
    )


def test_lab_token_read_dynamically(monkeypatch):

    monkeypatch.setenv(
        "NEUROREPAIR_LAB_TOKEN", "first"
    )

    assert get_lab_token() == "first"

    monkeypatch.setenv(
        "NEUROREPAIR_LAB_TOKEN", "second"
    )

    assert get_lab_token() == "second"


@pytest.mark.parametrize(
    "value", ["0", "", "true", "yes"]
)
def test_cloud_requires_exact_opt_in(
    monkeypatch,
    value,
):

    monkeypatch.setenv(
        "NEUROREPAIR_ENABLE_CLOUD", value
    )

    assert cloud_enabled() is False


@pytest.mark.parametrize(
    "value", ["0", "", "true", "yes"]
)
def test_execution_requires_exact_opt_in(
    monkeypatch,
    value,
):

    monkeypatch.setenv(
        "NEUROREPAIR_ENABLE_EXECUTION", value
    )

    assert execution_enabled() is False


def test_explicit_feature_enablement(monkeypatch):

    monkeypatch.setenv(
        "NEUROREPAIR_ENABLE_CLOUD", "1"
    )

    monkeypatch.setenv(
        "NEUROREPAIR_ENABLE_EXECUTION", "1"
    )

    assert cloud_enabled() is True
    assert execution_enabled() is True


def test_features_disabled_by_default(monkeypatch):

    monkeypatch.delenv(
        "NEUROREPAIR_ENABLE_CLOUD",
        raising=False,
    )

    monkeypatch.delenv(
        "NEUROREPAIR_ENABLE_EXECUTION",
        raising=False,
    )

    assert cloud_enabled() is False
    assert execution_enabled() is False
