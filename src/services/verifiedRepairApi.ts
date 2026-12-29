import type { PatchRequest } from './patchApi';

export interface TestExecution {
  status: string;
  tests_run: number;
  test_id_hash: string | null;
  failures: number;
  errors: number;
  skipped: number;
  expected_failures: number;
  unexpected_successes: number;
}

export interface VerifiedRepairResult {
  status: string;
  reason: string;
  execution_verified: boolean;
  applied: false;
  proposal: {
    status: string;
    relative_path: string | null;
    diff: string | null;
    changed_lines: number;
    syntax_valid: boolean;
    source_sha256: string | null;
  };
  verification: {
    status: string;
    reason: string;
    execution_verified: boolean;
    baseline: TestExecution | null;
    patched: TestExecution | null;
  } | null;
}

export async function getExecutionCapability(
  signal?: AbortSignal,
): Promise<boolean> {

  const response = await fetch(
    '/neurorepair-local-api/capabilities',
    {
      cache: 'no-store',
      signal,
    },
  );

  if (!response.ok) {
    throw new Error('Unable to check execution capability.');
  }

  const data = await response.json();

  if (
    !data ||
    typeof data.executionEnabled !== 'boolean'
  ) {
    throw new Error('Invalid execution capability.');
  }

  return data.executionEnabled;
}


export async function verifyRepair(
  report: PatchRequest,
): Promise<VerifiedRepairResult> {

  const response = await fetch(
    '/neurorepair-local-api/api/repository/repair',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-NeuroRepair-Verify': '1',
      },
      body: JSON.stringify({
        report,
        verify: true,
      }),
    },
  );

  if (!response.ok) {

    throw new Error(
      `Repair verification failed (HTTP ${response.status}).`
    );

  }

  return await response.json() as VerifiedRepairResult;
}
