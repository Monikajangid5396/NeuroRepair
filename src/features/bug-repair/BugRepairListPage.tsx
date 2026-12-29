import { ConfiguredBugLocalization } from './ConfiguredBugLocalization';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Search, Wrench } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { useUiStore } from '../../stores/uiStore';
import { hasPermission, requiredRoleLabel } from '../../lib/permissions';
import {
  Button,
  EmptyState,
  MetricStat,
  PageHeader,
  PermissionNotice,
  RepairStatusText,
} from '../../components/ui/Primitives';
import { BugReportModal } from './BugReportModal';
import { computeStageProgress, filterRepairTasks, isActiveStatus } from '../../utils/bugRepair';

type FilterTab = 'all' | 'active' | 'needs_review' | 'completed' | 'failed';

export function BugRepairListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const bugRepairs = useWorkspaceStore((s) => s.bugRepairs);
  const repositories = useWorkspaceStore((s) => s.repositories);
  const activeRole = useUiStore((s) => s.activeRole);
  const canCreateRepair = hasPermission(activeRole, 'repair:create');

  const [modalOpen, setModalOpen] = useState(false);
  const initialFilter = (searchParams.get('status') as FilterTab | null) || 'all';
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [filter, setFilter] = useState<FilterTab>(initialFilter);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      if (canCreateRepair) setModalOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, canCreateRepair]);

  const updateFilter = (nextFilter: FilterTab) => {
    setFilter(nextFilter);
    const next = new URLSearchParams(searchParams);
    if (nextFilter === 'all') next.delete('status');
    else next.set('status', nextFilter);
    setSearchParams(next, { replace: true });
  };

  const updateQuery = (nextQ: string) => {
    setQuery(nextQ);
    const next = new URLSearchParams(searchParams);
    if (!nextQ.trim()) next.delete('q');
    else next.set('q', nextQ);
    setSearchParams(next, { replace: true });
  };

  const filtered = useMemo(() => filterRepairTasks(bugRepairs, query, filter), [bugRepairs, query, filter]);

  const activeCount = bugRepairs.filter((t) => isActiveStatus(t.status) && t.status !== 'NEEDS_REVIEW').length;
  const reviewCount = bugRepairs.filter((t) => t.status === 'NEEDS_REVIEW').length;
  const completedCount = bugRepairs.filter((t) => t.status === 'APPROVED' || t.status === 'COMPLETED').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bug Repair"
        description="Submit a bug, let AI locate why it happened, compare the suggested fix, and approve it when you're happy."
        actions={
          <Button
            variant="primary"
            disabled={!canCreateRepair}
            title={!canCreateRepair ? `Requires ${requiredRoleLabel('repair:create')}` : undefined}
            onClick={() => setModalOpen(true)}
          >
            <Plus className="w-4 h-4" />
            Start new repair
          </Button>
        }
      />

      {!canCreateRepair && (
        <PermissionNotice
          actionLabel="creating new bug repair tasks"
          requiredRole={requiredRoleLabel('repair:create')}
        />
      )}

      {/* Simple 4-Step Flow Explainer */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {[
          { step: '1', title: 'Report bug', desc: 'Paste error & pick repo' },
          { step: '2', title: 'AI finds cause', desc: 'Finds file & explains why' },
          { step: '3', title: 'Check the diff', desc: 'Review red (-) & green (+)' },
          { step: '4', title: 'You approve', desc: 'Safe human sign-off' },
        ].map((item) => (
          <div
            key={item.step}
            className="rounded-[9px] border border-[var(--nr-border)] bg-[var(--nr-bg-subtle)]/60 px-3.5 py-2.5 flex items-start gap-2.5"
          >
            <span className="mt-0.5 w-5 h-5 rounded-full bg-[var(--nr-surface-elevated)] border border-[var(--nr-border-strong)] text-[11px] font-semibold text-[var(--nr-fg)] flex items-center justify-center shrink-0 tabular-nums">
              {item.step}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--nr-fg)]">{item.title}</div>
              <div className="text-[11px] text-[var(--nr-fg-muted)] truncate">{item.desc}</div>
            </div>
          </div>
        ))}
      </div>

      {canCreateRepair && <ConfiguredBugLocalization />}

      {/* Metrics */}
      <div className="nr-panel rounded-xl overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--nr-border)]">
          <MetricStat label="Connected repos" value={repositories.length} hint="Available for submission" />
          <MetricStat label="Active workflows" value={activeCount} hint="Queued or analyzing" />
          <MetricStat label="Pending reviews" value={reviewCount} hint="Awaiting human approval" />
          <MetricStat label="Completed repairs" value={completedCount} hint="Approved patches" />
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--nr-bg-subtle)] border border-[var(--nr-border)] overflow-x-auto">
          {(
            [
              ['all', 'All'],
              ['needs_review', 'Needs review'],
              ['active', 'Active'],
              ['completed', 'Completed'],
              ['failed', 'Closed'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => updateFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                filter === key
                  ? 'bg-[var(--nr-surface-elevated)] text-[var(--nr-fg)] shadow-xs'
                  : 'text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[var(--nr-fg-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => updateQuery(e.target.value)}
            placeholder="Search ID, title, or repo..."
            aria-label="Search bug repairs"
            className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-surface)] pl-9 pr-3 py-2 text-xs text-[var(--nr-fg)] placeholder:text-[var(--nr-fg-muted)]"
          />
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title="No matching repair tasks"
          description="Adjust your search filter or submit a new bug report to start an analysis workflow."
          action={
            <Button
              variant="primary"
              disabled={!canCreateRepair}
              onClick={() => setModalOpen(true)}
            >
              Start new repair
            </Button>
          }
        />
      ) : (
        <div className="nr-panel rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] text-[11px] uppercase tracking-wider font-medium text-[var(--nr-fg-muted)]">
                <th className="py-2.5 px-4">ID & title</th>
                <th className="py-2.5 px-4">Repository</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Source</th>
                <th className="py-2.5 px-4">Progress</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--nr-border)] text-sm">
              {filtered.map((task) => {
                const progress = computeStageProgress(task.stages);
                return (
                  <tr key={task.id} className="hover:bg-[var(--nr-surface-hover)] transition-colors">
                    <td className="py-3 px-4 max-w-[340px]">
                      <Link to={`/bug-repair/${task.id}`} className="font-medium text-[var(--nr-fg)] hover:text-[var(--nr-accent)] block truncate">
                        {task.title}
                      </Link>
                      <span className="text-xs font-mono text-[var(--nr-fg-muted)]">{task.id}</span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--nr-fg-secondary)] whitespace-nowrap">
                      {task.repositoryName}
                    </td>
                    <td className="py-3 px-4">
                      <RepairStatusText status={task.status} />
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--nr-fg-muted)] whitespace-nowrap">
                      {task.dataSource === 'live_ai' ? 'Live Gemini AI' : 'Sample record'}
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--nr-fg-muted)] tabular-nums">{progress}%</td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        to={`/bug-repair/${task.id}`}
                        className="text-xs font-medium text-[var(--nr-accent)] hover:underline whitespace-nowrap"
                      >
                        Inspect workflow
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <BugReportModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(id) => navigate(`/bug-repair/${id}`)}
      />
    </div>
  );
}
