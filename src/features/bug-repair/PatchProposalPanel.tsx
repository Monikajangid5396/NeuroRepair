import { BehavioralVerificationPanel } from './BehavioralVerificationPanel';
import { useState } from 'react';

import {
  GitCompare,
  Loader2,
  Copy,
} from 'lucide-react';

import {
  generatePatch,
} from '../../services/patchApi';

import type {
  PatchRequest,
  PatchResult,
} from '../../services/patchApi';


interface Props {
  report: PatchRequest;
  repositoryId?: string;
}


export function PatchProposalPanel({
  report,
  repositoryId,
}: Props) {

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState('');

  const [copied, setCopied] = useState(false);

  const [result, setResult] =
    useState<PatchResult | null>(null);

  async function propose() {

    if (loading) return;

    setLoading(true);
    setError('');
    setResult(null);
    setCopied(false);

    try {

      const response = await generatePatch(report, repositoryId);

      setResult(response);

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Patch generation failed.'
      );

    } finally {

      setLoading(false);

    }
  }

  async function copyDiff() {

    if (!result?.diff) return;

    try {

      await navigator.clipboard.writeText(
        result.diff
      );

      setCopied(true);

    } catch {

      setError('Unable to copy the diff.');

    }
  }

  return (

    <section className="rounded-xl border border-[var(--nr-border)] p-4 space-y-4">

      <div className="flex items-center gap-2">

        <GitCompare className="w-5 h-5" />

        <h3 className="font-semibold">
          Proposed AI patch
        </h3>

      </div>

      <p className="text-sm text-[var(--nr-fg-muted)]">
        Generate a candidate fix for the analyzed bug.
        The original repository remains unchanged.
      </p>

      <div className="text-xs text-[var(--nr-fg-muted)]">
        Report: {report.title}
      </div>

      <button
        type="button"
        disabled={loading}
        onClick={propose}
        className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm text-white disabled:opacity-50"
      >

        {loading && (
          <Loader2 className="w-4 h-4 animate-spin" />
        )}

        {loading
          ? 'Generating patch...'
          : 'Generate proposed patch'}

      </button>

      {error && (

        <div
          role="alert"
          className="rounded-lg bg-red-500/10 p-3 text-sm text-red-500"
        >
          {error}
        </div>

      )}

      {result && (

        <div
          className="space-y-4"
          aria-live="polite"
        >

          <div className="space-y-1">

            <p className="font-semibold">
              Status: {result.status}
            </p>

            <p className="text-sm">
              {result.reason}
            </p>

          </div>

          {result.status === 'proposed' && (

            <>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">

                <div className="rounded-lg border border-[var(--nr-border)] p-3">

                  <p className="text-xs text-[var(--nr-fg-muted)]">
                    Target file
                  </p>

                  <p className="text-sm font-mono break-all">
                    {result.relative_path}
                  </p>

                </div>

                <div className="rounded-lg border border-[var(--nr-border)] p-3">

                  <p className="text-xs text-[var(--nr-fg-muted)]">
                    Changed lines
                  </p>

                  <p className="font-semibold">
                    {result.changed_lines}
                  </p>

                </div>

                <div className="rounded-lg border border-[var(--nr-border)] p-3">

                  <p className="text-xs text-[var(--nr-fg-muted)]">
                    Syntax validation
                  </p>

                  <p className="font-semibold text-green-600">
                    {result.syntax_valid ? 'Passed' : 'Failed'}
                  </p>

                </div>

              </div>

              <div className="rounded-lg border border-[var(--nr-border)] overflow-hidden">

                <div className="flex items-center justify-between p-3 border-b border-[var(--nr-border)]">

                  <span className="text-sm font-medium">
                    Proposed code diff
                  </span>

                  <button
                    type="button"
                    onClick={copyDiff}
                    className="flex items-center gap-2 text-xs"
                  >

                    <Copy className="w-4 h-4" />

                    {copied ? 'Copied' : 'Copy diff'}

                  </button>

                </div>

                <div className="overflow-auto font-mono text-xs">

                  {result.diff?.split('\n').map((line, index) => (

                    <div
                      key={index}
                      className={`px-3 py-1 whitespace-pre ${
                        line.startsWith('+') && !line.startsWith('+++')
                          ? 'bg-green-500/10 text-green-600'
                          : line.startsWith('-') && !line.startsWith('---')
                            ? 'bg-red-500/10 text-red-500'
                            : 'text-[var(--nr-fg)]'
                      }`}
                    >

                      {line || ' '}

                    </div>

                  ))}

                </div>

              </div>

              <div className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-600">

                {result.syntax_valid
                  ? 'Static syntax validation passed. '
                  : 'Static syntax validation did not pass. '}
                {repositoryId
                  ? 'Imported source execution is disabled. '
                  : 'Execution verification is pending. '}
                This patch has not been applied.

              </div>

              {repositoryId &&
               result.proposal_id &&
               result.source_sha256 &&
               result.relative_path && (

                <BehavioralVerificationPanel
                  key={result.proposal_id}
                  repositoryId={repositoryId}
                  proposalId={result.proposal_id}
                  sourceSha256={result.source_sha256}
                  relativePath={result.relative_path}
                  requirementReview={result.requirement_review}
                />

              )}

            </>

          )}

        </div>

      )}

    </section>

  );

}
