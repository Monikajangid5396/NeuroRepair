import { NumericClaimChecksPanel } from '../../components/shared/NumericClaimChecksPanel';
import { VerifiedRepairPanel } from './VerifiedRepairPanel';
import { PatchProposalPanel } from './PatchProposalPanel';
import type { PatchRequest } from '../../services/patchApi';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { Bug, Loader2 } from 'lucide-react';

import {
  localizeBug,
} from '../../services/localizationApi';

import type {
  LocalizationResult,
} from '../../services/localizationApi';


export function ConfiguredBugLocalization({
  initialPrompt = '',
  repositoryId,
  repositoryName,
}: {
  initialPrompt?: string;
  repositoryId?: string;
  repositoryName?: string;
} = {}) {

  const [title, setTitle] = useState(
    initialPrompt ? 'Bug reported in chat' : ''
  );
  const [description, setDescription] =
    useState(initialPrompt);
  const [traceback, setTraceback] = useState(() => {
    const index = initialPrompt.indexOf(
      'Traceback (most recent call last):'
    );
    return index >= 0 ? initialPrompt.slice(index) : '';
  });
  const [explain, setExplain] = useState(true);

  const [submittedReport, setSubmittedReport] =
    useState<PatchRequest | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [result, setResult] =
    useState<LocalizationResult | null>(null);

  async function runLocalization(
    event: FormEvent<HTMLFormElement>,
  ) {

    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError('');
    setResult(null);
    setSubmittedReport(null);

    try {

      const response = await localizeBug({
        title: title.trim(),
        description: description.trim(),
        traceback: traceback.trim() || undefined,
        explain,
      }, repositoryId);

      setSubmittedReport({
        title: title.trim(),
        description: description.trim(),
        traceback: traceback.trim() || undefined,
        language: 'python',
      });

      setResult(response);

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Bug localization failed.'
      );

    } finally {

      setLoading(false);
    }
  }

  const fieldClass =
    'w-full rounded-lg border border-[var(--nr-border)] ' +
    'bg-[var(--nr-surface)] p-3 text-sm ' +
    'text-[var(--nr-fg)]';

  return (

    <section className="nr-panel rounded-xl p-5 space-y-5">

      <div className="flex items-center gap-3">

        <Bug className="w-5 h-5" />

        <div>
          <h2 className="text-lg font-semibold">
            Local AI Bug Localization
          </h2>

          <p className="text-sm text-[var(--nr-fg-muted)]">
            {repositoryId
              ? `Analyze imported project: ${repositoryName || repositoryId}.`
              : 'Analyze the server-configured Python repository.'}
            {' '}No source files are modified.
          </p>
        </div>

      </div>

      <form
        className="space-y-4"
        onSubmit={runLocalization}
      >

        <label className="block space-y-2">
          <span className="text-sm font-medium">
            Bug title
          </span>

          <input
            required
            maxLength={200}
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Division by zero"
            className={fieldClass}
          />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium">
            Bug description
          </span>

          <textarea
            required
            maxLength={6000}
            rows={4}
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="Describe the failure and expected behavior."
            className={fieldClass}
          />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium">
            Error traceback (optional)
          </span>

          <textarea
            maxLength={16000}
            rows={5}
            value={traceback}
            onChange={e => setTraceback(e.target.value)}
            placeholder="Paste the Python error traceback..."
            className={`${fieldClass} font-mono`}
          />
        </label>

        <label className="flex items-center gap-2 text-sm">

          <input
            type="checkbox"
            checked={explain}
            onChange={e => setExplain(e.target.checked)}
          />

          Generate AI explanation

        </label>

        <button
          type="submit"
          disabled={
            loading ||
            !title.trim() ||
            !description.trim()
          }
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >

          {loading && (
            <Loader2 className="w-4 h-4 animate-spin" />
          )}

          {loading ? 'Analyzing repository...' : 'Locate bug'}

        </button>

      </form>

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
          className="space-y-5 border-t border-[var(--nr-border)] pt-5"
          aria-live="polite"
        >

          <div>

            <h3 className="font-semibold">
              Suspicious files
            </h3>

            <p className="text-xs text-[var(--nr-fg-muted)]">
              Scores represent ranking, not verified probabilities.
            </p>

          </div>

          {result.files.length === 0 && (
            <p className="text-sm">
              No suspicious files identified.
            </p>
          )}

          {result.files.map((file, index) => (

            <div
              key={`${file.relative_path}-${index}`}
              className="rounded-lg border border-[var(--nr-border)] p-3 space-y-2"
            >

              <div className="flex flex-wrap justify-between gap-2">

                <span className="font-mono text-sm">
                  {file.relative_path}
                </span>

                <span className="text-sm">
                  Score: {file.score.toFixed(2)}
                </span>

              </div>

              <p className="text-xs text-[var(--nr-fg-muted)]">
                {file.reasons.join(', ')}
              </p>

            </div>

          ))}

          <h3 className="font-semibold">
            Suspicious functions
          </h3>

          {result.functions.length === 0 && (
            <p className="text-sm">
              No candidate functions identified.
            </p>
          )}

          {result.functions.map((fn, index) => (

            <div
              key={`${fn.relative_path}-${fn.qualified_name}-${index}`}
              className="rounded-lg border border-[var(--nr-border)] p-3 space-y-2"
            >

              <div className="font-medium font-mono">
                {fn.qualified_name}
              </div>

              <div className="text-sm">
                {fn.relative_path} — Lines {fn.start_line}–{fn.end_line}
              </div>

              <div className="text-xs text-[var(--nr-fg-muted)]">
                Ranking score: {fn.score.toFixed(2)}
              </div>

              <div className="text-xs text-[var(--nr-fg-muted)]">
                {fn.reasons.join(', ')}
              </div>

            </div>

          ))}

          {result.explanation && (

            <div className="space-y-3">

              <h3 className="font-semibold">
                AI diagnosis
              </h3>

              <p className="whitespace-pre-wrap text-sm">
                {result.explanation.answer}
              </p>

              <NumericClaimChecksPanel
                checks={
                  result.explanation.numeric_claim_checks
                }
              />

              <h4 className="text-sm font-medium">
                Retrieved evidence
              </h4>

              <pre className="overflow-auto rounded-lg border border-[var(--nr-border)] p-3 text-xs whitespace-pre-wrap">
                {JSON.stringify(
                  result.explanation.evidence,
                  null,
                  2,
                )}
              </pre>

              <p className="text-xs text-[var(--nr-fg-muted)]">
                Cited evidence: {
                  result.explanation.cited_evidence_ids.join(', ') || 'None'
                }
              </p>

            </div>

          )}

          {submittedReport && result.functions.length > 0 && (
            <>
              <PatchProposalPanel
                report={submittedReport}
                repositoryId={repositoryId}
              />
              {repositoryId === undefined ? (
                <VerifiedRepairPanel report={submittedReport} />
              ) : (
                <div className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-600">
                  Imported projects support static repair proposals and restricted numeric behavioral checks.
                  Execution verification is disabled.
                </div>
              )}
            </>
          )}

          <div className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-600">
            Diagnosis is not execution-verified.
            No patch has been applied.
          </div>

        </div>

      )}

    </section>

  );

}
