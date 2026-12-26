
import json

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.schemas.chat import ChatRequest, ChatResponse
from app.services.ai_engine import generate_response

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


@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    try:
        reply = await generate_response(request.message)

        return ChatResponse(
            reply=reply,
            status="success"
        )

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
