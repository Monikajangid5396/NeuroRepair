from app.core.config import get_lab_token
from app.schemas.reasoning import ReasoningAuditEnvelope

import os

import httpx

from fastapi import APIRouter, HTTPException, Response

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
)

router = APIRouter(
    prefix="/api/repository",
    tags=["Repository Intelligence"],
)

from app.core.config import AI_ENGINE_URL


class RepositoryQuestion(BaseModel):

    model_config = ConfigDict(extra="forbid")

    question: str = Field(
        min_length=1,
        max_length=1000,
    )

    @field_validator("question")
    @classmethod
    def validate_question(cls, value: str) -> str:

        if not value.strip():
            raise ValueError("Question cannot be empty.")

        return value.strip()


class EvidenceReference(BaseModel):

    evidence_id: str
    relative_path: str
    start_line: int
    end_line: int
    reason: str


class AnalysisMetrics(BaseModel):

    model: str
    input_tokens: int
    output_tokens: int
    total_time: float


class RepositoryAnalysisResult(ReasoningAuditEnvelope):

    answer: str
    evidence: list[EvidenceReference]
    cited_evidence_ids: list[str]
    context_bytes: int
    selected_context_budget: int
    metrics: AnalysisMetrics | None = None


async def analyze_configured_repository(
    question: str,
    *,
    transport=None,
) -> RepositoryAnalysisResult:

    token = get_lab_token()

    if not token:

        raise HTTPException(
            status_code=503,
            detail="Repository AI service is not configured.",
        )

    try:

        async with httpx.AsyncClient(
            timeout=httpx.Timeout(150.0, connect=5.0),
            trust_env=False,
            transport=transport,
        ) as client:

            response = await client.post(
                f"{AI_ENGINE_URL}/api/repository/analyze",
                headers={
                    "X-NeuroRepair-Lab-Token": token,
                },
                json={
                    "question": question,
                },
            )

    except httpx.TimeoutException:

        raise HTTPException(
            status_code=504,
            detail="Repository analysis timed out.",
        ) from None

    except httpx.RequestError:

        raise HTTPException(
            status_code=503,
            detail="Repository AI engine unavailable.",
        ) from None

    messages = {
        409: "Another repository analysis is running.",
        413: "Repository exceeds analysis limits.",
        422: "Repository could not be analyzed.",
        503: "Repository analysis is unavailable or not configured.",
        504: "Repository analysis timed out.",
    }

    if response.status_code != 200:

        raise HTTPException(
            status_code=(
                response.status_code
                if response.status_code in messages
                else 502
            ),
            detail=messages.get(
                response.status_code,
                "Repository AI engine returned an error.",
            ),
        )

    try:

        return RepositoryAnalysisResult.model_validate(
            response.json()
        )

    except (ValueError, TypeError):

        raise HTTPException(
            status_code=502,
            detail="Invalid repository analysis response.",
        ) from None


@router.post(
    "/analyze",
    response_model=RepositoryAnalysisResult,
)
async def analyze_repository(
    request: RepositoryQuestion,
    response: Response,
):

    response.headers["Cache-Control"] = "no-store"

    return await analyze_configured_repository(
        request.question
    )
