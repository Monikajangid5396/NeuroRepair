import type { CaseInput } from './behavioralApi';

export interface RequirementCase {
  function_name: string;
  args: number[];
  expected: number;
  source_line: number;
}

export interface RequirementIssue {
  source_line: number;
  reason: string;
}

export interface RequirementReview {
  repository_id: string;
  proposal_id: string;
  source_sha256: string;
  relative_path: string;
  target_function: string;
  status:
    | 'review_required'
    | 'no_explicit_requirements'
    | 'conflicting_requirements'
    | 'case_limit_exceeded';
  cases: RequirementCase[];
  issues: RequirementIssue[];
  requires_human_review: true;
}

interface ReviewBinding {
  repositoryId?: string;
  proposalId?: string;
  sourceSha256: string | null;
  relativePath: string | null;
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value);
}

function numeric(value: unknown): value is number {
  return typeof value === 'number' &&
    Number.isFinite(value) &&
    Math.abs(value) <= 1e12;
}

function lineNumber(value: unknown): value is number {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 6001;
}

export function parseRequirementReview(
  value: unknown,
  binding: ReviewBinding,
): RequirementReview | undefined {

  if (value === undefined) return undefined;

  if (
    !record(value) ||
    !binding.repositoryId ||
    !/^[0-9a-f]{32}$/.test(binding.repositoryId) ||
    !binding.proposalId ||
    !/^[0-9a-f]{32}$/.test(binding.proposalId) ||
    !binding.sourceSha256 ||
    !/^[0-9a-f]{64}$/.test(binding.sourceSha256) ||
    !binding.relativePath ||
    value.repository_id !== binding.repositoryId ||
    value.proposal_id !== binding.proposalId ||
    value.source_sha256 !== binding.sourceSha256 ||
    value.relative_path !== binding.relativePath ||
    value.requires_human_review !== true ||
    typeof value.target_function !== 'string' ||
    value.target_function.length < 1 ||
    value.target_function.length > 256 ||
    !/^[\p{ID_Start}_][\p{ID_Continue}_]*$/u
      .test(value.target_function) ||
    typeof value.status !== 'string' ||
    ![
      'review_required',
      'no_explicit_requirements',
      'conflicting_requirements',
      'case_limit_exceeded',
    ].includes(value.status) ||
    !Array.isArray(value.cases) ||
    value.cases.length > 32 ||
    !Array.isArray(value.issues) ||
    value.issues.length > 32
  ) {
    throw new Error('Invalid requirement review response.');
  }

  const seen = new Set<string>();

  let arity: number | undefined;

  for (const item of value.cases) {

    if (
      !record(item) ||
      item.function_name !== value.target_function ||
      !Array.isArray(item.args) ||
      item.args.length < 1 ||
      item.args.length > 8 ||
      !item.args.every(numeric) ||
      !numeric(item.expected) ||
      !lineNumber(item.source_line)
    ) {
      throw new Error('Invalid extracted requirement.');
    }

    if (arity !== undefined && arity !== item.args.length) {
      throw new Error('Inconsistent requirement argument count.');
    }

    arity = item.args.length;

    const key = JSON.stringify(item.args);

    if (seen.has(key)) {
      throw new Error('Duplicate extracted requirement.');
    }

    seen.add(key);
  }

  for (const issue of value.issues) {

    if (
      !record(issue) ||
      !lineNumber(issue.source_line) ||
      typeof issue.reason !== 'string' ||
      ![
        'different_target_function',
        'conflicting_expected_output',
        'too_many_requirements',
        'unsupported_numeric_requirement',
        'argument_count_mismatch',
      ].includes(issue.reason)
    ) {
      throw new Error('Invalid requirement issue.');
    }
  }

  if (
    (value.status === 'review_required') !==
    (value.cases.length > 0)
  ) {
    throw new Error('Inconsistent requirement review status.');
  }

  return value as unknown as RequirementReview;
}

export function reviewedCaseInputs(
  review: RequirementReview,
  confirmed: boolean,
): CaseInput[] {

  if (
    confirmed !== true ||
    review.status !== 'review_required' ||
    review.cases.length === 0
  ) {
    throw new Error('Review extracted requirements first.');
  }

  const rows = review.cases.map(item => ({
    args: item.args.join(', '),
    expected: String(item.expected),
  }));

  // Behavioral verification requires at least two cases.
  if (rows.length === 1) {
    rows.push({args: '', expected: ''});
  }

  return rows;
}
