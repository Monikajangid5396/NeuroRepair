import { useEffect, useRef, useState } from 'react';
import { FlaskConical, Loader2, Plus, Trash2 } from 'lucide-react';

import {
  parseBehaviorCases,
  verifyProjectBehavior,
} from '../../services/behavioralApi';

import type {
  BehavioralResult,
  CaseInput,
  NumericCase,
} from '../../services/behavioralApi';

interface Props {
  repositoryId: string;
  proposalId: string;
  sourceSha256: string;
  relativePath: string;
}

export function BehavioralVerificationPanel({
  repositoryId,
  proposalId,
  sourceSha256,
  relativePath,
}: Props) {

  const [rows, setRows] = useState<CaseInput[]>([
    { args: '', expected: '' },
    { args: '', expected: '' },
  ]);

  const [result, setResult] =
    useState<BehavioralResult | null>(null);

  const [submittedCases, setSubmittedCases] =
    useState<NumericCase[]>([]);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => request.current?.abort();
  }, []);

  function changeRow(
    index: number,
    field: keyof CaseInput,
    value: string,
  ) {

    setRows(previous => previous.map((row, i) =>
      i === index ? { ...row, [field]: value } : row
    ));

    setResult(null);
    setError('');
  }

  async function verify() {

    if (request.current) return;

    setError('');
    setResult(null);

    const controller = new AbortController();

    request.current = controller;

    try {

      const cases = parseBehaviorCases(rows);

      setLoading(true);
      setSubmittedCases(cases);

      const response = await verifyProjectBehavior(
        repositoryId,
        proposalId,
        sourceSha256,
        relativePath,
        cases,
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
            : 'Behavioral verification failed.'
        );
      }

    } finally {

      request.current = null;

      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }

  const inputClass =
    'w-full rounded-lg border border-[var(--nr-border)] ' +
    'bg-[var(--nr-surface)] p-2 text-sm';

  return (

    <section className="rounded-xl border border-[var(--nr-border)] p-4 space-y-4">

      <div className="flex items-center gap-2">

        <FlaskConical className="w-5 h-5 shrink-0" />

        <h3 className="font-semibold">
          Behavioral Verification
        </h3>

      </div>

      <p className="text-xs text-[var(--nr-fg-muted)]">
        Check the selected patch using independent numeric examples.
        Enter positional arguments separated by commas and the expected
        numeric result.
      </p>

      <p className="text-xs font-mono break-all">
        {relativePath}
      </p>

      <div className="space-y-2">

        {rows.map((row, index) => (

          <div
            key={index}
            className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end"
          >

            <label className="space-y-1">

              <span className="text-xs">
                Arguments {index + 1}
              </span>

              <input
                value={row.args}
                disabled={loading}
                placeholder="200, 20"
                onChange={event =>
                  changeRow(index, 'args', event.target.value)
                }
                className={inputClass}
              />

            </label>

            <label className="space-y-1">

              <span className="text-xs">Expected output</span>

              <input
                value={row.expected}
                disabled={loading}
                placeholder="160"
                onChange={event =>
                  changeRow(index, 'expected', event.target.value)
                }
                className={inputClass}
              />

            </label>

            <button
              type="button"
              disabled={loading || rows.length <= 2}
              aria-label={`Remove test case ${index + 1}`}
              className="rounded-lg border border-[var(--nr-border)] p-2.5 disabled:opacity-30"
              onClick={() => {
                setRows(previous =>
                  previous.filter((_, i) => i !== index)
                );
                setResult(null);
                setError('');
              }}
            >
              <Trash2 className="w-4 h-4"/>
            </button>

          </div>
        ))}

      </div>

      <button
        type="button"
        disabled={loading || rows.length >= 32}
        onClick={() => {
          setRows(previous => [
            ...previous,
            { args: '', expected: '' },
          ]);
          setResult(null);
          setError('');
        }}
        className="flex items-center gap-2 text-sm text-blue-500 disabled:opacity-50"
      >
        <Plus className="w-4 h-4"/>
        Add test case
      </button>

      <button
        type="button"
        disabled={loading}
        onClick={() => void verify()}
        className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm text-white disabled:opacity-50"
      >

        {loading && (
          <Loader2 className="w-4 h-4 animate-spin"/>
        )}

        {loading ? 'Checking cases...' : 'Run behavioral checks'}

      </button>

      {error && (
        <p role="alert" className="text-sm text-red-500">
          {error}
        </p>
      )}

      {result && (

        <div className="space-y-3" aria-live="polite">

          <p className={
            result.behavior_checks_passed
              ? 'font-semibold text-green-600'
              : 'font-semibold text-amber-600'
          }>
            {result.behavior_checks_passed
              ? 'Behavioral checks passed'
              : `Behavioral result: ${result.status}`}
          </p>

          <p className="text-sm">{result.reason}</p>

          {result.baseline.length > 0 && (
            <div className="overflow-x-auto">

              <table className="w-full text-xs text-left">

                <thead>
                  <tr className="border-b border-[var(--nr-border)]">
                    <th className="p-2">Arguments</th>
                    <th className="p-2">Expected</th>
                    <th className="p-2">Original</th>
                    <th className="p-2">Patched</th>
                  </tr>
                </thead>

                <tbody>

                  {submittedCases.map((item, index) => {

                    const original = result.baseline[index];
                    const patched = result.patched[index];

                    return (

                      <tr
                        key={index}
                        className="border-b border-[var(--nr-border)]"
                      >

                        <td className="p-2">{item.args.join(', ')}</td>

                        <td className="p-2">{item.expected}</td>

                        <td className={
                          original?.passed
                            ? 'p-2 text-green-600'
                            : 'p-2 text-red-500'
                        }>
                          {original?.actual ??
                            original?.reason ??
                            'Unavailable'}
                          {' '}{original?.passed ? 'Pass' : 'Fail'}
                        </td>

                        <td className={
                          patched?.passed
                            ? 'p-2 text-green-600'
                            : 'p-2 text-red-500'
                        }>
                          {patched?.actual ??
                            patched?.reason ??
                            'Unavailable'}
                          {' '}{patched?.passed ? 'Pass' : 'Fail'}
                        </td>

                      </tr>

                    );
                  })}

                </tbody>

              </table>

            </div>
          )}

        </div>
      )}

      <div className="rounded-lg bg-amber-500/10 p-3 text-xs text-amber-600">
        Restricted numeric AST interpretation only.
        No imported source execution.
        This is not Docker execution verification or patch approval.
      </div>

    </section>
  );
}
