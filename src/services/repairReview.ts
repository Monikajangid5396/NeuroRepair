import type {
  VerifiedRepairResult,
} from './verifiedRepairApi';


export type ReviewDecision =
  'approved' | 'rejected';


export function createRepairReview(
  result: VerifiedRepairResult,
  decision: ReviewDecision,
  note = '',
) {

  if (
    result.status !== 'verified' ||
    result.execution_verified !== true ||
    result.applied !== false ||
    result.proposal.status !== 'proposed' ||
    result.proposal.syntax_valid !== true ||
    !result.proposal.diff ||
    !result.proposal.relative_path ||
    !result.proposal.source_sha256 ||
    !/^[a-f0-9]{64}$/.test(
      result.proposal.source_sha256
    )
  ) {

    throw new Error(
      'Only execution-verified candidates can be reviewed.'
    );

  }

  const verification = result.verification;

  const baseline = verification?.baseline;

  const patched = verification?.patched;

  if (
    !verification ||
    verification.status !== 'verified' ||
    verification.execution_verified !== true ||
    !baseline ||
    !patched ||
    baseline.status !== 'completed' ||
    patched.status !== 'completed' ||
    baseline.tests_run < 1 ||
    baseline.tests_run !== patched.tests_run ||
    !baseline.test_id_hash ||
    baseline.test_id_hash !== patched.test_id_hash ||
    baseline.failures + baseline.errors < 1 ||
    patched.failures !== 0 ||
    patched.errors !== 0
  ) {

    throw new Error(
      'Missing or inconsistent test evidence.'
    );

  }

  for (const execution of [baseline, patched]) {

    if (
      execution.skipped ||
      execution.expected_failures ||
      execution.unexpected_successes
    ) {

      throw new Error(
        'Ambiguous execution results.'
      );

    }

  }

  if (
    decision !== 'approved' &&
    decision !== 'rejected'
  ) {

    throw new Error(
      'Invalid review decision.'
    );

  }

  return {
    schema_version: 1,
    decision,
    reviewed_at: new Date().toISOString(),
    reviewer_scope: 'local_unauthenticated_review',
    note: note.trim().slice(0, 1000),

    candidate: {

      relative_path:
        result.proposal.relative_path,

      original_source_sha256:
        result.proposal.source_sha256,

      diff:
        result.proposal.diff,

      changed_lines:
        result.proposal.changed_lines,

      syntax_valid: true,

    },

    verification: {

      execution_verified: true,

      status: verification.status,

      reason: verification.reason,

      baseline: { ...baseline },

      patched: { ...patched },

    },

    applied: false,

  } as const;

}


export type RepairReview =
  ReturnType<typeof createRepairReview>;


export function getApprovedPatch(
  review: RepairReview,
): string {

  if (
    review.decision !== 'approved' ||
    review.verification.execution_verified !== true ||
    review.applied !== false ||
    !review.candidate.diff
  ) {

    throw new Error(
      'Patch export requires an approved review.'
    );

  }

  return review.candidate.diff;

}
