import json
import unittest

from unittest.mock import AsyncMock, patch

from fastapi import FastAPI, Response
from fastapi.testclient import TestClient

from app.routes.projects import router


TOKEN = "project-proxy-test-token"
PROJECT_ID = "a" * 32

REPORT = {
    "title": "Division by zero",
    "description": "Return zero for a zero divisor.",
}


class ProjectRepairProxyTests(unittest.TestCase):

    def setUp(self):

        app = FastAPI()
        app.include_router(router)

        self.client = TestClient(app)
        self.addCleanup(self.client.close)

        environment = patch.dict(
            "os.environ",
            {"NEUROREPAIR_LAB_TOKEN": TOKEN}
        )

        environment.start()
        self.addCleanup(environment.stop)

        self.headers = {
            "X-NeuroRepair-Lab-Token": TOKEN
        }

        forward = patch(
            "app.routes.projects.forward_project_request",
            new_callable=AsyncMock,
        )

        self.forward = forward.start()
        self.addCleanup(forward.stop)

        self.forward.return_value = Response(
            content='{"status":"test"}',
            media_type="application/json",
        )

    def endpoint(self, action):

        return f"/api/projects/{PROJECT_ID}/{action}"

    def test_exact_project_localization_forwarding(self):

        response = self.client.post(
            self.endpoint("localize"),
            headers=self.headers,
            json=REPORT,
        )

        self.assertEqual(response.status_code, 200)

        method, endpoint, token, body = (
            self.forward.await_args.args
        )

        self.assertEqual(method, "POST")

        self.assertEqual(
            endpoint,
            f"/api/repository/projects/{PROJECT_ID}/localize",
        )

        self.assertEqual(token, TOKEN)
        self.assertEqual(json.loads(body), REPORT)

    def test_exact_project_patch_forwarding(self):

        response = self.client.post(
            self.endpoint("propose-patch"),
            headers=self.headers,
            json=REPORT,
        )

        self.assertEqual(response.status_code, 200)

        self.assertEqual(
            self.forward.await_args.args[1],
            f"/api/repository/projects/{PROJECT_ID}/propose-patch",
        )

    def test_missing_authorization_rejected(self):

        response = self.client.post(
            self.endpoint("localize"),
            json=REPORT,
        )

        self.assertEqual(response.status_code, 401)

        self.forward.assert_not_awaited()

    def test_invalid_project_id_rejected(self):

        response = self.client.post(
            "/api/projects/invalid/propose-patch",
            headers=self.headers,
            json=REPORT,
        )

        self.assertEqual(response.status_code, 404)

        self.forward.assert_not_awaited()

    def test_non_json_request_rejected(self):

        response = self.client.post(
            self.endpoint("localize"),
            headers=self.headers,
            content="not json",
        )

        self.assertEqual(response.status_code, 415)

        self.forward.assert_not_awaited()

    def test_oversized_report_rejected(self):

        response = self.client.post(
            self.endpoint("propose-patch"),
            headers=self.headers,
            json={"description": "x" * (310 * 1024)},
        )

        self.assertEqual(response.status_code, 413)

        self.forward.assert_not_awaited()


    def test_behavioral_verification_exact_endpoint(self):

        payload = {
            "proposal_id": "b" * 32,
            "cases": [
                {"args": [200, 20], "expected": 160},
                {"args": [500, 10], "expected": 450},
            ],
        }

        response = self.client.post(
            self.endpoint("verify-behavior"),
            headers=self.headers,
            json=payload,
        )

        self.assertEqual(response.status_code, 200)

        method, endpoint, token, body = (
            self.forward.await_args.args
        )

        self.assertEqual(method, "POST")

        self.assertEqual(
            endpoint,
            f"/api/repository/projects/{PROJECT_ID}/verify-behavior",
        )

        self.assertEqual(token, TOKEN)
        self.assertEqual(json.loads(body), payload)

    def test_behavioral_verification_requires_token(self):

        response = self.client.post(
            self.endpoint("verify-behavior"),
            json={},
        )

        self.assertEqual(response.status_code, 401)

        self.forward.assert_not_awaited()


if __name__ == "__main__":
    unittest.main()
