import json
import unittest

from unittest.mock import AsyncMock, Mock, patch

import httpx

from fastapi.testclient import TestClient

from app.main import app

from app.services.ai_engine import (
    AIEngineError,
    generate_response,
)


class TestAIEngineAdapter(unittest.IsolatedAsyncioTestCase):

    def make_client(
        self,
        status=200,
        payload=None,
        error=None,
    ):

        client = AsyncMock()

        if error is not None:
            client.post.side_effect = error
        else:
            client.post.return_value = httpx.Response(
                status_code=status,
                json=payload,
            )

        manager = AsyncMock()
        manager.__aenter__.return_value = client

        return manager, client

    async def test_real_response_mapping(self):

        manager, client = self.make_client(
            payload={
                "answer": "Python is a programming language.",
            }
        )

        with patch(
            "app.services.ai_engine.httpx.AsyncClient",
            return_value=manager,
        ):

            result = await generate_response(
                "What is Python?"
            )

        self.assertEqual(
            result,
            "Python is a programming language.",
        )

        client.post.assert_awaited_once_with(
            "http://127.0.0.1:8001/api/chat",
            json={"message": "What is Python?"},
        )

    async def test_empty_message(self):

        with self.assertRaises(AIEngineError) as error:
            await generate_response("   ")

        self.assertEqual(
            error.exception.status_code,
            422,
        )

    async def test_message_limit(self):

        with self.assertRaises(AIEngineError) as error:
            await generate_response("a" * 3001)

        self.assertEqual(
            error.exception.status_code,
            422,
        )

    async def test_timeout(self):

        manager, _ = self.make_client(
            error=httpx.ReadTimeout(
                "Simulated timeout"
            )
        )

        with patch(
            "app.services.ai_engine.httpx.AsyncClient",
            return_value=manager,
        ):

            with self.assertRaises(AIEngineError) as error:
                await generate_response("Hello")

        self.assertEqual(
            error.exception.status_code,
            504,
        )

    async def test_ai_unavailable(self):

        manager, _ = self.make_client(
            error=httpx.ConnectError(
                "Simulated connection failure"
            )
        )

        with patch(
            "app.services.ai_engine.httpx.AsyncClient",
            return_value=manager,
        ):

            with self.assertRaises(AIEngineError) as error:
                await generate_response("Hello")

        self.assertEqual(
            error.exception.status_code,
            503,
        )

    async def test_invalid_response(self):

        manager, _ = self.make_client(
            payload={
                "unexpected": True,
            }
        )

        with patch(
            "app.services.ai_engine.httpx.AsyncClient",
            return_value=manager,
        ):

            with self.assertRaises(AIEngineError) as error:
                await generate_response("Hello")

        self.assertEqual(
            error.exception.status_code,
            502,
        )

    async def test_upstream_error(self):

        manager, _ = self.make_client(
            status=503,
            payload={"detail": "Unavailable"},
        )

        with patch(
            "app.services.ai_engine.httpx.AsyncClient",
            return_value=manager,
        ):

            with self.assertRaises(AIEngineError) as error:
                await generate_response("Hello")

        self.assertEqual(
            error.exception.status_code,
            503,
        )


class TestBackendAIIntegration(unittest.TestCase):

    def setUp(self):

        self.client = TestClient(app)

        self.addCleanup(self.client.close)

    @patch(
        "app.routes.chat.generate_response",
        new_callable=AsyncMock,
    )
    def test_chat_contract_preserved(self, generate):

        generate.return_value = "Real AI response"

        response = self.client.post(
            "/api/chat",
            json={"message": "Hello"},
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertEqual(
            response.json()["reply"],
            "Real AI response",
        )

        self.assertEqual(
            response.json()["status"],
            "success",
        )

    @patch(
        "app.routes.chat.generate_response",
        new_callable=AsyncMock,
    )
    def test_sse_contract_preserved(self, generate):

        generate.return_value = "Hello from NeuroRepair"

        response = self.client.post(
            "/api/assistant/chat",
            json={
                "messages": [
                    {
                        "role": "user",
                        "content": "Hello",
                    }
                ]
            },
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        events = [
            json.loads(line[6:])
            for line in response.text.splitlines()
            if line.startswith("data: ")
        ]

        reconstructed = "".join(
            event["text"]
            for event in events
            if event["type"] == "delta"
        )

        self.assertEqual(
            reconstructed,
            "Hello from NeuroRepair",
        )

    @patch(
        "app.routes.chat.generate_response",
        new_callable=AsyncMock,
    )
    def test_backend_ai_unavailable(self, generate):

        generate.side_effect = AIEngineError(
            "AI_UNAVAILABLE",
            "The AI engine is unavailable.",
            503,
        )

        response = self.client.post(
            "/api/chat",
            json={"message": "Hello"},
        )

        self.assertEqual(
            response.status_code,
            503,
        )

        self.assertEqual(
            response.json()["detail"]["code"],
            "AI_UNAVAILABLE",
        )


if __name__ == "__main__":
    unittest.main()
