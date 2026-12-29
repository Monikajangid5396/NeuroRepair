import os
import unittest

from unittest.mock import AsyncMock, patch

import httpx

from fastapi.testclient import TestClient

from app.main import app

from app.routes.patches import (
    PatchRequest,
    PatchResult,
    request_patch,
)


REPORT = {
    "title": "Division by zero",
    "description": (
        "Return 0 when the divisor is zero."
    ),
}


RESULT = {
    "status": "proposed",
    "reason": "Static patch checks passed.",
    "relative_path": "calculator.py",
    "source_sha256": "a" * 64,
    "symbol_id": "demo-symbol",
    "body_start_line": 2,
    "body_end_line": 2,
    "diff": (
        "--- a/calculator.py\n"
        "+++ b/calculator.py\n"
        "@@ -1,2 +1,4 @@\n"
        " def divide(a, b):\n"
        "+    if b == 0:\n"
        "+        return 0\n"
        "     return a / b\n"
    ),
    "changed_lines": 2,
    "syntax_valid": True,
    "execution_verified": False,
}


class TestPatchRoute(unittest.TestCase):

    def setUp(self):

        self.client = TestClient(app)
        self.addCleanup(self.client.close)

        self.url = "/api/repository/propose-patch"

    @patch(
        "app.routes.patches.request_patch",
        new_callable=AsyncMock,
    )
    def test_successful_patch(self, mock_request):

        mock_request.return_value = (
            PatchResult.model_validate(RESULT)
        )

        response = self.client.post(
            self.url,
            json=REPORT,
        )

        self.assertEqual(response.status_code, 200)

        result = response.json()

        self.assertEqual(
            result["status"],
            "proposed",
        )

        self.assertFalse(
            result["execution_verified"]
        )

        self.assertIn(
            "+        return 0",
            result["diff"],
        )

    def test_reject_arbitrary_path(self):

        response = self.client.post(
            self.url,
            json={
                **REPORT,
                "repository_path": "/etc",
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_reject_execution_request(self):

        response = self.client.post(
            self.url,
            json={
                **REPORT,
                "execute": True,
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_missing_token(self):

        with patch.dict(
            os.environ,
            {"NEUROREPAIR_LAB_TOKEN": ""},
        ):

            response = self.client.post(
                self.url,
                json=REPORT,
            )

        self.assertEqual(response.status_code, 503)


class TestPatchAdapter(
    unittest.IsolatedAsyncioTestCase
):

    async def test_forward_request(self):

        def handler(request):

            self.assertEqual(
                request.url.path,
                "/api/repository/propose-patch",
            )

            self.assertEqual(
                request.headers["X-NeuroRepair-Lab-Token"],
                "test-only-token",
            )

            return httpx.Response(
                200,
                json=RESULT,
            )

        with patch.dict(
            os.environ,
            {
                "NEUROREPAIR_LAB_TOKEN":
                    "test-only-token"
            },
        ):

            result = await request_patch(
                PatchRequest(**REPORT),
                transport=httpx.MockTransport(handler),
            )

        self.assertTrue(result.syntax_valid)

        self.assertFalse(result.execution_verified)

    async def test_reject_invalid_proposal(self):

        def handler(request):

            return httpx.Response(
                200,
                json={
                    **RESULT,
                    "diff": None,
                },
            )

        from fastapi import HTTPException

        with patch.dict(
            os.environ,
            {
                "NEUROREPAIR_LAB_TOKEN":
                    "test-only-token"
            },
        ):

            with self.assertRaises(
                HTTPException
            ) as error:

                await request_patch(
                    PatchRequest(**REPORT),
                    transport=httpx.MockTransport(handler),
                )

        self.assertEqual(
            error.exception.status_code,
            502,
        )


if __name__ == "__main__":
    unittest.main()
