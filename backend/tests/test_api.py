from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_root_endpoint():
    response = client.get("/")

    assert response.status_code == 200
    assert response.json() == {
        "message": "Welcome to NeuroRepair Backend!",
        "status": "running",
    }


def test_health_endpoint():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "healthy",
        "service": "NeuroRepair API",
    }


def test_cors_allows_frontend_origin():
    response = client.options(
        "/health",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"
# ==========================================
# AGENTIC AI API TESTS
# ==========================================

import pytest


def test_agent_chat_endpoint(monkeypatch):

    monkeypatch.setenv("NEUROREPAIR_ENABLE_CLOUD", "1")

    async def mock_run_agent(message):
        return "Python syntax is valid."

    monkeypatch.setattr(
        "app.routes.chat.run_agent",
        mock_run_agent
    )

    response = client.post(
        "/api/agent/chat",
        headers={"X-NeuroRepair-Cloud": "1"},
        json={
            "message": "Check my Python code"
        }
    )

    assert response.status_code == 200
    assert response.json()["status"] == "success"
    assert response.json()["reply"] == "Python syntax is valid."


def test_agent_chat_rejects_empty_message(monkeypatch):

    monkeypatch.setenv("NEUROREPAIR_ENABLE_CLOUD", "1")

    response = client.post(
        "/api/agent/chat",
        headers={"X-NeuroRepair-Cloud": "1"},
        json={
            "message": ""
        }
    )

    assert response.status_code == 422
