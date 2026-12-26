
import json
from uuid import UUID

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.schemas.chat import ChatRequest, ChatResponse
from app.services.ai_engine import AIEngineError, generate_response
from app.services.memory_chat import stream_memory_chat

router = APIRouter(
    prefix="/api",
    tags=["Chat"]
)


class AssistantMessage(BaseModel):
    role: str
    content: str


class AssistantChatRequest(BaseModel):
    messages: list[AssistantMessage]
    contextText: str | None = None
    useMemory: bool = False
    conversationId: UUID | None = None
    temporary: bool = False


@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    try:
        reply = await generate_response(request.message)

        return ChatResponse(
            reply=reply,
            status="success"
        )

    except AIEngineError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail={
                "code": error.code,
                "message": error.message,
            },
        ) from None

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail="Unable to process your message."
        ) from error


@router.post("/assistant/chat")
async def assistant_chat(request: AssistantChatRequest):

    async def generate_events():
        try:
            user_messages = [
                message.content
                for message in request.messages
                if message.role == "user"
            ]

            if not user_messages:
                raise ValueError("No user message provided.")

            message = user_messages[-1]

            if request.useMemory:
                async for event in stream_memory_chat(
                    message=message,
                    conversation_id=request.conversationId,
                    temporary=request.temporary,
                ):
                    yield f"data: {json.dumps(event)}\\n\\n"
                return

            reply = await generate_response(message)

            # Send response in small chunks
            words = reply.split(" ")

            for index, word in enumerate(words):
                chunk = word if index == 0 else " " + word

                event = {
                    "type": "delta",
                    "text": chunk
                }

                yield f"data: {json.dumps(event)}\n\n"

        except AIEngineError as error:
            event = {
                "type": "error",
                "message": error.message,
                "code": error.code,
            }

            yield f"data: {json.dumps(event)}\n\n"

        except Exception:
            event = {
                "type": "error",
                "message": "Unable to process assistant request.",
                "code": "ASSISTANT_ERROR"
            }

            yield f"data: {json.dumps(event)}\n\n"

    return StreamingResponse(
        generate_events(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )
