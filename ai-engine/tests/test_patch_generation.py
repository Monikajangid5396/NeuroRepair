import os
import json
import tempfile
import unittest

from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from api_server import app
from ai_engine.schemas import ChatResult

from ai_engine.patch_generation.validator import (
    PatchValidationError,
    decode_model_response,
    validate_patch,
)


SOURCE = (
    "def divide(a, b):\n"
    "    return a / b\n"
)

REPLACEMENT = (
    "    if b == 0:\n"
    "        return 0\n"
    "    return a / b\n"
)


class TestPatchValidator(unittest.TestCase):

    def validate(self, replacement):

        return validate_patch(
            SOURCE,
            "calculator.py",
            "divide",
            1,
            0,
            replacement
        )

    def test_valid_patch(self):

        result = self.validate(REPLACEMENT)

        self.assertIn("--- a/calculator.py", result.diff)
        self.assertIn("+++ b/calculator.py", result.diff)
        self.assertEqual(result.changed_lines, 2)

    def test_no_change_rejected(self):

        with self.assertRaises(PatchValidationError):
            self.validate("    return a / b\n")

    def test_invalid_syntax(self):

        with self.assertRaises(PatchValidationError):
            self.validate("    return (\n")

    def test_outside_function_rejected(self):

        with self.assertRaises(PatchValidationError):

            self.validate(
                "    return 0\n"
                "global_value = 100\n"
            )

    def test_changed_line_limit(self):

        with self.assertRaises(PatchValidationError):

            self.validate(
                "    value = 1\n" * 20
            )

    def test_duplicate_json_properties(self):

        with self.assertRaises(PatchValidationError):

            decode_model_response(
                '{"replacement":"a","replacement":"b"}'
            )

    def test_invalid_model_json(self):

        with self.assertRaises(PatchValidationError):

            decode_model_response("not JSON")

    def test_model_abstention(self):

        self.assertIsNone(
            decode_model_response('{"abstain":true}')
        )


class TestPatchAPI(unittest.TestCase):

    def setUp(self):

        directory = tempfile.TemporaryDirectory()

        self.addCleanup(directory.cleanup)

        self.root = Path(directory.name)

        self.source_path = self.root / "calculator.py"

        self.source_path.write_text(
            SOURCE,
            encoding="utf-8"
        )

        env = patch.dict(
            os.environ,
            {
                "NEUROREPAIR_LAB_TOKEN": "test-only-token",
                "NEUROREPAIR_REPOSITORY_ROOT": str(self.root),
            }
        )

        env.start()

        self.addCleanup(env.stop)

        self.client = TestClient(app)

        self.addCleanup(self.client.close)

        self.url = "/api/repository/propose-patch"

        self.headers = {
            "X-NeuroRepair-Lab-Token": "test-only-token"
        }

        self.report = {
            "title": "Division by zero",
            "description": (
                "Update divide so it returns 0 "
                "when the denominator is zero."
            ),
            "traceback": (
                'Traceback (most recent call last):\n'
                '  File "calculator.py", line 2, in divide\n'
                'ZeroDivisionError: division by zero\n'
            )
        }

    @patch("ai_engine.providers.ollama.OllamaProvider.chat")
    def test_successful_proposal_without_source_modification(
        self,
        mock_chat,
    ):

        mock_chat.return_value = ChatResult(
            answer=json.dumps(
                {"replacement": REPLACEMENT}
            ),
            model="qwen2.5:7b-instruct-q4_K_M",
            input_tokens=100,
            output_tokens=20,
            total_time=1.0,
            load_time=0.1,
            generation_time=0.5,
            done=True,
            done_reason="stop"
        )

        response = self.client.post(
            self.url,
            headers=self.headers,
            json=self.report
        )

        self.assertEqual(response.status_code, 200)

        data = response.json()

        self.assertEqual(data["status"], "proposed")

        self.assertTrue(data["syntax_valid"])

        self.assertFalse(data["execution_verified"])

        self.assertEqual(
            self.source_path.read_text(encoding="utf-8"),
            SOURCE
        )

        self.assertEqual(
            len(data["source_sha256"]),
            64
        )

    def test_missing_token(self):

        response = self.client.post(
            self.url,
            json=self.report
        )

        self.assertEqual(response.status_code, 401)

    def test_arbitrary_path_rejected(self):

        response = self.client.post(
            self.url,
            headers=self.headers,
            json={
                **self.report,
                "repository_path": "/etc"
            }
        )

        self.assertEqual(response.status_code, 422)

    @patch("ai_engine.providers.ollama.OllamaProvider.chat")
    def test_no_candidate_skips_model(self, mock_chat):

        response = self.client.post(
            self.url,
            headers=self.headers,
            json={
                "title": "zzzxqv999",
                "description": "zzzxqv777"
            }
        )

        self.assertEqual(response.status_code, 200)

        self.assertEqual(
            response.json()["status"],
            "abstained"
        )

        mock_chat.assert_not_called()


if __name__ == "__main__":
    unittest.main()
