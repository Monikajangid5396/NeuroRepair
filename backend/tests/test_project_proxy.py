import asyncio

from unittest.mock import AsyncMock, patch

import httpx

from fastapi import FastAPI, Response
from fastapi.testclient import TestClient

from app.routes.projects import (
    router,
    forward_project_request,
)


PROJECT_ID = "a" * 32
ENDPOINT = f"/api/projects/{PROJECT_ID}/analyze"


def make_client():
    app = FastAPI()
    app.include_router(router)
    return TestClient(app)


def test_missing_token_rejected():

    with patch.dict(
        "os.environ",
        {"NEUROREPAIR_LAB_TOKEN": "test-token"},
    ):
        with make_client() as client:
            response = client.post(
                ENDPOINT,
                json={"question": "Explain code"},
            )

    assert response.status_code == 401


def test_invalid_repository_id_rejected():

    with patch.dict(
        "os.environ",
        {"NEUROREPAIR_LAB_TOKEN": "test-token"},
    ):
        with make_client() as client:
            response = client.post(
                "/api/projects/not-valid/analyze",
                json={"question": "Explain code"},
                headers={
                    "X-NeuroRepair-Lab-Token": "test-token"
                },
            )

    assert response.status_code == 404


def test_exact_project_forwarded():

    body = b'{"question":"Explain code"}'

    upstream = AsyncMock(
        return_value=Response(
            content="{}",
            media_type="application/json",
        )
    )

    with patch.dict(
        "os.environ",
        {"NEUROREPAIR_LAB_TOKEN": "test-token"},
    ):
        with patch(
            "app.routes.projects.forward_project_request",
            upstream,
        ):
            with make_client() as client:

                response = client.post(
                    ENDPOINT,
                    content=body,
                    headers={
                        "Content-Type": "application/json",
                        "X-NeuroRepair-Lab-Token": "test-token",
                    },
                )

    assert response.status_code == 200

    upstream.assert_awaited_once_with(
        "POST",
        f"/api/repository/projects/{PROJECT_ID}/analyze",
        "test-token",
        body,
    )


def test_oversized_question_rejected():

    with patch.dict(
        "os.environ",
        {"NEUROREPAIR_LAB_TOKEN": "test-token"},
    ):
        with make_client() as client:

            response = client.post(
                ENDPOINT,
                json={"question": "x" * 9000},
                headers={
                    "X-NeuroRepair-Lab-Token": "test-token"
                },
            )

    assert response.status_code == 413


def test_upstream_is_fixed_local_engine():

    def handler(request):

        assert request.url.host == "127.0.0.1"
        assert request.url.port == 8001

        assert request.headers[
            "X-NeuroRepair-Lab-Token"
        ] == "test-token"

        return httpx.Response(200, json={"answer": "OK"})

    response = asyncio.run(
        forward_project_request(
            "POST",
            f"/api/repository/projects/{PROJECT_ID}/analyze",
            "test-token",
            b'{"question":"Explain code"}',
            transport=httpx.MockTransport(handler),
        )
    )

    assert response.status_code == 200
    assert response.headers["Cache-Control"] == "no-store"
