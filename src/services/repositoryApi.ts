import type { NumericClaimCheck } from '../types/reasoning';

export interface RepositoryEvidence {

  evidence_id: string;

  relative_path: string;

  start_line: number;

  end_line: number;

  reason: string;
}

export interface RepositoryAnalysisResult {

  answer: string;

  evidence: RepositoryEvidence[];

  cited_evidence_ids: string[];

  numeric_claim_checks?: NumericClaimCheck[];

  context_bytes: number;

  selected_context_budget: number;

  metrics: {

    model: string;

    input_tokens: number;

    output_tokens: number;

    total_time: number;

  } | null;
}

export async function analyzeRepository(
  question: string,
  signal?: AbortSignal,
  repositoryId?: string,
): Promise<RepositoryAnalysisResult> {

  if (repositoryId !== undefined &&
      !/^[0-9a-f]{32}$/.test(repositoryId)) {
    throw new Error('Invalid registered repository ID.');
  }

  const endpoint = repositoryId === undefined
    ? '/neurorepair-local-api/api/repository/analyze'
    : `/neurorepair-local-api/api/projects/${repositoryId}/analyze`;

  const response = await fetch(
    endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(repositoryId === undefined ? {} : {
          'X-NeuroRepair-Project': '1',
        }),
      },
      body: JSON.stringify({
        question,
      }),
      signal,
    },
  );

  const data = await response.json();

  if (!response.ok) {

    throw new Error(
      typeof data.detail === 'string'
        ? data.detail
        : 'Repository analysis failed.',
    );
  }

  if (
    typeof data.answer !== 'string' ||
    !Array.isArray(data.evidence)
  ) {
    throw new Error('Invalid repository analysis result.');
  }

  return data as RepositoryAnalysisResult;
}
