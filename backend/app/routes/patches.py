from app.core.config import AI_ENGINE_URL
from app.core.config import get_lab_token
import os

from typing import Literal

import httpx

from fastapi import APIRouter, HTTPException

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)


router = APIRouter(
    prefix="/api/repository",
    tags=["Patch Generation"],
)


class PatchRequest(BaseModel):

    model_config = ConfigDict(extra="forbid")

    title: str = Field(
        min_length=1,
        max_length=200,
    )

    description: str = Field(
        min_length=1,
        max_length=6000,
    )

    traceback: str | None = Field(
        default=None,
        max_length=16000,
    )

    language: Literal["python"] = "python"

    @field_validator("title", "description")
    @classmethod
    def reject_blank(cls, value: str):

        value = value.strip()

        if not value:
            raise ValueError("Text cannot be empty.")

        return value


class PatchResult(BaseModel):

    status: Literal[
        "proposed",
        "rejected",
        "abstained",
    ]

    reason: str

    relative_path: str | None = None

    source_sha256: str | None = None

    symbol_id: str | None = None

    body_start_line: int | None = None

    body_end_line: int | None = None

    diff: str | None = None

    changed_lines: int = Field(
        default=0,
        ge=0,
    )

    syntax_valid: bool = False

    execution_verified: Literal[False]

    @model_validator(mode="after")
    def validate_proposal(self):

        if self.status == "proposed":

            if (
                not self.diff
                or not self.relative_path
                or not self.syntax_valid
                or self.changed_lines < 1
            ):
                raise ValueError(
                    "Incomplete patch proposal."
                )

        return self


async def request_patch(
    report: PatchRequest,
    transport=None,
):

    token = get_lab_token()

    if not token:

        raise HTTPException(
            503,
            "Local AI engine is not configured.",
        )

    try:

        async with httpx.AsyncClient(
            timeout=httpx.Timeout(
                180,
                connect=5,
            ),
            trust_env=False,
            transport=transport,
        ) as client:

            response = await client.post(
                f"{AI_ENGINE_URL}"
                "/api/repository/propose-patch",
                headers={
                    "X-NeuroRepair-Lab-Token": token,
                },
                json=report.model_dump(
                    exclude_none=True
                ),
            )

    except httpx.TimeoutException:

        raise HTTPException(
            504,
            "Patch generation timed out.",
        ) from None

    except httpx.RequestError:

        raise HTTPException(
            503,
            "AI engine unavailable.",
        ) from None

    if response.status_code != 200:

        status = response.status_code

        if status not in (
            409,
            413,
            422,
            503,
            504,
        ):
            status = 502

        raise HTTPException(
            status,
            "Unable to generate patch.",
        )

    try:

        return PatchResult.model_validate(
            response.json()
        )

    except ValueError:

        raise HTTPException(
            502,
            "Invalid patch response.",
        ) from None


@router.post(
    "/propose-patch",
    response_model=PatchResult,
)
async def propose_patch(
    report: PatchRequest,
):

    return await request_patch(report)
