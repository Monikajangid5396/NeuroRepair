import { useEffect, useRef, useState } from 'react';

import {
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

import {
  runProjectAdaptiveRepair,
  type AdaptiveRepairResult,
} from '../../services/adaptiveRepairApi';

import type {
  NumericCase,
  CaseResult,
} from '../../services/behavioralApi';

interface Props {
  repositoryId: string;
  proposalId: string;
  sourceSha256: string;
  relativePath: string;
  cases: NumericCase[];
  attempted: boolean;
  onStart: () => void;
}

function resultText(result?: CaseResult) {

  if (!result) return 'Unavailable';

  return (
    `${result.actual ?? result.reason} ` +
    `${result.passed ? 'Pass' : 'Fail'}`
  );
}

export function AdaptiveRepairPanel({
  repositoryId,
  proposalId,
  sourceSha256,
  relativePath,
  cases,
  attempted,
  onStart,
}: Props) {

  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [result, setResult] =
    useState<AdaptiveRepairResult | null>(null);

  const request = useRef<AbortController | null>(null);

  useEffect(() => {

    return () => request.current?.abort();

  }, []);

  async function run() {

    if (
      request.current ||
      attempted ||
      !confirmed
    ) {
      return;
    }

    const controller = new AbortController();

    request.current = controller;

    setError('');
    setLoading(true);
    setResult(null);

    // Lock the submitted case set in the parent panel.
    // The server independently enforces one run per proposal.
    onStart();

    try {

      const response = await runProjectAdaptiveRepair(
        repositoryId,
        proposalId,
        sourceSha256,
        relativePath,
        cases,
        confirmed,
        controller.signal,
      );

      if (!controller.signal.aborted) {

        setResult(response);
      }

    } catch (error) {

      if (!controller.signal.aborted) {

        setError(
          error instanceof Error
            ? error.message
            : 'Adaptive repair failed.'
        );
      }

    } finally {

      request.current = null;

      if (!controller.signal.aborted) {

        setLoading(false);
      }
    }
  }

  return (

    <section className="rounded-xl border border-[var(--nr-border)] p-4 space-y-4">

      <div className="flex items-center gap-2">

        <RefreshCw className="w-5 h-5 shrink-0" />

        <h3 className="font-semibold">
          Adaptive Repair
        </h3>

      </div>

      <p className="text-sm text-[var(--nr-fg-muted)]">
        Refine the failed candidate using independently
        checked behavioral feedback. The selected project,
        original source and expected outputs remain fixed.
      </p>

      <div className="rounded-lg border border-[var(--nr-border)] p-3 space-y-2">

        <p className="text-xs font-mono break-all">
          {relativePath}
        </p>

        <p className="text-xs">
          Maximum 3 candidates, including the initial proposal.
          Up to 1 local model refinement and
          1 symbolic synthesis request.
        </p>

        <div className="overflow-x-auto">

          <table className="w-full text-xs text-left">

            <thead>

              <tr className="border-b border-[var(--nr-border)]">

                <th className="p-2">Arguments</th>

                <th className="p-2">Expected</th>

              </tr>

            </thead>

            <tbody>

              {cases.map((item, index) => (

                <tr
                  key={index}
                  className="border-b border-[var(--nr-border)]"
                >

                  <td className="p-2">
                    {item.args.join(', ')}
                  </td>

                  <td className="p-2">
                    {item.expected}
                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

      </div>

      <label className="flex items-start gap-2 text-sm">

        <input
          type="checkbox"
          checked={confirmed}
          disabled={attempted || loading}
          onChange={event =>
            setConfirmed(event.target.checked)
          }
          className="mt-1"
        />

        <span>
          I have reviewed these expected outputs and authorize
          local AI and restricted symbolic refinement
          using this fixed set of cases.
        </span>

      </label>

      <button
        type="button"
        disabled={
          !confirmed ||
          attempted ||
          loading
        }
        onClick={() => void run()}
        className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm text-white disabled:opacity-50"
      >

        {loading
          ? <Loader2 className="w-4 h-4 animate-spin"/>
          : <RefreshCw className="w-4 h-4"/>
        }

        {loading
          ? 'Refining and checking candidates...'
          : 'Run adaptive repair'
        }

      </button>

      {loading && (

        <p
          role="status"
          className="text-xs text-[var(--nr-fg-muted)]"
        >

          Local inference may take several minutes.
          Keep this panel open until the run completes.

        </p>

      )}

      {error && (

        <p
          role="alert"
          className="text-sm text-red-500"
        >

          {error}

        </p>

      )}

      {result && (

        <div
          className="space-y-4"
          aria-live="polite"
        >

          <div className={
            result.behavior_checks_passed
              ? 'rounded-lg bg-green-500/10 p-3 space-y-2'
              : 'rounded-lg bg-amber-500/10 p-3 space-y-2'
          }>

            <div className="flex items-center gap-2">

              {result.behavior_checks_passed

                ? <CheckCircle2 className="w-5 h-5 text-green-600"/>

                : <AlertCircle className="w-5 h-5 text-amber-600"/>

              }

              <p className="font-semibold text-sm">

                {result.behavior_checks_passed

                  ? 'Behavioral checks passed'

                  : `Adaptive repair: ${result.status.replaceAll('_', ' ')}`

                }

              </p>

            </div>

            <p className="text-sm">
              {result.reason}
            </p>

            <p className="text-xs">

              Candidates checked: {result.attempts.length}/3

              {' · '}

              Neural requests: {result.refinement_requests}/1

              {' · '}

              Symbolic requests: {result.symbolic_requests}/1

            </p>

            <p className="text-xs font-mono break-all">
              Target: {result.target_function}
            </p>

          </div>

          <h4 className="font-semibold text-sm">
            Repair attempt history
          </h4>

          {result.attempts.map(attempt => (

            <article
              key={attempt.attempt}
              className="rounded-lg border border-[var(--nr-border)] p-3 space-y-3"
            >

              <div className="flex flex-wrap items-center justify-between gap-2">

                <h5 className="font-medium text-sm">

                  Attempt {attempt.attempt}

                  {attempt.origin === 'initial'
                    ? ' — Initial AI candidate'
                    : attempt.origin === 'neural'
                      ? ' — Neural refinement'
                      : ' — Symbolic fallback'
                  }

                </h5>

                <span className={
                  attempt.verification.behavior_checks_passed
                    ? 'text-xs font-medium text-green-600'
                    : 'text-xs font-medium text-amber-600'
                }>

                  {attempt.verification.status.replaceAll('_', ' ')}

                </span>

              </div>

              <p className="text-xs">

                Changed lines: {attempt.changed_lines}

                {' · Static validation passed'}

              </p>

              <details open={attempt.verification.behavior_checks_passed}>

                <summary className="cursor-pointer text-sm font-medium">

                  Proposed code diff

                </summary>

                <pre className="mt-2 overflow-x-auto rounded-lg bg-[var(--nr-surface)] border border-[var(--nr-border)] p-3 text-xs whitespace-pre">

                  {attempt.diff}

                </pre>

              </details>

              {attempt.verification.baseline.length > 0 && (

                <div className="overflow-x-auto">

                  <table className="w-full text-xs text-left">

                    <thead>

                      <tr className="border-b border-[var(--nr-border)]">

                        <th className="p-2">Arguments</th>

                        <th className="p-2">Expected</th>

                        <th className="p-2">Original</th>

                        <th className="p-2">Candidate</th>

                      </tr>

                    </thead>

                    <tbody>

                      {result.cases.map((item, index) => {

                        const before =
                          attempt.verification.baseline[index];

                        const after =
                          attempt.verification.patched[index];

                        return (

                          <tr
                            key={index}
                            className="border-b border-[var(--nr-border)]"
                          >

                            <td className="p-2">
                              {item.args.join(', ')}
                            </td>

                            <td className="p-2">
                              {item.expected}
                            </td>

                            <td className={
                              before?.passed
                                ? 'p-2 text-green-600'
                                : 'p-2 text-red-500'
                            }>
                              {resultText(before)}
                            </td>

                            <td className={
                              after?.passed
                                ? 'p-2 text-green-600'
                                : 'p-2 text-red-500'
                            }>
                              {resultText(after)}
                            </td>

                          </tr>

                        );

                      })}

                    </tbody>

                  </table>

                </div>

              )}

              <p className="text-xs text-[var(--nr-fg-muted)]">

                {attempt.verification.reason}

              </p>

            </article>

          ))}

        </div>

      )}

      {attempted && !loading && (

        <p className="text-xs text-[var(--nr-fg-muted)]">

          This proposal has used its adaptive run.
          Generate a fresh proposal before starting another run.

        </p>

      )}

      <div className="rounded-lg bg-amber-500/10 p-3 text-xs text-amber-600">

        Restricted numeric AST interpretation only.
        Passing the supplied cases does not prove general correctness.
        No Docker execution verification, automatic patch application
        or approval has occurred.

      </div>

    </section>

  );
}
