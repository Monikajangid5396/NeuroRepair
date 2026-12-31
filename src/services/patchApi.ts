import { projectRepairEndpoint } from './projectRepairEndpoint';

import {
  parseRequirementReview,
} from './requirementReview';

import type {
  RequirementReview,
} from './requirementReview';

export interface PatchRequest {
  title: string;
  description: string;
  traceback?: string;
  language?: 'python';
}

export interface PatchResult {
  proposal_id?: string;
  requirement_review?: RequirementReview;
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
  repositoryId?: string,
): Promise<PatchResult> {

  const { url, headers } = projectRepairEndpoint(
    'propose-patch',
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
      `Patch generation failed (HTTP ${response.status}).`
    );

  }

  const result = await response.json() as PatchResult;

  if (result.requirement_review !== undefined) {

    if (
      result.status !== 'proposed' ||
      result.syntax_valid !== true ||
      result.execution_verified !== false
    ) {
      throw new Error('Unexpected requirement review.');
    }

    result.requirement_review = parseRequirementReview(
      result.requirement_review,
      {
        repositoryId,
        proposalId: result.proposal_id,
        sourceSha256: result.source_sha256,
        relativePath: result.relative_path,
      },
    );
  }

  return result;

}
