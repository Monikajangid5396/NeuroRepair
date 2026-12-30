import unittest

from unittest.mock import AsyncMock, patch

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient

from app.routes.projects import router


class ProjectStorageProxyTests(unittest.TestCase):

    def setUp(self):

        environment = patch.dict(
            "os.environ",
            {"NEUROREPAIR_LAB_TOKEN": "storage-proxy-test"},
        )

        environment.start()
        self.addCleanup(environment.stop)

        app = FastAPI()

        app.include_router(router)

        self.client = TestClient(app)

    def test_storage_status_exact_forwarding(self):

        with patch(
            "app.routes.projects.forward_project_request",
            new_callable=AsyncMock,
        ) as forward:

            forward.return_value = JSONResponse({
                "storage_mode": "persistent",
                "execution_enabled": False,
            })

            result = self.client.get(
                "/api/projects/storage",
                headers={
                    "X-NeuroRepair-Lab-Token":
                        "storage-proxy-test"
                },
            )

            self.assertEqual(result.status_code, 200)

            self.assertEqual(
                result.json()["storage_mode"],
                "persistent",
            )

            forward.assert_awaited_once_with(
                "GET",
                "/api/projects/storage",
                "storage-proxy-test",
            )

    def test_missing_token_never_reaches_engine(self):

        with patch(
            "app.routes.projects.forward_project_request",
            new_callable=AsyncMock,
        ) as forward:

            result = self.client.get(
                "/api/projects/storage"
            )

            self.assertEqual(result.status_code, 401)

            forward.assert_not_awaited()

    def test_wrong_token_never_reaches_engine(self):

        with patch(
            "app.routes.projects.forward_project_request",
            new_callable=AsyncMock,
        ) as forward:

            result = self.client.get(
                "/api/projects/storage",
                headers={
                    "X-NeuroRepair-Lab-Token":
                        "incorrect-token"
                },
            )

            self.assertEqual(result.status_code, 401)

            forward.assert_not_awaited()
