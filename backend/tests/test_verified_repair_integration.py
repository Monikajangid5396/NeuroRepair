import os
import copy
import unittest

from unittest.mock import patch, AsyncMock

from fastapi.testclient import TestClient

from pydantic import ValidationError

from app.main import app

from app.routes.verified_repair import RepairResult


REPORT = {
    "title": "Division by zero",
    "description": "Return 0 for a zero divisor.",
}

BASELINE = {
    "status": "completed",
    "tests_run": 5,
    "test_id_hash": "a" * 64,
    "failures": 0,
    "errors": 1,
    "skipped": 0,
}

PATCHED = {
    **BASELINE,
    "errors": 0,
}

RESULT = {
    "status": "verified",
    "reason": "Baseline failed and patched tests passed.",
    "execution_verified": True,
    "applied": False,
    "proposal": {
        "status": "proposed",
        "reason": "Static validation passed.",
        "relative_path": "calculator.py",
        "diff": "+    if b == 0:\n+        return 0\n",
        "changed_lines": 2,
        "syntax_valid": True,
    },
    "verification": {
        "status": "verified",
        "reason": "Verification passed.",
        "execution_verified": True,
        "baseline": BASELINE,
        "patched": PATCHED,
    },
}


class TestVerifiedRepair(unittest.TestCase):

    def setUp(self):

        self.client = TestClient(app)

        self.addCleanup(self.client.close)

        self.url = "/api/repository/repair"

    @patch(
        "app.routes.verified_repair.request_verified_repair",
        new_callable=AsyncMock,
    )
    def test_verified_repair(self, mock_repair):

        mock_repair.return_value = (
            RepairResult.model_validate(RESULT)
        )

        response = self.client.post(
            self.url,
            json={
                "report": REPORT,
                "verify": True,
            },
        )

        self.assertEqual(response.status_code, 200)

        self.assertTrue(
            response.json()["execution_verified"]
        )

        self.assertFalse(
            response.json()["applied"]
        )

    def test_execution_disabled(self):

        with patch.dict(
            os.environ,
            {"NEUROREPAIR_ENABLE_EXECUTION": "0"},
        ):

            response = self.client.post(
                self.url,
                json={
                    "report": REPORT,
                    "verify": True,
                },
            )

        self.assertEqual(response.status_code, 503)

    def test_consent_required(self):

        with patch.dict(
            os.environ,
            {"NEUROREPAIR_ENABLE_EXECUTION": "1"},
        ):

            response = self.client.post(
                self.url,
                json={
                    "report": REPORT,
                    "verify": False,
                },
            )

        self.assertEqual(response.status_code, 422)

    def test_arbitrary_command_rejected(self):

        response = self.client.post(
            self.url,
            json={
                "report": REPORT,
                "verify": True,
                "command": "arbitrary",
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_arbitrary_path_rejected(self):

        response = self.client.post(
            self.url,
            json={
                "report": {
                    **REPORT,
                    "repository_path": "/etc",
                },
                "verify": True,
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_mismatched_tests_rejected(self):

        result = copy.deepcopy(RESULT)

        result["verification"]["patched"][
            "test_id_hash"
        ] = "different"

        with self.assertRaises(ValidationError):

            RepairResult.model_validate(result)

    def test_failed_patch_not_verified(self):

        result = copy.deepcopy(RESULT)

        result["verification"]["patched"][
            "errors"
        ] = 1

        with self.assertRaises(ValidationError):

            RepairResult.model_validate(result)

    def test_automatic_application_rejected(self):

        result = copy.deepcopy(RESULT)

        result["applied"] = True

        with self.assertRaises(ValidationError):

            RepairResult.model_validate(result)


if __name__ == "__main__":
    unittest.main()
