from app.core.config import execution_enabled
from app.core.config import AI_ENGINE_URL
from app.core.config import get_lab_token
import os

from typing import Literal

import httpx

from fastapi import (
    APIRouter,
    HTTPException,
    Response,
)

from pydantic import (
    BaseModel,
    ConfigDict,
    StrictBool,
    Field,
    model_validator,
)

from app.routes.patches import PatchRequest


router = APIRouter(
    prefix="/api/repository",
    tags=["Verified Repair"],
)


class RepairRequest(BaseModel):

    model_config = ConfigDict(extra="forbid")

    report: PatchRequest

    verify: StrictBool


class TestExecution(BaseModel):

    status: str

    tests_run: int = Field(default=0, ge=0)

    test_id_hash: str | None = None

    failures: int = Field(default=0, ge=0)

    errors: int = Field(default=0, ge=0)

    skipped: int = Field(default=0, ge=0)

    expected_failures: int = Field(default=0, ge=0)

    unexpected_successes: int = Field(default=0, ge=0)


class RepairProposal(BaseModel):

    status: str

    reason: str

    relative_path: str | None = None

    source_sha256: str | None = None

    diff: str | None = None

    changed_lines: int = Field(default=0, ge=0)

    syntax_valid: bool = False


class VerificationResult(BaseModel):

    status: str

    reason: str

    execution_verified: bool

    baseline: TestExecution | None = None

    patched: TestExecution | None = None


class RepairResult(BaseModel):

    status: str

    reason: str

    proposal: RepairProposal

    execution_verified: bool

    verification: VerificationResult | None = None

    applied: Literal[False]

    @model_validator(mode="after")
    def validate_verified_result(self):

        if self.execution_verified != (
            self.status == "verified"
        ):
            raise ValueError(
                "Inconsistent repair status."
            )

        if not self.execution_verified:
            return self

        result = self.verification

        if (
            result is None
            or not result.execution_verified
            or result.status != "verified"
            or result.baseline is None
            or result.patched is None
        ):
            raise ValueError(
                "Missing verification evidence."
            )

        baseline = result.baseline
        patched = result.patched

        if (
            baseline.status != "completed"
            or patched.status != "completed"
            or baseline.tests_run < 1
            or baseline.tests_run != patched.tests_run
            or not baseline.test_id_hash
            or baseline.test_id_hash != patched.test_id_hash
            or baseline.failures + baseline.errors < 1
            or patched.failures != 0
            or patched.errors != 0
        ):
            raise ValueError(
                "Invalid baseline or patched results."
            )

        for execution in (baseline, patched):

            if (
                execution.skipped
                or execution.expected_failures
                or execution.unexpected_successes
            ):
                raise ValueError(
                    "Ambiguous test outcome."
                )

        if (
            self.proposal.status != "proposed"
            or not self.proposal.syntax_valid
            or not self.proposal.diff
        ):
            raise ValueError(
                "Missing validated patch."
            )

        return self


async def request_verified_repair(
    request: RepairRequest,
    transport=None,
):

    if not execution_enabled():

        raise HTTPException(
            503,
            "Local execution verification is disabled.",
        )

    if not request.verify:

        raise HTTPException(
            422,
            "Explicit verification consent is required.",
        )

    token = get_lab_token()

    if not token:

        raise HTTPException(
            503,
            "AI engine is not configured.",
        )

    try:

        async with httpx.AsyncClient(
            timeout=httpx.Timeout(
                240,
                connect=5,
            ),
            trust_env=False,
            transport=transport,
        ) as client:

            response = await client.post(
                f"{AI_ENGINE_URL}"
                "/api/repository/repair",
                headers={
                    "X-NeuroRepair-Lab-Token": token,
                },
                json=request.model_dump(
                    exclude_none=True
                ),
            )

    except httpx.TimeoutException:

        raise HTTPException(
            504,
            "Repair verification timed out.",
        ) from None

    except httpx.RequestError:

        raise HTTPException(
            503,
            "Local AI engine unavailable.",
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
            "Unable to complete repair verification.",
        )

    try:

        return RepairResult.model_validate(
            response.json()
        )

    except ValueError:

        raise HTTPException(
            502,
            "Invalid execution verification response.",
        ) from None


@router.post(
    "/repair",
    response_model=RepairResult,
)
async def verify_repair(
    request: RepairRequest,
    response: Response,
):

    response.headers["Cache-Control"] = "no-store"

    return await request_verified_repair(request)
