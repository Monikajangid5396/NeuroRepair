import type {
  NumericClaimCheck,
} from '../../types/reasoning';

interface Props {
  checks?: NumericClaimCheck[];
}

const COLORS = {
  supported: 'text-green-600',
  contradicted: 'text-red-500',
  inconclusive: 'text-amber-600',
};

const LABELS = {
  supported: 'Supported',
  contradicted: 'Contradicted',
  inconclusive: 'Inconclusive',
};

export function NumericClaimChecksPanel({
  checks,
}: Props) {

  if (!checks) return null;

  if (checks.length === 0) {

    return (
      <p className="text-xs text-[var(--nr-fg-muted)]">
        No explicit numeric claims were checked.
        This does not establish diagnosis correctness.
      </p>
    );
  }

  const contradicted = checks.filter(
    check => check.status === 'contradicted'
  ).length;

  return (
    <section
      aria-label="Numeric reasoning verification"
      className="rounded-xl border border-[var(--nr-border)] p-3 space-y-3"
    >
      <h3 className="text-sm font-semibold">
        Numeric reasoning audit
      </h3>

      {contradicted > 0 && (
        <p
          role="alert"
          className="rounded-lg bg-red-500/10 p-2 text-xs text-red-500"
        >
          {contradicted} numeric claim(s) contradict the
          independently calculated result.
          Review before relying on this diagnosis.
        </p>
      )}

      {checks.map((check, index) => (
        <div
          key={`${check.evidence_id}:${index}`}
          className="rounded-lg border border-[var(--nr-border)] p-3 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">

            <span className="text-xs font-mono">
              [{check.evidence_id}]
            </span>

            <span
              className={`text-xs font-semibold ${COLORS[check.status]}`}
            >
              {LABELS[check.status]}
            </span>

          </div>

          <p className="text-sm font-mono break-all">
            {check.claim}
          </p>

          {check.claimed_value !== null && (
            <p className="text-xs">
              Claimed value: {check.claimed_value}
            </p>
          )}

          {check.actual !== null && (
            <p className="text-xs">
              Calculated value: {check.actual}
            </p>
          )}

          <p className="text-xs text-[var(--nr-fg-muted)]">
            {check.scope === 'original_source'
              ? 'Original source behavior'
              : check.scope === 'arithmetic'
                ? 'Independent arithmetic'
                : 'Unresolved verification scope'}
          </p>

          <p className="text-xs text-[var(--nr-fg-muted)]">
            {check.reason.replaceAll('_', ' ')}
          </p>

        </div>
      ))}

      <p className="text-[11px] text-[var(--nr-fg-muted)]">
        Restricted numeric interpretation only.
        Does not establish business-rule correctness,
        general diagnosis correctness or execution verification.
      </p>
    </section>
  );
}
