import json
import os
import unittest

from unittest.mock import patch
from uuid import UUID

import httpx

from app.services.ai_engine import AIEngineError
from app.services.memory_chat import stream_memory_chat


SESSION_ID = UUID("bca52e76-ff34-41ad-825b-2711cd0721cb")


class TestMemoryAdapter(unittest.IsolatedAsyncioTestCase):

    async def collect(self, handler, conversation_id=None):
        with patch.dict(
            os.environ,
            {"NEUROREPAIR_LAB_TOKEN": "test-only-token"},
        ):
            return [
                event async for event in stream_memory_chat(
                    "Hello",
                    conversation_id=conversation_id,
                    temporary=True,
                    transport=httpx.MockTransport(handler),
                )
            ]

    async def test_create_and_stream(self):
        paths = []

        def handler(request):
            paths.append(request.url.path)

            self.assertEqual(
                request.headers["X-NeuroRepair-Lab-Token"],
                "test-only-token",
            )

            if request.url.path == "/api/conversations":
                self.assertEqual(
                    json.loads(request.content),
                    {"temporary": True},
                )

                return httpx.Response(
                    201,
                    json={"conversation_id": str(SESSION_ID)},
                )

            return httpx.Response(
                200,
                text=(
                    'data: {"type":"delta","content":"Hello"}\n\n'
                    'data: {"type":"completed"}\n\n'
                ),
            )

        events = await self.collect(handler)

        self.assertEqual(len(paths), 2)
        self.assertEqual(events[0]["type"], "session")
        self.assertEqual(events[1]["text"], "Hello")
        self.assertEqual(events[-1]["type"], "completed")

    async def test_reuse_conversation(self):

        def handler(request):
            self.assertEqual(
                request.url.path,
                f"/api/conversations/{SESSION_ID}/chat/stream",
            )

            return httpx.Response(
                200,
                text='data: {"type":"completed"}\n\n',
            )

        events = await self.collect(handler, SESSION_ID)

        self.assertEqual(
            events[0]["conversationId"],
            str(SESSION_ID),
        )

    async def test_expired_conversation(self):

        def handler(request):
            return httpx.Response(404)

        with self.assertRaises(AIEngineError) as error:
            await self.collect(handler, SESSION_ID)

        self.assertEqual(
            error.exception.code,
            "CONVERSATION_EXPIRED",
        )

    async def test_incomplete_stream(self):

        def handler(request):
            return httpx.Response(
                200,
                text='data: {"type":"delta","content":"Hi"}\n\n',
            )

        with self.assertRaises(AIEngineError) as error:
            await self.collect(handler, SESSION_ID)

        self.assertEqual(
            error.exception.code,
            "INCOMPLETE_STREAM",
        )


if __name__ == "__main__":
    unittest.main()
