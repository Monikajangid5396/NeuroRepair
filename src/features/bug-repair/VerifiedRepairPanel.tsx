import { VerifiedPatchReview } from './VerifiedPatchReview';
import { useEffect, useState } from 'react';

import {
  ShieldCheck,
  Loader2,
} from 'lucide-react';

import type {
  PatchRequest,
} from '../../services/patchApi';

import {
  verifyRepair,
  getExecutionCapability,
} from '../../services/verifiedRepairApi';

import type {
  TestExecution,
  VerifiedRepairResult,
} from '../../services/verifiedRepairApi';


function ExecutionMetrics({
  title,
  result,
}: {
  title: string;
  result: TestExecution;
}) {

  return (

    <div className="rounded-lg border border-[var(--nr-border)] p-4 space-y-2">

      <h4 className="font-semibold">
        {title}
      </h4>

      <p className="text-xs text-[var(--nr-fg-muted)]">
        Status: {result.status}
      </p>

      <div className="grid grid-cols-2 gap-3 text-sm">

        <div>
          Tests run
          <p className="text-xl font-semibold">
            {result.tests_run}
          </p>
        </div>

        <div>
          Failures
          <p className="text-xl font-semibold">
            {result.failures}
          </p>
        </div>

        <div>
          Errors
          <p className="text-xl font-semibold">
            {result.errors}
          </p>
        </div>

        <div>
          Skipped
          <p className="text-xl font-semibold">
            {result.skipped}
          </p>
        </div>

        <div>
          Expected failures
          <p className="font-semibold">
            {result.expected_failures}
          </p>
        </div>

        <div>
          Unexpected successes
          <p className="font-semibold">
            {result.unexpected_successes}
          </p>
        </div>

      </div>

    </div>

  );

}


export function VerifiedRepairPanel({
  report,
}: {
  report: PatchRequest;
}) {

  const [consent, setConsent] = useState(false);

  const [capability, setCapability] = useState<
    'loading' | 'enabled' | 'disabled' | 'unavailable'
  >('loading');

  useEffect(() => {

    const controller = new AbortController();

    getExecutionCapability(controller.signal)
      .then(enabled => {
        if (!controller.signal.aborted) {
          setCapability(enabled ? 'enabled' : 'disabled');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCapability('unavailable');
        }
      });

    return () => controller.abort();

  }, []);


  const [loading, setLoading] = useState(false);

  const [error, setError] = useState('');

  const [result, setResult] =
    useState<VerifiedRepairResult | null>(null);

  async function runVerification() {

    if (
      capability !== 'enabled' ||
      !consent ||
      loading
    ) return;

    setLoading(true);
    setError('');
    setResult(null);
    setConsent(false);

    try {

      const response = await verifyRepair(report);

      setResult(response);

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to verify repair.'
      );

    } finally {

      setLoading(false);

    }

  }

  return (

    <section className="rounded-xl border border-[var(--nr-border)] p-5 space-y-4">

      <div className="flex items-center gap-3">

        <ShieldCheck className="w-5 h-5" />

        <h3 className="text-lg font-semibold">
          Execution-Verified Repair
        </h3>

      </div>

      <p className="text-sm text-[var(--nr-fg-muted)]">

        Generate a fresh repair candidate and run baseline
        and patched tests using the local Docker sandbox.
        This does not verify a previously displayed patch.

      </p>

      {capability !== 'enabled' && (
        <p
          role="status"
          className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-600"
        >
          {capability === 'loading'
            ? 'Checking local execution availability...'
            : capability === 'disabled'
              ? 'Execution verification is disabled in this repository mode. Analysis and static patch generation remain available.'
              : 'Execution availability could not be confirmed. Verification is blocked.'}
        </p>
      )}

      <label className="flex items-start gap-2 text-sm">

        <input
          type="checkbox"
          checked={consent}
          disabled={loading || capability !== 'enabled'}
          onChange={e => setConsent(e.target.checked)}
        />

        <span>
          I authorize execution of tests for the trusted
          server-configured repository in the local sandbox.
        </span>

      </label>

      <button
        type="button"
        disabled={
          !consent || loading || capability !== 'enabled'
        }
        onClick={runVerification}
        className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
      >

        {loading && (
          <Loader2 className="w-4 h-4 animate-spin" />
        )}

        {loading
          ? 'Generating and verifying repair...'
          : 'Generate & Verify Repair'}

      </button>

      {error && (

        <p
          role="alert"
          className="rounded-lg bg-red-500/10 p-3 text-sm text-red-500"
        >
          {error}
        </p>

      )}

      {result && (

        <div
          className="space-y-4"
          aria-live="polite"
        >

          <div className={`rounded-lg p-3 ${
            result.execution_verified
              ? 'bg-green-500/10 text-green-600'
              : 'bg-amber-500/10 text-amber-600'
          }`}>

            <p className="font-semibold">

              {result.execution_verified
                ? 'Execution verification passed'
                : `Repair status: ${result.status}`}

            </p>

            <p className="text-sm">
              {result.reason}
            </p>

          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

            {result.verification?.baseline && (

              <ExecutionMetrics
                title="Original code — baseline"
                result={result.verification.baseline}
              />

            )}

            {result.verification?.patched && (

              <ExecutionMetrics
                title="Patched code"
                result={result.verification.patched}
              />

            )}

          </div>

          {result.proposal.diff && (

            <div className="rounded-lg border border-[var(--nr-border)] overflow-hidden">

              <div className="border-b border-[var(--nr-border)] p-3">

                <h4 className="font-semibold">

                  {result.execution_verified
                    ? 'Execution-verified candidate diff'
                    : 'Unverified candidate diff'}

                </h4>

                <p className="text-xs font-mono">
                  {result.proposal.relative_path}
                </p>

              </div>

              <div className="overflow-auto font-mono text-xs">

                {result.proposal.diff.split('\n').map((line, index) => (

                  <div
                    key={index}
                    className={`px-3 py-1 whitespace-pre ${
                      line.startsWith('+') && !line.startsWith('+++')
                        ? 'bg-green-500/10 text-green-600'
                        : line.startsWith('-') && !line.startsWith('---')
                          ? 'bg-red-500/10 text-red-500'
                          : ''
                    }`}
                  >
                    {line || ' '}
                  </div>

                ))}

              </div>

            </div>

          )}

          {result.execution_verified && !result.applied && (
            <VerifiedPatchReview result={result} />
          )}

          <p className="rounded-lg border border-[var(--nr-border)] p-3 text-sm">
            Automatically applied: No.
            Passing the available tests does not prove
            correctness for every possible input.
          </p>

        </div>

      )}

    </section>

  );

}
