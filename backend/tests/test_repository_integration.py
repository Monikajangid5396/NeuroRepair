import json
import os
import unittest

from unittest.mock import AsyncMock, patch

import httpx

from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.main import app

from app.routes.repositories import (
    RepositoryAnalysisResult,
    analyze_configured_repository,
)


SAMPLE = {
    "answer": "Health returns status ok. [E1]",
    "evidence": [
        {
            "evidence_id": "E1",
            "relative_path": "health.py",
            "start_line": 1,
            "end_line": 2,
            "reason": "Relevant function.",
        }
    ],
    "cited_evidence_ids": ["E1"],
    "context_bytes": 100,
    "selected_context_budget": 500,
    "metrics": None,
}


class TestRepositoryAdapter(
    unittest.IsolatedAsyncioTestCase
):

    async def test_successful_analysis(self):

        def handler(request):

            self.assertEqual(
                request.url.path,
                "/api/repository/analyze",
            )

            self.assertEqual(
                request.headers["X-NeuroRepair-Lab-Token"],
                "test-token",
            )

            self.assertEqual(
                json.loads(request.content),
                {"question": "Explain health"},
            )

            return httpx.Response(200, json=SAMPLE)

        with patch.dict(
            os.environ,
            {"NEUROREPAIR_LAB_TOKEN": "test-token"},
        ):

            result = await analyze_configured_repository(
                "Explain health",
                transport=httpx.MockTransport(handler),
            )

        self.assertEqual(
            result.evidence[0].relative_path,
            "health.py",
        )

        self.assertEqual(
            result.cited_evidence_ids,
            ["E1"],
        )

    async def test_engine_unavailable(self):

        def handler(request):

            raise httpx.ConnectError(
                "Unavailable",
                request=request,
            )

        with patch.dict(
            os.environ,
            {"NEUROREPAIR_LAB_TOKEN": "test-token"},
        ):

            with self.assertRaises(HTTPException) as error:

                await analyze_configured_repository(
                    "Explain health",
                    transport=httpx.MockTransport(handler),
                )

        self.assertEqual(
            error.exception.status_code,
            503,
        )


class TestRepositoryRoute(unittest.TestCase):

    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def test_successful_route(self):

        result = RepositoryAnalysisResult.model_validate(
            SAMPLE
        )

        with patch(
            "app.routes.repositories.analyze_configured_repository",
            new=AsyncMock(return_value=result),
        ):

            response = self.client.post(
                "/api/repository/analyze",
                json={"question": "Explain health"},
            )

        self.assertEqual(response.status_code, 200)

        self.assertEqual(
            response.json()["answer"],
            SAMPLE["answer"],
        )

        self.assertEqual(
            response.headers.get("Cache-Control"),
            "no-store",
        )

    def test_arbitrary_path_rejected(self):

        response = self.client.post(
            "/api/repository/analyze",
            json={
                "question": "Explain health",
                "repository_path": "/etc",
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_empty_question_rejected(self):

        response = self.client.post(
            "/api/repository/analyze",
            json={"question": "   "},
        )

        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
