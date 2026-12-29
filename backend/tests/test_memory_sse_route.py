import json
import unittest

from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app


class TestMemorySSERoute(unittest.TestCase):

    def test_memory_events_use_real_newlines(self):

        async def fake_stream(*args, **kwargs):

            yield {
                "type": "session",
                "conversationId":
                    "bca52e76-ff34-41ad-825b-2711cd0721cb",
            }

            yield {
                "type": "delta",
                "text": "Hello",
            }

            yield {
                "type": "completed",
            }

        with patch(
            "app.routes.chat.stream_memory_chat",
            side_effect=fake_stream,
        ):

            with TestClient(app) as client:

                response = client.post(
                    "/api/assistant/chat",
                    json={
                        "messages": [
                            {
                                "role": "user",
                                "content": "Hello",
                            }
                        ],
                        "useMemory": True,
                    },
                )

        self.assertEqual(response.status_code, 200)

        self.assertIn(
            "text/event-stream",
            response.headers["content-type"],
        )

        events = []

        for block in response.text.split("\n\n"):

            if not block.strip():
                continue

            self.assertTrue(block.startswith("data: "))

            events.append(json.loads(block[6:]))

        self.assertEqual(
            [event["type"] for event in events],
            ["session", "delta", "completed"],
        )

        self.assertEqual(events[1]["text"], "Hello")


if __name__ == "__main__":
    unittest.main()
