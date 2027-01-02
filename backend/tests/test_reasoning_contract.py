"""Backend reasoning audit response contract tests."""

import copy

import httpx
import pytest

from fastapi.testclient import TestClient

from app.main import app


EVIDENCE = {
    "evidence_id": "E1",
    "relative_path": "calculator.py",
    "start_line": 1,
    "end_line": 2,
    "reason": "symbol",
}

SUPPORTED = {
    "claim": "add(5, 3) = 2",
    "evidence_id": "E1",
    "scope": "original_source",
    "status": "supported",
    "reason": "numeric_match",
    "claimed_value": 2,
    "actual": 2,
}

CONTRADICTED = {
    **SUPPORTED,
    "claim": "add(5, 3) = 8",
    "status": "contradicted",
    "reason": "numeric_mismatch",
    "claimed_value": 8,
}

INCONCLUSIVE = {
    **SUPPORTED,
    "status": "inconclusive",
    "reason": "unsupported_numeric_claim",
    "actual": None,
}

ENDPOINTS = [
    "/api/repository/analyze",
    "/api/repository/localize",
]


def run_request(
    monkeypatch,
    endpoint,
    *,
    checks=None,
    include_audit=True,
    cited=None,
    evidence=None,
):

    monkeypatch.setenv(
        "NEUROREPAIR_LAB_TOKEN",
        "test-only-token",
    )

    explanation = {
        "answer": "Repository diagnosis [E1]",
        "evidence": (
            [copy.deepcopy(EVIDENCE)]
            if evidence is None
            else evidence
        ),
        "cited_evidence_ids": (
            ["E1"] if cited is None else cited
        ),
        "context_bytes": 32,
    }

    if include_audit:
        explanation["numeric_claim_checks"] = checks

    if endpoint.endswith("/analyze"):

        upstream = {
            **explanation,
            "selected_context_budget": 1024,
        }

        request_body = {
            "question": "Explain calculator.py.",
        }

    else:

        upstream = {
            "files": [],
            "functions": [],
            "explanation": explanation,
            "diagnosis_verified": False,
        }

        request_body = {
            "title": "Incorrect addition",
            "description": "Inspect add in calculator.py.",
        }

    requests = []

    def handler(request):

        assert request.url.host == "127.0.0.1"
        assert request.url.port == 8001
        assert request.url.path == endpoint

        assert request.headers[
            "X-NeuroRepair-Lab-Token"
        ] == "test-only-token"

        requests.append(request)

        return httpx.Response(
            200,
            json=upstream,
        )

    real_client = httpx.AsyncClient

    def mock_client(*args, **kwargs):

        kwargs["transport"] = httpx.MockTransport(
            handler
        )

        return real_client(*args, **kwargs)

    monkeypatch.setattr(
        httpx,
        "AsyncClient",
        mock_client,
    )

    with TestClient(app) as client:

        response = client.post(
            endpoint,
            json=request_body,
        )

    assert len(requests) == 1

    return response


def get_audit_response(response, endpoint):

    data = response.json()

    if endpoint.endswith("/localize"):
        return data["explanation"]

    return data


@pytest.mark.parametrize("endpoint", ENDPOINTS)
@pytest.mark.parametrize(
    "claim",
    [SUPPORTED, CONTRADICTED, INCONCLUSIVE],
)
def test_valid_claim_preserved(
    monkeypatch,
    endpoint,
    claim,
):

    response = run_request(
        monkeypatch,
        endpoint,
        checks=[claim],
    )

    assert response.status_code == 200

    data = get_audit_response(response, endpoint)

    assert data["numeric_claim_checks"] == [claim]


@pytest.mark.parametrize("endpoint", ENDPOINTS)
def test_missing_audit_preserved(
    monkeypatch,
    endpoint,
):

    response = run_request(
        monkeypatch,
        endpoint,
        include_audit=False,
    )

    assert response.status_code == 200

    assert "numeric_claim_checks" not in (
        get_audit_response(response, endpoint)
    )


@pytest.mark.parametrize("endpoint", ENDPOINTS)
def test_empty_audit_preserved(
    monkeypatch,
    endpoint,
):

    response = run_request(
        monkeypatch,
        endpoint,
        checks=[],
    )

    assert response.status_code == 200

    assert get_audit_response(
        response, endpoint
    )["numeric_claim_checks"] == []


@pytest.mark.parametrize("endpoint", ENDPOINTS)
@pytest.mark.parametrize(
    "checks",
    [
        None,
        [{**SUPPORTED, "evidence_id": "E999"}],
        [SUPPORTED, SUPPORTED],
        [{**SUPPORTED, "actual": 8}],
        [{**SUPPORTED, "actual": True}],
        [{**SUPPORTED, "actual": 10 ** 15}],
        [{**SUPPORTED, "scope": "unknown"}],
        [{**SUPPORTED, "reason": "numeric_mismatch"}],
        [{**CONTRADICTED, "actual": 8}],
        [{**INCONCLUSIVE, "actual": 2}],
        [SUPPORTED] * 17,
    ],
)
def test_invalid_audit_rejected(
    monkeypatch,
    endpoint,
    checks,
):

    response = run_request(
        monkeypatch,
        endpoint,
        checks=checks,
    )

    assert response.status_code == 502


@pytest.mark.parametrize("endpoint", ENDPOINTS)
def test_uncited_claim_rejected(
    monkeypatch,
    endpoint,
):

    response = run_request(
        monkeypatch,
        endpoint,
        checks=[SUPPORTED],
        cited=[],
    )

    assert response.status_code == 502


@pytest.mark.parametrize("endpoint", ENDPOINTS)
def test_missing_source_evidence_rejected(
    monkeypatch,
    endpoint,
):

    response = run_request(
        monkeypatch,
        endpoint,
        checks=[SUPPORTED],
        evidence=[],
    )

    assert response.status_code == 502
