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
): Promise<RepositoryAnalysisResult> {

  const response = await fetch(
    '/neurorepair-local-api/api/repository/analyze',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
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
