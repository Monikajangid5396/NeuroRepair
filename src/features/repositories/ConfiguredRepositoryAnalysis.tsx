import { useState, type FormEvent } from 'react';

import {
  analyzeRepository,
  type RepositoryAnalysisResult,
} from '../../services/repositoryApi';

export function ConfiguredRepositoryAnalysis({
  initialPrompt = '',
}: {
  initialPrompt?: string;
} = {}) {

  const [question, setQuestion] = useState(initialPrompt);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState('');

  const [result, setResult] =
    useState<RepositoryAnalysisResult | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {

    event.preventDefault();

    if (!question.trim() || loading) return;

    setLoading(true);

    setError('');

    setResult(null);

    try {

      const response = await analyzeRepository(
        question.trim(),
      );

      setResult(response);

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Repository analysis failed.',
      );

    } finally {

      setLoading(false);
    }
  };

  return (

    <section className="rounded-xl border border-[var(--nr-border)] bg-[var(--nr-surface)] p-5 space-y-4">

      <div>

        <h2 className="text-lg font-semibold text-[var(--nr-fg)]">

          Analyze configured repository

        </h2>

        <p className="text-xs text-[var(--nr-fg-muted)] mt-1">

          Local development mode. Analysis is restricted to the
          server-configured Python repository, not the sample
          repository registrations below.

        </p>

      </div>

      <form onSubmit={submit} className="space-y-3">

        <label
          htmlFor="repository-question"
          className="text-sm font-medium"
        >

          Ask a question about the codebase

        </label>

        <textarea

          id="repository-question"

          value={question}

          onChange={(e) => setQuestion(e.target.value)}

          maxLength={1000}

          rows={4}

          placeholder="What does the health function return?"

          className="w-full rounded-lg border border-[var(--nr-border)] bg-[var(--nr-bg)] p-3 text-sm"

        />

        <button

          type="submit"

          disabled={loading || !question.trim()}

          className="rounded-lg bg-blue-600 text-white px-4 py-2 text-sm font-medium disabled:opacity-50"

        >

          {loading ? 'Analyzing repository...' : 'Analyze repository'}

        </button>

      </form>

      {error && (

        <p role="alert" className="text-sm text-red-500">

          {error}

        </p>

      )}

      {result && (

        <div className="space-y-4" aria-live="polite">

          <div className="rounded-lg border border-[var(--nr-border)] p-4">

            <h3 className="font-semibold mb-2">

              Analysis result

            </h3>

            <p className="text-sm whitespace-pre-wrap leading-relaxed">

              {result.answer}

            </p>

          </div>

          <div>

            <h3 className="font-semibold mb-2">

              Retrieved code evidence

            </h3>

            {result.evidence.length === 0 && (

              <p className="text-sm text-[var(--nr-fg-muted)]">

                No relevant source evidence retrieved.

              </p>

            )}

            <div className="space-y-2">

              {result.evidence.map((item) => (

                <div

                  key={item.evidence_id}

                  className="rounded-lg border border-[var(--nr-border)] p-3"

                >

                  <p className="font-mono text-xs break-all">

                    [{item.evidence_id}] {item.relative_path}

                  </p>

                  <p className="text-xs mt-1">

                    Lines {item.start_line}–{item.end_line}

                  </p>

                  <p className="text-xs mt-1 text-[var(--nr-fg-muted)]">

                    {item.reason}

                  </p>

                </div>

              ))}

            </div>

          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">

            <div>

              <p className="text-[var(--nr-fg-muted)]">

                Context bytes

              </p>

              <p className="font-semibold">

                {result.context_bytes}

              </p>

            </div>

            {result.metrics && (

              <>

                <div>

                  <p className="text-[var(--nr-fg-muted)]">

                    Input tokens

                  </p>

                  <p className="font-semibold">

                    {result.metrics.input_tokens}

                  </p>

                </div>

                <div>

                  <p className="text-[var(--nr-fg-muted)]">

                    Output tokens

                  </p>

                  <p className="font-semibold">

                    {result.metrics.output_tokens}

                  </p>

                </div>

                <div>

                  <p className="text-[var(--nr-fg-muted)]">

                    Model response time

                  </p>

                  <p className="font-semibold">

                    {result.metrics.total_time.toFixed(2)} s

                  </p>

                </div>

              </>

            )}

          </div>

          {result.metrics && (

            <p className="text-xs text-[var(--nr-fg-muted)]">

              Model: {result.metrics.model}

            </p>

          )}

        </div>

      )}

    </section>
  );
}
