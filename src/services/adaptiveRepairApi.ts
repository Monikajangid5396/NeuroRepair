import { projectRepairEndpoint } from './projectRepairEndpoint';

import {
  validateCases,
  type NumericCase,
  type CaseResult,
} from './behavioralApi';

export type AdaptiveStatus =
  | 'behavior_passed'
  | 'exhausted'
  | 'inconclusive'
  | 'not_reproduced'
  | 'duplicate_candidate'
  | 'candidate_rejected';

export interface AttemptVerification {
  status:
    | 'behavior_passed'
    | 'failed'
    | 'not_reproduced'
    | 'inconclusive';
  reason: string;
  behavior_checks_passed: boolean;
  execution_verified: false;
  baseline: CaseResult[];
  patched: CaseResult[];
}

export interface AdaptiveAttempt {
  attempt: number;
  origin: 'initial' | 'neural' | 'symbolic';
  relative_path: string;
  source_sha256: string;
  diff: string;
  changed_lines: number;
  syntax_valid: true;
  verification: AttemptVerification;
}

export interface AdaptiveRepairResult {
  repository_id: string;
  proposal_id: string;
  relative_path: string;
  source_sha256: string;
  target_function: string;
  status: AdaptiveStatus;
  reason: string;
  refinement_requests: number;
  symbolic_requests: number;
  behavior_checks_passed: boolean;
  execution_verified: false;
  applied: false;
  cases: NumericCase[];
  attempts: AdaptiveAttempt[];
}

function invalid(): never {

  throw new Error('Invalid adaptive repair response.');
}

function checkCaseResult(
  result: CaseResult,
  expected: number,
) {

  if (
    !result ||
    typeof result.passed !== 'boolean' ||
    typeof result.reason !== 'string'
  ) {
    invalid();
  }

  if (result.actual === null) {

    if (
      result.passed ||
      result.reason !== 'zero_division'
    ) {
      invalid();
    }

    return;
  }

  if (
    typeof result.actual !== 'number' ||
    !Number.isFinite(result.actual) ||
    Math.abs(result.actual) > 1e12
  ) {
    invalid();
  }

  const matched =
    Math.abs(result.actual - expected) <= 1e-9;

  if (
    result.passed !== matched ||
    result.reason !== (
      matched ? 'matched' : 'incorrect_value'
    )
  ) {
    invalid();
  }
}

function checkVerification(
  value: AttemptVerification,
  cases: NumericCase[],
) {

  if (
    !value ||
    typeof value.reason !== 'string' ||
    value.execution_verified !== false ||
    typeof value.behavior_checks_passed !== 'boolean' ||
    !Array.isArray(value.baseline) ||
    !Array.isArray(value.patched)
  ) {
    invalid();
  }

  if (value.status === 'inconclusive') {

    if (
      value.behavior_checks_passed ||
      value.baseline.length !== 0 ||
      value.patched.length !== 0
    ) {
      invalid();
    }

    return;
  }

  if (
    value.baseline.length !== cases.length ||
    value.patched.length !== cases.length
  ) {
    invalid();
  }

  cases.forEach((item, index) => {

    checkCaseResult(
      value.baseline[index],
      item.expected,
    );

    checkCaseResult(
      value.patched[index],
      item.expected,
    );
  });

  const expectedStatus =
    value.baseline.every(row => row.passed)
      ? 'not_reproduced'
      : value.patched.every(row => row.passed)
        ? 'behavior_passed'
        : 'failed';

  if (
    value.status !== expectedStatus ||
    value.behavior_checks_passed !== (
      expectedStatus === 'behavior_passed'
    )
  ) {
    invalid();
  }
}

