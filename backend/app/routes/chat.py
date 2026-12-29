
import json
import logging

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.schemas.chat import ChatRequest, ChatResponse
from app.services.ai_engine import (
    generate_response,
    analyze_code,
    stream_response
)
from app.services.agent_engine import run_agent

logger = logging.getLogger(__name__)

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


class AgentChatRequest(BaseModel):
    message: str = Field(
        ...,
        min_length=1,
        max_length=20000
    )


class DebugRequest(BaseModel):
    language: str = Field(
        default="python",
        min_length=1,
        max_length=50
    )
    code: str = Field(
        ...,
        min_length=1,
        max_length=20000
    )
    error_message: str = Field(
        default="",
        max_length=10000
    )


# ==========================================
# NORMAL AI CHAT API
# ==========================================

@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    try:
        reply = await generate_response(request.message)

        return ChatResponse(
            reply=reply,
            status="success"
        )

    except Exception as error:
        logger.exception("NeuroRepair AI chat failed")

        raise HTTPException(
            status_code=500,
            detail="Unable to process your message."
        ) from error


# ==========================================
# REAL-TIME AI ASSISTANT STREAMING API
# ==========================================

@router.post("/assistant/chat")
async def assistant_chat(request: AssistantChatRequest):

    async def generate_events():
        try:
            if not request.messages:
                raise ValueError("No messages provided.")

            conversation_history = [
                {
                    "role": message.role,
                    "content": message.content
                }
                for message in request.messages[:-1]
                if message.role in ("user", "assistant")
            ]

            user_messages = [
                message
                for message in request.messages
                if message.role == "user"
            ]

            if not user_messages:
                raise ValueError("No user message provided.")

            message = user_messages[-1].content

            async for chunk in stream_response(
                message=message,
                conversation_history=conversation_history,
                context_text=request.contextText
            ):
                event = {
                    "type": "delta",
                    "text": chunk
                }

                yield f"data: {json.dumps(event)}\n\n"

            yield f"data: {json.dumps({'type': 'done'})}\n\n"

        except Exception:
            logger.exception("NeuroRepair assistant chat failed")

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


# ==========================================
# AGENTIC AI CHAT API
# ==========================================

@router.post("/agent/chat")
async def agent_chat(request: AgentChatRequest):
    try:
        if not request.message.strip():
            raise HTTPException(
                status_code=400,
                detail="Message cannot be empty."
            )

        reply = await run_agent(request.message)

        if reply.startswith("AI service is not configured."):
            raise HTTPException(
                status_code=503,
                detail="AI service is currently unavailable."
            )

        if reply.startswith("Agent execution failed."):
            raise HTTPException(
                status_code=500,
                detail="Agent execution failed. Check backend logs."
            )

        return {
            "status": "success",
            "reply": reply
        }

    except HTTPException:
        raise

    except Exception as error:
        logger.exception("NeuroRepair Agentic AI failed")

        raise HTTPException(
            status_code=500,
            detail="Unable to process agent request."
        ) from error


# ==========================================
# INTELLIGENT CODE DEBUGGING API
# ==========================================

@router.post("/debug")
async def debug_code(request: DebugRequest):
    try:
        analysis = await analyze_code(
            language=request.language,
            code=request.code,
            error_message=request.error_message
        )

        return {
            "status": "success",
            "analysis": analysis
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        ) from error

    except Exception as error:
        logger.exception("NeuroRepair code debugging failed")

        raise HTTPException(
            status_code=500,
            detail="Unable to analyze code. Check backend logs."
        ) from error
