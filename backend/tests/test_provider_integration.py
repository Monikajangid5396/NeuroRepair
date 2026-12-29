import os
import json
import unittest

from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from app.main import app


class TestProviderIntegration(unittest.TestCase):

    def setUp(self):

        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def test_cloud_disabled_by_default(self):

        with patch.dict(
            os.environ,
            {"NEUROREPAIR_ENABLE_CLOUD": "0"},
        ):

            result = self.client.post(
                "/api/cloud/chat",
                json={"message": "Hello"},
            )

        self.assertEqual(result.status_code, 503)

    def test_cloud_requires_explicit_consent(self):

        with patch.dict(
            os.environ,
            {"NEUROREPAIR_ENABLE_CLOUD": "1"},
        ):

            result = self.client.post(
                "/api/cloud/chat",
                json={"message": "Hello"},
            )

        self.assertEqual(result.status_code, 403)

    def test_cloud_chat_with_consent(self):

        with patch.dict(
            os.environ,
            {"NEUROREPAIR_ENABLE_CLOUD": "1"},
        ), patch(
            "app.routes.chat.cloud_generate_response",
            new_callable=AsyncMock,
        ) as generate:

            generate.return_value = "Cloud response"

            result = self.client.post(
                "/api/cloud/chat",
                headers={"X-NeuroRepair-Cloud": "1"},
                json={"message": "Hello"},
            )

        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json()["reply"], "Cloud response")

        generate.assert_awaited_once_with("Hello")

    def test_local_chat_remains_default(self):

        with patch.dict(
            os.environ,
            {"NEUROREPAIR_ENABLE_CLOUD": "1"},
        ), patch(
            "app.routes.chat.generate_response",
            new_callable=AsyncMock,
        ) as local, patch(
            "app.routes.chat.cloud_generate_response",
            new_callable=AsyncMock,
        ) as cloud:

            local.return_value = "Local response"

            result = self.client.post(
                "/api/chat",
                json={"message": "Hello"},
            )

        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json()["reply"], "Local response")

        cloud.assert_not_called()

    def test_agent_requires_consent(self):

        with patch.dict(
            os.environ,
            {"NEUROREPAIR_ENABLE_CLOUD": "1"},
        ):

            result = self.client.post(
                "/api/agent/chat",
                json={"message": "Analyze Python"},
            )

        self.assertEqual(result.status_code, 403)

    def test_debug_requires_consent(self):

        with patch.dict(
            os.environ,
            {"NEUROREPAIR_ENABLE_CLOUD": "1"},
        ):

            result = self.client.post(
                "/api/debug",
                json={"code": "print(1)"},
            )

        self.assertEqual(result.status_code, 403)

    def test_cloud_stream_format(self):

        async def fake_stream(**kwargs):

            yield "Hello"
            yield " world"

        with patch.dict(
            os.environ,
            {"NEUROREPAIR_ENABLE_CLOUD": "1"},
        ), patch(
            "app.routes.chat.cloud_stream_response",
            side_effect=fake_stream,
        ):

            result = self.client.post(
                "/api/cloud/assistant/chat",
                headers={"X-NeuroRepair-Cloud": "1"},
                json={
                    "messages": [
                        {
                            "role": "user",
                            "content": "Hello",
                        }
                    ]
                },
            )

        self.assertEqual(result.status_code, 200)

        events = [
            json.loads(line[6:])
            for line in result.text.splitlines()
            if line.startswith("data: ")
        ]

        self.assertEqual(
            [event["type"] for event in events],
            ["delta", "delta", "done"],
        )

    def test_cloud_errors_do_not_expose_provider_data(self):

        with patch.dict(
            os.environ,
            {"NEUROREPAIR_ENABLE_CLOUD": "1"},
        ), patch(
            "app.routes.chat.cloud_generate_response",
            new_callable=AsyncMock,
        ) as generate:

            generate.side_effect = RuntimeError(
                "PRIVATE_PROVIDER_INFORMATION"
            )

            result = self.client.post(
                "/api/cloud/chat",
                headers={"X-NeuroRepair-Cloud": "1"},
                json={"message": "Hello"},
            )

        self.assertEqual(result.status_code, 502)

        self.assertNotIn(
            "PRIVATE_PROVIDER_INFORMATION",
            result.text,
        )
