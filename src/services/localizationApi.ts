import { parseNumericClaimChecks } from './reasoningAudit';
import type { NumericClaimCheck } from '../types/reasoning';
import { projectRepairEndpoint } from './projectRepairEndpoint';

export interface LocalizationRequest {
  title: string;
  description: string;
  traceback?: string;
  explain: boolean;
}

export interface FileCandidate {
  relative_path: string;
  score: number;
  reasons: string[];
}

export interface FunctionCandidate extends FileCandidate {
  qualified_name: string;
  start_line: number;
  end_line: number;
}

export interface LocalizationResult {
  files: FileCandidate[];
  functions: FunctionCandidate[];
  diagnosis_verified: false;
  explanation: {
    answer: string;
    evidence: Record<string, unknown>[];
    cited_evidence_ids: string[];
    numeric_claim_checks?: NumericClaimCheck[];
    context_bytes: number;
  } | null;
}

export async function localizeBug(
  report: LocalizationRequest,
  repositoryId?: string,
): Promise<LocalizationResult> {

  const { url, headers } = projectRepairEndpoint(
    'localize',
    repositoryId,
  );

  const response = await fetch(
    url,
    {
      method: 'POST',
      headers,
      cache: 'no-store',
      body: JSON.stringify(report),
    },
  );

  if (!response.ok) {
    throw new Error(
      `Bug localization failed (HTTP ${response.status}).`
    );
  }

  const result =
    await response.json() as LocalizationResult;

  if (
    result.explanation &&
    result.explanation.numeric_claim_checks !== undefined
  ) {

    const explanation = result.explanation;

    if (
      !Array.isArray(explanation.evidence) ||
      !Array.isArray(explanation.cited_evidence_ids)
    ) {
      throw new Error('Invalid localization evidence.');
    }

    const retrieved = new Set(
      explanation.evidence.map(
        item => item?.evidence_id
      )
    );

    const cited = new Set(
      explanation.cited_evidence_ids
    );

    if ([...cited].some(id => !retrieved.has(id))) {

      throw new Error(
        'Localization cites unknown evidence.'
      );
    }

    explanation.numeric_claim_checks =
      parseNumericClaimChecks(
        explanation.numeric_claim_checks,
        cited,
      );
  }

  return result;
}
