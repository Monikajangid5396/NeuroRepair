import os
import unittest

from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from app.main import app

from app.routes.localization import (
    LocalizationRequest,
    LocalizationResult,
    request_localization,
)


REPORT = {
    "title": "Division error",
    "description": "Crash in divide function",
    "traceback": (
        '  File "calculator.py", line 2, in divide\n'
        'ZeroDivisionError: division by zero'
    ),
    "explain": False,
}


RESULT = {
    "files": [
        {
            "relative_path": "calculator.py",
            "score": 17.0,
            "reasons": ["stack_trace_match"],
        }
    ],
    "functions": [
        {
            "relative_path": "calculator.py",
            "qualified_name": "divide",
            "start_line": 1,
            "end_line": 2,
            "score": 15.0,
            "reasons": ["stack_trace_line_match"],
        }
    ],
    "explanation": None,
    "history": [],
    "diagnosis_verified": False,
}


class TestLocalizationRoute(unittest.TestCase):

    def setUp(self):

        self.client = TestClient(app)
        self.addCleanup(self.client.close)

        self.url = "/api/repository/localize"

    @patch(
        "app.routes.localization.request_localization",
        new_callable=AsyncMock,
    )
    def test_successful_localization(self, mock_request):

        mock_request.return_value = (
            LocalizationResult.model_validate(RESULT)
        )

        response = self.client.post(
            self.url,
            json=REPORT,
        )

        self.assertEqual(response.status_code, 200)

        result = response.json()

        self.assertEqual(
            result["functions"][0]["qualified_name"],
            "divide",
        )

        self.assertFalse(
            result["diagnosis_verified"]
        )

    def test_arbitrary_path_rejected(self):

        response = self.client.post(
            self.url,
            json={
                **REPORT,
                "repository_path": "/etc",
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_blank_description_rejected(self):

        response = self.client.post(
            self.url,
            json={
                **REPORT,
                "description": "   ",
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_unsupported_language_rejected(self):

        response = self.client.post(
            self.url,
            json={
                **REPORT,
                "language": "java",
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_missing_local_configuration(self):

        with patch.dict(
            os.environ,
            {"NEUROREPAIR_LAB_TOKEN": ""},
        ):

            response = self.client.post(
                self.url,
                json=REPORT,
            )

        self.assertEqual(response.status_code, 503)


if __name__ == "__main__":
    unittest.main()
