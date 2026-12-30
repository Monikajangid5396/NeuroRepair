import json
import unittest

from unittest.mock import AsyncMock, patch

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient

from app.routes.projects import router


class ManagementProxyTests(unittest.TestCase):

    def setUp(self):

        environment = patch.dict(
            "os.environ",
            {"NEUROREPAIR_LAB_TOKEN": "management-proxy-token"},
        )

        environment.start()
        self.addCleanup(environment.stop)

        app = FastAPI()
        app.include_router(router)

        self.client = TestClient(app)

        self.repository_id = "a" * 32

        self.headers = {
            "X-NeuroRepair-Lab-Token":
                "management-proxy-token"
        }

    def test_exact_management_endpoint_forwarding(self):

        for action, body in (
            ("rename", {"name": "Renamed"}),
            (
                "delete",
                {"confirm_repository_id": self.repository_id},
            ),
        ):

            with patch(
                "app.routes.projects.forward_project_request",
                new_callable=AsyncMock,
            ) as forward:

                forward.return_value = JSONResponse({"ok": True})

                endpoint = (
                    f"/api/projects/{self.repository_id}/{action}"
                )

                result = self.client.post(
                    endpoint,
                    json=body,
                    headers=self.headers,
                )

                self.assertEqual(result.status_code, 200)

                args = forward.await_args.args

                self.assertEqual(
                    args[:3],
                    ("POST", endpoint, "management-proxy-token"),
                )

                self.assertEqual(
                    json.loads(args[3]),
                    body,
                )

    def test_invalid_identifier_never_forwarded(self):

        with patch(
            "app.routes.projects.forward_project_request",
            new_callable=AsyncMock,
        ) as forward:

            result = self.client.post(
                "/api/projects/invalid/delete",
                json={},
                headers=self.headers,
            )

            self.assertEqual(result.status_code, 404)
            forward.assert_not_awaited()

    def test_missing_authorization_never_forwarded(self):

        with patch(
            "app.routes.projects.forward_project_request",
            new_callable=AsyncMock,
        ) as forward:

            result = self.client.post(
                f"/api/projects/{self.repository_id}/delete",
                json={},
            )

            self.assertEqual(result.status_code, 401)
            forward.assert_not_awaited()

    def test_oversized_request_never_forwarded(self):

        with patch(
            "app.routes.projects.forward_project_request",
            new_callable=AsyncMock,
        ) as forward:

            result = self.client.post(
                f"/api/projects/{self.repository_id}/rename",
                json={"name": "x" * 3000},
                headers=self.headers,
            )

            self.assertEqual(result.status_code, 413)
            forward.assert_not_awaited()

    def test_non_json_request_never_forwarded(self):

        with patch(
            "app.routes.projects.forward_project_request",
            new_callable=AsyncMock,
        ) as forward:

            result = self.client.post(
                f"/api/projects/{self.repository_id}/delete",
                content="delete",
                headers=self.headers,
            )

            self.assertEqual(result.status_code, 415)
            forward.assert_not_awaited()
