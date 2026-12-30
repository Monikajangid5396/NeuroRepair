import type {
  NumericClaimCheck,
} from '../types/reasoning';

const MAX_CLAIMS = 16;
const MAX_NUMBER = 10 ** 12;

const INCONCLUSIVE_REASONS = new Set([
  'invalid_claim',
  'unsupported_claim_format',
  'unsupported_numeric_claim',
  'missing_source',
  'argument_count_mismatch',
  'unsupported_function_claim',
  'missing_source_evidence',
  'incomplete_function_evidence',
  'source_evidence_mismatch',
]);

function numericOrNull(value: unknown): value is number | null {

  return value === null || (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Math.abs(value) <= MAX_NUMBER
  );
}

export function parseNumericClaimChecks(
  data: unknown,
  citedEvidence: ReadonlySet<string>,
): NumericClaimCheck[] | undefined {

  if (data === undefined) return undefined;

  if (!Array.isArray(data) || data.length > MAX_CLAIMS) {

    throw new Error('Invalid reasoning audit response.');
  }

  const checks: NumericClaimCheck[] = [];
  const seen = new Set<string>();

  for (const item of data) {

    if (
      !item ||
      typeof item !== 'object' ||
      typeof item.claim !== 'string' ||
      !item.claim.trim() ||
      /[\r\n]/.test(item.claim) ||
      new TextEncoder().encode(item.claim).length > 512 ||
      typeof item.evidence_id !== 'string' ||
      !/^E[0-9]+$/.test(item.evidence_id) ||
      !citedEvidence.has(item.evidence_id) ||
      !['original_source', 'arithmetic', 'unknown'].includes(item.scope) ||
      !['supported', 'contradicted', 'inconclusive'].includes(item.status) ||
      !numericOrNull(item.claimed_value) ||
      !numericOrNull(item.actual)
    ) {
      throw new Error('Invalid reasoning claim.');
    }

    const key = JSON.stringify([
      item.claim,
      item.evidence_id,
    ]);

    if (seen.has(key)) {

      throw new Error('Duplicate reasoning claim.');
    }

    seen.add(key);

    const numericValues =
      item.actual !== null &&
      item.claimed_value !== null;

    const matching =
      numericValues &&
      Math.abs(
        item.actual - item.claimed_value
      ) <= 1e-9;

    if (item.status === 'supported') {

      if (
        !matching ||
        item.reason !== 'numeric_match' ||
        item.scope === 'unknown'
      ) {

        throw new Error('Inconsistent supported claim.');
      }

    } else if (item.status === 'contradicted') {

      const mismatch =
        numericValues &&
        !matching &&
        item.reason === 'numeric_mismatch';

      const divisionError =
        item.reason === 'zero_division' &&
        item.actual === null &&
        item.claimed_value !== null;

      if (
        (!mismatch && !divisionError) ||
        item.scope === 'unknown'
      ) {

        throw new Error('Inconsistent contradicted claim.');
      }

    } else {

      if (
        item.actual !== null ||
        !INCONCLUSIVE_REASONS.has(item.reason)
      ) {
        throw new Error('Invalid inconclusive claim.');
      }
    }

    checks.push({
      claim: item.claim,
      evidence_id: item.evidence_id,
      scope: item.scope,
      status: item.status,
      reason: item.reason,
      claimed_value: item.claimed_value,
      actual: item.actual,
    });
  }

  return checks;
}