export async function runProjectAdaptiveRepair(
  repositoryId: string,
  proposalId: string,
  sourceSha256: string,
  relativePath: string,
  cases: NumericCase[],
  confirmed: boolean,
  signal?: AbortSignal,
): Promise<AdaptiveRepairResult> {

  if (confirmed !== true) {

    throw new Error('Review and confirm the test cases first.');
  }

  if (
    !/^[0-9a-f]{32}$/.test(repositoryId) ||
    !/^[0-9a-f]{32}$/.test(proposalId) ||
    !/^[0-9a-f]{64}$/.test(sourceSha256) ||
    !relativePath
  ) {
    throw new Error('Invalid proposal identity.');
  }

  validateCases(cases);

  if (
    cases.some(
      item => item.args.length !== cases[0].args.length
    )
  ) {
    throw new Error('All cases must use the same argument count.');
  }

  // Capture an independent copy before asynchronous work.
  const fixedCases = cases.map(item => ({
    args: [...item.args],
    expected: item.expected,
  }));

  const { url, headers } = projectRepairEndpoint(
    'adaptive-repair',
    repositoryId,
  );

  const response = await fetch(url, {

    method: 'POST',
    headers,
    cache: 'no-store',
    signal,

    body: JSON.stringify({
      proposal_id: proposalId,
      confirmed: true,
      cases: fixedCases,
    }),

  });

  if (response.status === 409) {

    throw new Error(
      'Adaptive repair is busy or this proposal was already used. ' +
      'A fresh proposal may be required.'
    );
  }

  if (!response.ok) {

    throw new Error(
      `Adaptive repair failed (HTTP ${response.status}).`
    );
  }

  const value =
    await response.json() as AdaptiveRepairResult;

  if (
    !value ||
    value.repository_id !== repositoryId ||
    value.proposal_id !== proposalId ||
    value.source_sha256 !== sourceSha256 ||
    value.relative_path !== relativePath ||
    typeof value.target_function !== 'string' ||
    !value.target_function.trim() ||
    value.execution_verified !== false ||
    value.applied !== false ||
    typeof value.reason !== 'string' ||
    typeof value.behavior_checks_passed !== 'boolean' ||
    !Array.isArray(value.cases) ||
    !Array.isArray(value.attempts) ||
    !Number.isInteger(value.refinement_requests) ||
    value.refinement_requests < 0 ||
    value.refinement_requests > 1 ||
    !Number.isInteger(value.symbolic_requests) ||
    value.symbolic_requests < 0 ||
    value.symbolic_requests > 1 ||
    value.refinement_requests + value.symbolic_requests > 2 ||
    (value.symbolic_requests === 1 &&
      value.refinement_requests !== 1) ||
    value.attempts.length > 3 ||
    ![
      'behavior_passed',
      'exhausted',
      'inconclusive',
      'not_reproduced',
      'duplicate_candidate',
      'candidate_rejected',
    ].includes(value.status)
  ) {
    invalid();
  }

  if (
    value.cases.length !== fixedCases.length ||
    value.cases.some((item, index) =>
      !item ||
      item.expected !== fixedCases[index].expected ||
      !Array.isArray(item.args) ||
      item.args.length !== fixedCases[index].args.length ||
      item.args.some(
        (arg, i) => arg !== fixedCases[index].args[i]
      )
    )
  ) {
    invalid();
  }

  const diffs = new Set<string>();

  value.attempts.forEach((attempt, index) => {

    if (
      !attempt ||
      attempt.attempt !== index + 1 ||
      !['initial', 'neural', 'symbolic'].includes(attempt.origin) ||
      (index === 0 && attempt.origin !== 'initial') ||
      (index > 0 && attempt.origin === 'initial') ||
      (attempt.origin === 'neural' && index !== 1) ||
      (attempt.origin === 'symbolic' &&
        index !== value.attempts.length - 1) ||
      attempt.relative_path !== relativePath ||
      attempt.source_sha256 !== sourceSha256 ||
      attempt.syntax_valid !== true ||
      typeof attempt.diff !== 'string' ||
      !attempt.diff ||
      attempt.diff.length > 131072 ||
      diffs.has(attempt.diff) ||
      !Number.isInteger(attempt.changed_lines) ||
      attempt.changed_lines < 1 ||
      attempt.changed_lines > 12
    ) {
      invalid();
    }

    diffs.add(attempt.diff);

    checkVerification(
      attempt.verification,
      fixedCases,
    );

    if (
      index < value.attempts.length - 1 &&
      attempt.verification.status !== 'failed'
    ) {
      invalid();
    }

    if (
      index > 0 &&
      attempt.verification.status !== 'inconclusive' &&
      JSON.stringify(attempt.verification.baseline) !==
        JSON.stringify(
          value.attempts[0].verification.baseline
        )
    ) {
      invalid();
    }
  });

  const last = value.attempts.at(-1);
  const count = value.attempts.length;

  const neuralChecked = value.attempts.filter(
    item => item.origin === 'neural'
  ).length;

  const symbolicChecked = value.attempts.filter(
    item => item.origin === 'symbolic'
  ).length;

  const totalRequests =
    value.refinement_requests + value.symbolic_requests;

  if (
    neuralChecked > value.refinement_requests ||
    symbolicChecked > value.symbolic_requests ||
    totalRequests < Math.max(0, count - 1) ||
    (count === 0 && totalRequests !== 0)
  ) {
    invalid();
  }

  const latestChecked =
    value.symbolic_requests === 1
      ? symbolicChecked === 1
      : value.refinement_requests === 1
        ? neuralChecked === 1
        : count === 1;

  if (
    value.behavior_checks_passed !== (
      value.status === 'behavior_passed'
    )
  ) {
    invalid();
  }

  switch (value.status) {

    case 'behavior_passed':
    case 'not_reproduced':

      if (
        last?.verification.status !== value.status ||
        !latestChecked
      ) {
        invalid();
      }

      break;

    case 'exhausted':

      if (
        totalRequests !== 2 ||
        !latestChecked ||
        last?.verification.status !== 'failed'
      ) {
        invalid();
      }

      break;

    case 'duplicate_candidate':
    case 'candidate_rejected':

      if (
        count < 1 ||
        totalRequests < 1 ||
        latestChecked ||
        last?.verification.status !== 'failed'
      ) {
        invalid();
      }

      break;

    case 'inconclusive':

      if (
        last &&
        !['failed', 'inconclusive'].includes(
          last.verification.status
        )
      ) {
        invalid();
      }

      break;
  }

  return value;
}
