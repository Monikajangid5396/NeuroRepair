export interface PatchRequest {
  title: string;
  description: string;
  traceback?: string;
  language?: 'python';
}

export interface PatchResult {
  status: 'proposed' | 'rejected' | 'abstained';
  reason: string;
  relative_path: string | null;
  source_sha256: string | null;
  symbol_id: string | null;
  body_start_line: number | null;
  body_end_line: number | null;
  diff: string | null;
  changed_lines: number;
  syntax_valid: boolean;
  execution_verified: false;
}

export async function generatePatch(
  report: PatchRequest,
): Promise<PatchResult> {

  const response = await fetch(
    '/neurorepair-local-api/api/repository/propose-patch',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(report),
    },
  );

  if (!response.ok) {

    throw new Error(
      `Patch generation failed (HTTP ${response.status}).`
    );

  }

  return await response.json() as PatchResult;

}
