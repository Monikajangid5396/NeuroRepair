import { projectRepairEndpoint } from './projectRepairEndpoint';

export interface NumericCase {
  args: number[];
  expected: number;
}

export interface CaseInput {
  args: string;
  expected: string;
}

export interface CaseResult {
  passed: boolean;
  actual: number | null;
  reason: string;
}

export interface BehavioralResult {
  status: 'behavior_passed' | 'failed' | 'not_reproduced' | 'inconclusive';
  reason: string;
  behavior_checks_passed: boolean;
  execution_verified: false;
  repository_id: string;
  proposal_id: string;
  source_sha256: string;
  relative_path: string;
  baseline: CaseResult[];
  patched: CaseResult[];
}

const MAX_NUMBER = 1e12;

function numericValue(text: string): number {

  const value = text.trim();

  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value)) {
    throw new Error('Enter valid numeric values.');
  }

  const number = Number(value);

  if (!Number.isFinite(number) || Math.abs(number) > MAX_NUMBER) {
    throw new Error('Numeric value exceeds supported limits.');
  }

  return number;
}

export function validateCases(cases: NumericCase[]) {

  if (cases.length < 2 || cases.length > 32) {
    throw new Error('Provide 2–32 test cases.');
  }

  const seen = new Set<string>();

  for (const item of cases) {

    if (!Array.isArray(item.args) ||
        item.args.length < 1 ||
        item.args.length > 8) {
      throw new Error('Each case requires 1–8 arguments.');
    }

    for (const value of [...item.args, item.expected]) {

      if (typeof value !== 'number' ||
          !Number.isFinite(value) ||
          Math.abs(value) > MAX_NUMBER) {
        throw new Error('Invalid numeric test value.');
      }
    }

    const fingerprint = JSON.stringify(item.args);

    if (seen.has(fingerprint)) {
      throw new Error('Duplicate test inputs are not allowed.');
    }

    seen.add(fingerprint);
  }
}

export function parseBehaviorCases(
  rows: CaseInput[],
): NumericCase[] {

  const cases = rows.map(row => ({
    args: row.args.split(',').map(numericValue),
    expected: numericValue(row.expected),
  }));

  validateCases(cases);

  return cases;
}

function validCaseResult(value: CaseResult): boolean {

  return Boolean(
    value &&
    typeof value.passed === 'boolean' &&
    typeof value.reason === 'string' &&
    (
      value.actual === null ||
      (
        typeof value.actual === 'number' &&
        Number.isFinite(value.actual)
      )
    )
  );
}

export async function verifyProjectBehavior(
  repositoryId: string,
  proposalId: string,
  sourceSha256: string,
  relativePath: string,
  cases: NumericCase[],
  signal?: AbortSignal,
): Promise<BehavioralResult> {

  if (!/^[0-9a-f]{32}$/.test(repositoryId) ||
      !/^[0-9a-f]{32}$/.test(proposalId)) {
    throw new Error('Invalid project or proposal identifier.');
  }

  if (!/^[0-9a-f]{64}$/.test(sourceSha256) || !relativePath) {
    throw new Error('Missing validated proposal source evidence.');
  }

  validateCases(cases);

  const { url, headers } = projectRepairEndpoint(
    'verify-behavior',
    repositoryId,
  );

  const response = await fetch(url, {
    method: 'POST',
    headers,
    cache: 'no-store',
    signal,
    body: JSON.stringify({
      proposal_id: proposalId,
      cases,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `Behavioral verification failed (HTTP ${response.status}).`
    );
  }

  const value = await response.json() as BehavioralResult;

  if (
    !value ||
    value.repository_id !== repositoryId ||
    value.proposal_id !== proposalId ||
    value.source_sha256 !== sourceSha256 ||
    value.relative_path !== relativePath ||
    value.execution_verified !== false ||
    typeof value.behavior_checks_passed !== 'boolean' ||
    typeof value.reason !== 'string' ||
    !['behavior_passed', 'failed', 'not_reproduced', 'inconclusive']
      .includes(value.status) ||
    !Array.isArray(value.baseline) ||
    !Array.isArray(value.patched) ||
    !value.baseline.every(validCaseResult) ||
    !value.patched.every(validCaseResult)
  ) {
    throw new Error('Invalid behavioral verification response.');
  }

  if (value.status !== 'inconclusive' &&
      (value.baseline.length !== cases.length ||
       value.patched.length !== cases.length)) {
    throw new Error('Behavioral test result count mismatch.');
  }

  const expectedPass =
    value.status === 'behavior_passed' &&
    value.baseline.length === cases.length &&
    value.patched.length === cases.length &&
    value.baseline.some(item => !item.passed) &&
    value.patched.every(item => item.passed);

  if (value.behavior_checks_passed !== expectedPass ||
      (value.status === 'behavior_passed' && !expectedPass)) {
    throw new Error('Inconsistent behavioral verification result.');
  }

  return value;
}
