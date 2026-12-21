import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { PageHeader } from '../../components/ui/Primitives';

const TYPES = ['All', 'Bug Repair', 'Repository Analysis', 'AI Conversation', 'ML Experiment', 'Document Analysis'] as const;

export function HistoryPage() {
  const history = useWorkspaceStore((s) => s.history);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<(typeof TYPES)[number]>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((item) => {
      if (typeFilter !== 'All' && item.type !== typeFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q)
      );
    });
  }, [history, query, typeFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Task History"
        description="Unified audit trail across bug repairs, repository analyses, AI conversations, ML experiments, and research documents."
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--nr-bg-subtle)] border border-[var(--nr-border)] overflow-x-auto">
          {TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                typeFilter === t
                  ? 'bg-[var(--nr-surface)] text-[var(--nr-fg)]'
                  : 'text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-[var(--nr-fg-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter history..."
            aria-label="Filter task history"
            className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-surface)] pl-9 pr-3 py-1.5 text-xs text-[var(--nr-fg)]"
          />
        </div>
      </div>

      <div className="rounded-xl border border-[var(--nr-border)] bg-[var(--nr-surface)] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] text-xs font-medium text-[var(--nr-fg-muted)]">
              <th className="py-2.5 px-4">ID</th>
              <th className="py-2.5 px-4">Task</th>
              <th className="py-2.5 px-4">Type</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4">Owner</th>
              <th className="py-2.5 px-4 text-right">Duration</th>
              <th className="py-2.5 px-4 text-right">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--nr-border)] text-xs">
            {filtered.map((item) => (
              <tr key={`${item.id}-${item.createdAt}`} className="hover:bg-[var(--nr-surface-hover)]">
                <td className="py-3 px-4 font-mono text-[var(--nr-fg-muted)] whitespace-nowrap">{item.id}</td>
                <td className="py-3 px-4 max-w-[320px]">
                  <Link to={item.route} className="font-medium text-[var(--nr-fg)] hover:text-[var(--nr-accent)] truncate block">
                    {item.title}
                  </Link>
                </td>
                <td className="py-3 px-4 text-[var(--nr-fg-secondary)] whitespace-nowrap">{item.type}</td>
                <td className="py-3 px-4 text-[var(--nr-fg-secondary)] whitespace-nowrap">{item.status}</td>
                <td className="py-3 px-4 text-[var(--nr-fg-secondary)] whitespace-nowrap">{item.owner}</td>
                <td className="py-3 px-4 text-right tabular-nums text-[var(--nr-fg-muted)]">{item.durationLabel}</td>
                <td className="py-3 px-4 text-right tabular-nums text-[var(--nr-fg-muted)] whitespace-nowrap">
                  {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
