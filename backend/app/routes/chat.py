from app.core.config import cloud_enabled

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
                    yield f"data: {json.dumps(event)}\n\n"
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

            yield f"data: {json.dumps({'type': 'done'})}\n\n"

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


# Optional cloud functionality.
# Existing local chat and memory routes remain unchanged.

import os

from typing import Literal
from fastapi import Depends, Header


def require_cloud_permission(
    consent: str | None = Header(
        default=None,
        alias="X-NeuroRepair-Cloud",
    ),
):

    if not cloud_enabled():

        raise HTTPException(
            status_code=503,
            detail={
                "code": "CLOUD_DISABLED",
                "message": "Cloud AI is disabled.",
            },
        )

    if consent != "1":

        raise HTTPException(
            status_code=403,
            detail={
                "code": "CLOUD_CONSENT_REQUIRED",
                "message": "Explicit cloud consent is required.",
            },
        )


class AgentChatRequest(BaseModel):

    message: str = Field(
        min_length=1,
        max_length=20000,
    )


class DebugRequest(BaseModel):

    language: str = Field(
        default="python",
        min_length=1,
        max_length=50,
    )

    code: str = Field(
        min_length=1,
        max_length=20000,
    )

    error_message: str = Field(
        default="",
        max_length=10000,
    )


class CloudMessage(BaseModel):

    role: Literal["user", "assistant"]

    content: str = Field(
        min_length=1,
        max_length=20000,
    )


class CloudAssistantRequest(BaseModel):

    messages: list[CloudMessage] = Field(
        min_length=1,
        max_length=21,
    )

    contextText: str | None = Field(
        default=None,
        max_length=20000,
    )


async def run_agent(message: str):

    from app.services.agent_engine import (
        AgentUnavailableError,
        AgentExecutionError,
        run_agent as cloud_agent,
    )

    try:
        return await cloud_agent(message)

    except AgentUnavailableError:
        raise HTTPException(
            status_code=503,
            detail="AI service is currently unavailable.",
        ) from None

    except AgentExecutionError:
        raise HTTPException(
            status_code=500,
            detail="Agent execution failed. Check backend logs.",
        ) from None


async def analyze_code(
    language: str,
    code: str,
    error_message: str,
):

    from app.services.cloud_ai import (
        analyze_code as cloud_analysis,
    )

    return await cloud_analysis(
        language=language,
        code=code,
        error_message=error_message,
    )


async def cloud_generate_response(message: str):

    from app.services.cloud_ai import (
        generate_response as cloud_generate,
    )

    return await cloud_generate(message)


async def cloud_stream_response(**kwargs):

    from app.services.cloud_ai import stream_response

    async for chunk in stream_response(**kwargs):

        yield chunk


def cloud_failure():

    return HTTPException(
        status_code=502,
        detail={
            "code": "CLOUD_AI_FAILED",
            "message": "Unable to complete the cloud AI request.",
        },
    )


@router.post(
    "/cloud/chat",
    dependencies=[Depends(require_cloud_permission)],
)
async def cloud_chat(request: AgentChatRequest):

    if not request.message.strip():

        raise HTTPException(
            status_code=422,
            detail="Message cannot be blank.",
        )

    try:

        reply = await cloud_generate_response(
            request.message,
        )

        return {
            "status": "success",
            "reply": reply,
            "provider": "groq",
        }

    except Exception:

        raise cloud_failure() from None


@router.post(
    "/cloud/assistant/chat",
    dependencies=[Depends(require_cloud_permission)],
)
async def cloud_assistant_chat(
    request: CloudAssistantRequest,
):

    latest = request.messages[-1]

    if latest.role != "user" or not latest.content.strip():

        raise HTTPException(
            status_code=422,
            detail="A final user message is required.",
        )

    async def generate_events():

        try:

            async for chunk in cloud_stream_response(
                message=latest.content,
                conversation_history=[
                    item.model_dump()
                    for item in request.messages[:-1]
                ],
                context_text=request.contextText,
            ):

                event = {
                    "type": "delta",
                    "text": chunk,
                }

                yield f"data: {json.dumps(event)}\n\n"

            done = {"type": "done"}

            yield f"data: {json.dumps(done)}\n\n"

        except Exception:

            event = {
                "type": "error",
                "code": "CLOUD_AI_FAILED",
                "message": "Cloud streaming failed.",
            }

            yield f"data: {json.dumps(event)}\n\n"

    return StreamingResponse(
        generate_events(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-store",
            "X-Accel-Buffering": "no",
        },
    )


@router.post(
    "/agent/chat",
    dependencies=[Depends(require_cloud_permission)],
)
async def agent_chat(request: AgentChatRequest):

    if not request.message.strip():

        raise HTTPException(
            status_code=422,
            detail="Message cannot be blank.",
        )

    try:

        reply = await run_agent(request.message)

        return {
            "status": "success",
            "reply": reply,
        }

    except HTTPException:
        raise

    except Exception:

        raise cloud_failure() from None


@router.post(
    "/debug",
    dependencies=[Depends(require_cloud_permission)],
)
async def debug_code(request: DebugRequest):

    if not request.code.strip():

        raise HTTPException(
            status_code=422,
            detail="Source code cannot be blank.",
        )

    try:

        analysis = await analyze_code(
            language=request.language,
            code=request.code,
            error_message=request.error_message,
        )

        return {
            "status": "success",
            "analysis": analysis,
        }

    except Exception:

        raise cloud_failure() from None
