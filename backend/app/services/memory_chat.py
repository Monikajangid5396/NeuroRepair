from app.core.config import get_lab_token
import json
import os
from uuid import UUID

import httpx

from app.services.ai_engine import (
    AI_ENGINE_URL,
    AIEngineError,
    MAX_MESSAGE_LENGTH,
)


async def stream_memory_chat(
    message: str,
    conversation_id: UUID | None = None,
    temporary: bool = False,
    *,
    transport=None,
):
    if not message.strip() or len(message) > MAX_MESSAGE_LENGTH:
        raise AIEngineError(
            "INVALID_MESSAGE",
            "Invalid message.",
            422,
        )

    token = get_lab_token()

    if not token:
        raise AIEngineError(
            "AI_CONFIGURATION_ERROR",
            "Conversation engine is not configured.",
            503,
        )

    headers = {
        "X-NeuroRepair-Lab-Token": token,
    }

    try:
        async with httpx.AsyncClient(
            base_url=AI_ENGINE_URL,
            headers=headers,
            timeout=httpx.Timeout(150.0, connect=5.0),
            trust_env=False,
            transport=transport,
        ) as client:

            if conversation_id is None:

                response = await client.post(
                    "/api/conversations",
                    json={"temporary": temporary},
                )

                if response.status_code != 201:
                    raise AIEngineError(
                        "SESSION_CREATION_FAILED",
                        "Unable to create conversation.",
                        502,
                    )

                conversation_id = UUID(
                    response.json()["conversation_id"]
                )

            async with client.stream(
                "POST",
                f"/api/conversations/{conversation_id}/chat/stream",
                json={"message": message},
            ) as response:

                if response.status_code == 404:
                    raise AIEngineError(
                        "CONVERSATION_EXPIRED",
                        "Conversation expired. Please retry.",
                        404,
                    )

                if response.status_code != 200:
                    raise AIEngineError(
                        "AI_REQUEST_FAILED",
                        "Unable to process conversation.",
                        response.status_code
                        if response.status_code in
                        (409, 422, 429, 503, 504)
                        else 502,
                    )

                yield {
                    "type": "session",
                    "conversationId": str(conversation_id),
                }

                completed = False

                async for line in response.aiter_lines():

                    if not line.startswith("data:"):
                        continue

                    event = json.loads(line[5:].strip())

                    if event.get("type") == "delta":
                        content = event.get("content")

                        if not isinstance(content, str):
                            raise ValueError("Invalid delta.")

                        if content:
                            yield {
                                "type": "delta",
                                "text": content,
                            }

                    elif event.get("type") == "completed":

                        completed = True

                        yield {
                            "type": "completed",
                        }

                        break

                    elif event.get("type") == "error":

                        raise AIEngineError(
                            "AI_STREAM_ERROR",
                            "AI generation could not complete.",
                            502,
                        )

                if not completed:
                    raise AIEngineError(
                        "INCOMPLETE_STREAM",
                        "AI response was incomplete.",
                        502,
                    )

    except httpx.TimeoutException:
        raise AIEngineError(
            "AI_TIMEOUT",
            "AI generation timed out.",
            504,
        ) from None

    except httpx.RequestError:
        raise AIEngineError(
            "AI_UNAVAILABLE",
            "AI engine unavailable.",
            503,
        ) from None

    except (ValueError, KeyError, TypeError):
        raise AIEngineError(
            "INVALID_AI_RESPONSE",
            "Invalid conversation engine response.",
            502,
        ) from None
