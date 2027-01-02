"""Validation and preservation of AI reasoning audit metadata."""

from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_serializer,
    model_validator,
)


MAX_NUMERIC_VALUE = 10 ** 12

INCONCLUSIVE_REASONS = frozenset({
    "invalid_claim",
    "unsupported_claim_format",
    "unsupported_numeric_claim",
    "missing_source",
    "argument_count_mismatch",
    "unsupported_function_claim",
    "missing_source_evidence",
    "incomplete_function_evidence",
    "source_evidence_mismatch",
})


class NumericClaimCheck(BaseModel):

    model_config = ConfigDict(
        strict=True,
        extra="forbid",
        allow_inf_nan=False,
    )

    claim: str = Field(min_length=1, max_length=512)

    evidence_id: str = Field(pattern=r"^E[0-9]+$")

    scope: Literal[
        "original_source",
        "arithmetic",
        "unknown",
    ]

    status: Literal[
        "supported",
        "contradicted",
        "inconclusive",
    ]

    reason: str

    claimed_value: int | float | None
    actual: int | float | None

    @model_validator(mode="after")
    def validate_claim(self):

        if (
            not self.claim.strip()
            or "\n" in self.claim
            or "\r" in self.claim
            or len(self.claim.encode("utf-8")) > 512
        ):
            raise ValueError("Invalid claim text.")

        for value in (self.actual, self.claimed_value):

            if value is not None:

                if abs(value) > MAX_NUMERIC_VALUE:
                    raise ValueError(
                        "Numeric claim exceeds limits."
                    )

        complete = (
            self.actual is not None
            and self.claimed_value is not None
        )

        matching = (
            complete
            and abs(
                self.actual - self.claimed_value
            ) <= 1e-9
        )

        if self.status == "supported":

            if (
                not matching
                or self.reason != "numeric_match"
                or self.scope == "unknown"
            ):
                raise ValueError(
                    "Inconsistent supported claim."
                )

        elif self.status == "contradicted":

            mismatch = (
                complete
                and not matching
                and self.reason == "numeric_mismatch"
            )

            division_error = (
                self.reason == "zero_division"
                and self.actual is None
                and self.claimed_value is not None
            )

            if (
                not (mismatch or division_error)
                or self.scope == "unknown"
            ):
                raise ValueError(
                    "Inconsistent contradicted claim."
                )

        else:

            if (
                self.actual is not None
                or self.reason not in INCONCLUSIVE_REASONS
            ):
                raise ValueError(
                    "Invalid inconclusive claim."
                )

        return self


class ReasoningAuditEnvelope(BaseModel):

    numeric_claim_checks: list[NumericClaimCheck] = Field(
        default_factory=list,
        max_length=16,
    )

    @model_serializer(mode="wrap")
    def preserve_optional_audit(self, handler):

        data = handler(self)

        if "numeric_claim_checks" not in self.model_fields_set:
            data.pop("numeric_claim_checks", None)

        return data

    @model_validator(mode="after")
    def validate_audit_references(self):

        if not self.numeric_claim_checks:
            return self

        cited = set(self.cited_evidence_ids)

        retrieved = {
            (
                item.get("evidence_id")
                if isinstance(item, dict)
                else item.evidence_id
            )
            for item in self.evidence
        }

        seen = set()

        for item in self.numeric_claim_checks:

            if (
                item.evidence_id not in cited
                or item.evidence_id not in retrieved
            ):
                raise ValueError(
                    "Numeric claim references unknown evidence."
                )

            fingerprint = (
                item.claim,
                item.evidence_id,
            )

            if fingerprint in seen:
                raise ValueError(
                    "Duplicate numeric audit claim."
                )

            seen.add(fingerprint)

        return self
