import os
from typing import Literal

import httpx

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator


router = APIRouter(
    prefix="/api/repository",
    tags=["Bug Localization"],
)

ENGINE_URL = "http://127.0.0.1:8001"


class LocalizationRequest(BaseModel):

    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=200)

    description: str = Field(
        min_length=1,
        max_length=6000,
    )

    traceback: str | None = Field(
        default=None,
        max_length=16000,
    )

    language: Literal["python"] = "python"

    explain: bool = True

    use_history: bool = True

    @field_validator("title", "description")
    @classmethod
    def validate_text(cls, value: str):

        value = value.strip()

        if not value:
            raise ValueError("Text cannot be empty.")

        return value


class FileCandidate(BaseModel):

    relative_path: str
    score: float
    reasons: list[str]


class FunctionCandidate(FileCandidate):

    qualified_name: str
    start_line: int
    end_line: int


class Explanation(BaseModel):

    answer: str
    evidence: list[dict]
    cited_evidence_ids: list[str] = Field(
        default_factory=list
    )
    context_bytes: int
    metrics: dict | None = None


class LocalizationResult(BaseModel):

    files: list[FileCandidate]
    functions: list[FunctionCandidate]
    explanation: Explanation | None
    diagnosis_verified: Literal[False]

    history: list[dict] = Field(
        default_factory=list
    )


async def request_localization(
    report: LocalizationRequest,
) -> LocalizationResult:

    token = os.getenv("NEUROREPAIR_LAB_TOKEN")

    if not token:
        raise HTTPException(
            503,
            "Local AI engine is not configured.",
        )

    try:

        async with httpx.AsyncClient(
            timeout=httpx.Timeout(
                180.0,
                connect=5.0,
            ),
            trust_env=False,
        ) as client:

            response = await client.post(
                f"{ENGINE_URL}/api/repository/localize",
                headers={
                    "X-NeuroRepair-Lab-Token": token
                },
                json=report.model_dump(
                    exclude_none=True
                ),
            )

    except httpx.TimeoutException:

        raise HTTPException(
            504,
            "Bug localization timed out.",
        ) from None

    except httpx.RequestError:

        raise HTTPException(
            503,
            "Local AI engine is unavailable.",
        ) from None

    if response.status_code != 200:

        status = response.status_code

        if status not in (
            409, 413, 422, 503, 504
        ):
            status = 502

        raise HTTPException(
            status,
            "Unable to complete bug localization.",
        )

    try:

        return LocalizationResult.model_validate(
            response.json()
        )

    except ValueError:

        raise HTTPException(
            502,
            "Invalid localization response.",
        ) from None


@router.post(
    "/localize",
    response_model=LocalizationResult,
)
async def localize(
    report: LocalizationRequest,
):

    return await request_localization(report)
