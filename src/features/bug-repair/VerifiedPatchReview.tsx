import { useState } from 'react';

import {
  CheckCircle,
  Download,
  FileCheck,
  XCircle,
} from 'lucide-react';

import {
  createRepairReview,
  getApprovedPatch,
} from '../../services/repairReview';

import type {
  RepairReview,
  ReviewDecision,
} from '../../services/repairReview';

import type {
  VerifiedRepairResult,
} from '../../services/verifiedRepairApi';


function downloadFile(
  filename: string,
  content: string,
  contentType: string,
) {

  const blob = new Blob(
    [content],
    { type: contentType },
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);

  link.click();

  link.remove();

  window.setTimeout(
    () => URL.revokeObjectURL(url),
    1000,
  );

}


export function VerifiedPatchReview({
  result,
}: {
  result: VerifiedRepairResult;
}) {

  const [confirmed, setConfirmed] = useState(false);

  const [note, setNote] = useState('');

  const [review, setReview] =
    useState<RepairReview | null>(null);

  const [error, setError] = useState('');

  function decide(
    decision: ReviewDecision,
  ) {

    if (review) return;

    if (
      decision === 'approved' &&
      !confirmed
    ) return;

    try {

      setError('');

      setReview(
        createRepairReview(
          result,
          decision,
          note,
        )
      );

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to record review.'
      );

    }

  }

  function exportPatch() {

    if (!review) return;

    try {

      setError('');

      downloadFile(
        'neurorepair-verified.patch',
        getApprovedPatch(review),
        'text/x-diff',
      );

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Patch export failed.'
      );

    }

  }

  function exportReview() {

    if (!review) return;

    downloadFile(
      'neurorepair-review.json',
      JSON.stringify(review, null, 2),
      'application/json',
    );

  }

  return (

    <section className="rounded-xl border border-[var(--nr-border)] p-4 space-y-4">

      <div className="flex items-center gap-2">

        <FileCheck className="w-5 h-5" />

        <h3 className="font-semibold">
          Human Review
        </h3>

      </div>

      <p className="text-sm text-[var(--nr-fg-muted)]">

        Review the exact execution-verified candidate
        before approving it for export.

        This decision is local to this page.
        No source file is automatically modified.

      </p>

      <p className="font-mono text-xs break-all">

        Target: {result.proposal.relative_path}

      </p>

      <div className="space-y-1">

        <p className="text-xs text-[var(--nr-fg-muted)]">
          Original source SHA-256
        </p>

        <p className="font-mono text-xs break-all">
          {result.proposal.source_sha256}
        </p>

      </div>

      {!review ? (

        <>

          <label className="block space-y-2">

            <span className="text-sm font-medium">
              Review note (optional)
            </span>

            <textarea
              value={note}
              maxLength={1000}
              rows={3}
              onChange={e => setNote(e.target.value)}
              placeholder="Record your review observations."
              className="w-full rounded-lg border border-[var(--nr-border)] bg-[var(--nr-surface)] p-3 text-sm"
            />

          </label>

          <label className="flex items-start gap-2 text-sm">

            <input
              type="checkbox"
              checked={confirmed}
              onChange={e => setConfirmed(e.target.checked)}
            />

            <span>
              I have reviewed this candidate diff and
              its execution evidence.
            </span>

          </label>

          <div className="flex flex-wrap gap-2">

            <button
              type="button"
              disabled={!confirmed}
              onClick={() => decide('approved')}
              className="flex items-center gap-2 rounded-lg bg-green-600 text-white px-4 py-2 text-sm disabled:opacity-50"
            >

              <CheckCircle className="w-4 h-4" />

              Approve for export

            </button>

            <button
              type="button"
              onClick={() => decide('rejected')}
              className="flex items-center gap-2 rounded-lg border border-red-500/40 text-red-500 px-4 py-2 text-sm"
            >

              <XCircle className="w-4 h-4" />

              Reject candidate

            </button>

          </div>

        </>

      ) : (

        <div className="space-y-3">

          <div className={`rounded-lg p-3 text-sm ${
            review.decision === 'approved'
              ? 'bg-green-500/10 text-green-600'
              : 'bg-red-500/10 text-red-500'
          }`}>

            <p className="font-semibold">

              {review.decision === 'approved'
                ? 'Approved for manual export'
                : 'Candidate rejected'}

            </p>

            <p>
              Source modification: None
            </p>

          </div>

          <div className="flex flex-wrap gap-2">

            {review.decision === 'approved' && (

              <button
                type="button"
                onClick={exportPatch}
                className="flex items-center gap-2 rounded-lg bg-blue-600 text-white px-4 py-2 text-sm"
              >

                <Download className="w-4 h-4" />

                Download verified patch

              </button>

            )}

            <button
              type="button"
              onClick={exportReview}
              className="flex items-center gap-2 rounded-lg border border-[var(--nr-border)] px-4 py-2 text-sm"
            >

              <Download className="w-4 h-4" />

              Download review record

            </button>

            <button
              type="button"
              onClick={() => {
                setReview(null);
                setConfirmed(false);
                setError('');
              }}
              className="rounded-lg border border-[var(--nr-border)] px-4 py-2 text-sm"
            >

              Review again

            </button>

          </div>

        </div>

      )}

      {error && (

        <p
          role="alert"
          className="text-sm text-red-500"
        >
          {error}
        </p>

      )}

    </section>

  );

}
