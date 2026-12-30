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

  return await response.json() as LocalizationResult;
}
