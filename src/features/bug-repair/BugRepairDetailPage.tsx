import { Suspense, lazy, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Download,
  ShieldAlert,
  Info,
  Copy,
  Check,
  MessageSquarePlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { useUiStore } from '../../stores/uiStore';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  PermissionNotice,
  RepairStatusText,
} from '../../components/ui/Primitives';
import { DependencyGraphSvg } from './DependencyGraphSvg';
import { VERIFICATION_STATUS_META } from '../../constants/repairStatus';
import {
  buildUnifiedDiff,
  computeDiffStats,
  computePatchVersionId,
  computeStageProgress,
  formatRepairReportMarkdown,
} from '../../utils/bugRepair';
import { hasPermission, requiredRoleLabel } from '../../lib/permissions';

const MonacoDiffEditor = lazy(() =>
  import('@monaco-editor/react').then((mod) => ({ default: mod.DiffEditor })),
);

type DetailTab =
  | 'timeline'
  | 'analysis'
  | 'localization'
  | 'root-cause'
  | 'patch'
  | 'verification'
  | 'approval'
  | 'report';

interface ReviewThread {
  id: string;
  line: number;
  author: string;
  body: string;
  resolved: boolean;
  createdAt: string;
}

const TABS: Array<{ key: DetailTab; label: string; hint: string }> = [
  { key: 'timeline', label: 'Steps (17)', hint: 'Step-by-step progress showing what the AI checked so far.' },
  { key: 'analysis', label: 'Code map', hint: 'Which files connect to the bug and were scanned.' },
  { key: 'localization', label: 'Bug location', hint: 'Exact files and lines suspected of causing the issue.' },
  { key: 'root-cause', label: 'Why it broke', hint: 'Confirmed facts separated from the AI explanation.' },
  { key: 'patch', label: 'Fix diff', hint: 'Compare original code vs suggested fix. Green (+) lines are added, red (-) lines are removed.' },
  { key: 'verification', label: 'Tests', hint: 'Automated checks run on the suggested fix before review.' },
  { key: 'approval', label: 'Approve', hint: 'Nothing changes permanently until a human approves or rejects the fix.' },
  { key: 'report', label: 'Summary', hint: 'Full downloadable summary report of the bug and fix.' },
];

export function BugRepairDetailPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const task = useWorkspaceStore((s) => s.bugRepairs.find((t) => t.id === taskId));
  const user = useWorkspaceStore((s) => s.user);
  const decideApproval = useWorkspaceStore((s) => s.decideRepairApproval);
  const theme = useUiStore((s) => s.theme);
  const activeRole = useUiStore((s) => s.activeRole);

  const [activeTab, setActiveTab] = useState<DetailTab>('patch');
  const [diffViewMode, setDiffViewMode] = useState<'side-by-side' | 'inline' | 'unified'>('side-by-side');
  const [selectedStageId, setSelectedStageId] = useState<number>(17);
  const [approvalDialog, setApprovalDialog] = useState<'APPROVED' | 'REJECTED' | 'NEEDS_REVIEW' | null>(null);
  const [copiedPatch, setCopiedPatch] = useState(false);

  // Line-level review comments state
  const [commentLine, setCommentLine] = useState('5');
  const [commentDraft, setCommentDraft] = useState('');
  const [threads, setThreads] = useState<ReviewThread[]>([
    {
      id: 'thr-1',
      line: 5,
      author: 'Meera Nair',
      body: 'Double-check whether clients retry automatically on HTTP 401 REFRESH_TOKEN_ROTATED vs signing out.',
      resolved: false,
      createdAt: '1h ago',
    },
  ]);

  const canApprove = hasPermission(activeRole, 'repair:approve');

  const unifiedDiff = useMemo(
    () => (task ? buildUnifiedDiff(task.patch.filePath, task.patch.originalCode, task.patch.modifiedCode) : ''),
    [task],
  );

  const patchVersionId = useMemo(
    () => (task ? computePatchVersionId(task.id, task.patch.originalCode, task.patch.modifiedCode) : ''),
    [task],
  );

  if (!task) {
    return (
      <div className="space-y-4">
        <Link to="/bug-repair" className="inline-flex items-center gap-1.5 text-sm text-[var(--nr-accent)] hover:underline">
          <ArrowLeft className="w-4 h-4" />
          Back to Bug Repair
        </Link>
        <EmptyState
          icon={AlertTriangle}
          title="Repair task not found"
          description={`No bug repair record exists with ID "${taskId}".`}
        />
      </div>
    );
  }

  const diffStats = computeDiffStats(task.patch.originalCode, task.patch.modifiedCode);
  const progress = computeStageProgress(task.stages);
  const selectedStage = task.stages.find((s) => s.id === selectedStageId) ?? task.stages[0];

  const handleCopyPatch = async () => {
    await navigator.clipboard.writeText(unifiedDiff);
    setCopiedPatch(true);
    setTimeout(() => setCopiedPatch(false), 1600);
    toast.success('Copied unified diff patch.');
  };

  const handleDownloadPatch = () => {
    const blob = new Blob([unifiedDiff], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${task.id}-${patchVersionId}.patch`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${task.id}-${patchVersionId}.patch`);
  };

  const handleDownloadReport = () => {
    const md = formatRepairReportMarkdown(task);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${task.id}-repair-report.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${task.id}-repair-report.md`);
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentDraft.trim()) return;
    setThreads((prev) => [
      {
        id: `thr-${Date.now()}`,
        line: Math.max(1, Number(commentLine) || 1),
        author: user.name,
        body: commentDraft.trim(),
        resolved: false,
        createdAt: 'Just now',
      },
      ...prev,
    ]);
    setCommentDraft('');
    toast.success('Added line-level review comment.');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="pb-5 border-b border-[var(--nr-border)]">
        <Link
          to="/bug-repair"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] mb-2.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          All bug repairs
        </Link>

        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--nr-fg-muted)] mb-1">
              <span className="font-mono font-medium text-[var(--nr-fg)]">{task.id}</span>
              <span aria-hidden="true">·</span>
              <span>{task.repositoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{task.branch}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">Revision {patchVersionId}</span>
              <span aria-hidden="true">·</span>
              <span>{task.dataSource === 'live_ai' ? 'Live Gemini AI' : 'Sample record'}</span>
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--nr-fg)]">{task.title}</h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-4">
              <RepairStatusText status={task.status} />
              <div className="flex items-center gap-2 text-xs text-[var(--nr-fg-muted)]">
                <div className="w-24 h-1 rounded-full bg-[var(--nr-bg-subtle)] overflow-hidden">
                  <div className="h-full bg-[var(--nr-fg)]" style={{ width: `${progress}%` }} />
                </div>
                <span className="tabular-nums">{progress}% pipeline stages</span>
              </div>
              <span className="text-xs text-[var(--nr-fg-muted)]">
                <strong className="font-medium text-[var(--nr-fg-secondary)]">
                  {task.approval?.decision === 'APPROVED'
                    ? 'Approved by human reviewer'
                    : 'Waiting for your review'}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button variant="secondary" size="sm" onClick={handleDownloadReport}>
              <Download className="w-3.5 h-3.5" />
              Export report
            </Button>
            <Button variant="primary" size="sm" onClick={() => setActiveTab('approval')}>
              Review & approve
            </Button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--nr-border)] pb-px">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 py-2 text-xs font-medium border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === tab.key
                  ? 'border-[var(--nr-fg)] text-[var(--nr-fg)]'
                  : 'border-transparent text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <p className="flex items-center gap-1.5 text-xs text-[var(--nr-fg-muted)]">
          <Info className="w-3.5 h-3.5 shrink-0" />
          <span>{TABS.find((tab) => tab.key === activeTab)?.hint}</span>
        </p>
      </div>

      {activeTab === 'timeline' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-[10px] nr-panel divide-y divide-[var(--nr-border)]">
            {task.stages.map((stage) => {
              const Icon =
                stage.state === 'completed'
                  ? CheckCircle2
                  : stage.state === 'failed'
                    ? XCircle
                    : stage.state === 'active'
                      ? AlertTriangle
                      : Clock;
              const toneClass =
                stage.state === 'completed'
                  ? 'text-[var(--nr-success)]'
                  : stage.state === 'failed'
                    ? 'text-[var(--nr-danger)]'
                    : stage.state === 'active'
                      ? 'text-[var(--nr-warning)]'
                      : 'text-[var(--nr-fg-muted)]';

              const isSelected = selectedStage?.id === stage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setSelectedStageId(stage.id)}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-2 text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-[var(--nr-surface-hover)]' : 'hover:bg-[var(--nr-surface-hover)]/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-5 text-[11px] font-mono text-[var(--nr-fg-muted)] tabular-nums">
                      {String(stage.id).padStart(2, '0')}
                    </span>
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${toneClass}`} />
                    <span className="text-[13px] text-[var(--nr-fg)] truncate">{stage.label}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-[var(--nr-fg-muted)] tabular-nums shrink-0">
                    <span className={`capitalize ${toneClass}`}>{stage.state}</span>
                    {stage.durationSec !== undefined && <span>{stage.durationSec}s</span>}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-[10px] nr-panel p-5 h-fit space-y-4">
            <div>
              <div className="text-[11px] text-[var(--nr-fg-muted)]">Stage {selectedStage.id} details</div>
              <h2 className="mt-1 text-sm font-semibold text-[var(--nr-fg)]">{selectedStage.label}</h2>
              <p className="mt-1 text-xs text-[var(--nr-fg-muted)]">
                State: <span className="capitalize font-medium text-[var(--nr-fg-secondary)]">{selectedStage.state}</span>
                {selectedStage.retries > 0 ? ` · Retries: ${selectedStage.retries}` : ''}
              </p>
            </div>
            {selectedStage.error && (
              <div className="rounded-[7px] border border-red-500/30 bg-[var(--nr-danger-subtle)] p-2.5 text-xs text-[var(--nr-danger)]">
                {selectedStage.error}
              </div>
            )}
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-[var(--nr-fg-secondary)]">Stage logs</div>
              <div className="rounded-[7px] bg-[var(--nr-bg)] border border-[var(--nr-border)] p-3 font-mono text-[11px] text-[var(--nr-fg-secondary)] space-y-1">
                {selectedStage.logs.length > 0 ? (
                  selectedStage.logs.map((line, i) => <div key={i}>{line}</div>)
                ) : (
                  <div className="text-[var(--nr-fg-muted)]">Waiting to start.</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'analysis' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-[10px] nr-panel p-4">
              <div className="text-[11px] text-[var(--nr-fg-muted)]">Files indexed</div>
              <div className="mt-1 text-xl font-semibold tabular-nums">
                {task.analysis.parsedFiles} / {task.analysis.totalFiles}
              </div>
            </div>
            <div className="rounded-[10px] nr-panel p-4">
              <div className="text-[11px] text-[var(--nr-fg-muted)]">Commits analyzed</div>
              <div className="mt-1 text-xl font-semibold tabular-nums">{task.analysis.commitsAnalyzed}</div>
            </div>
            <div className="rounded-[10px] nr-panel p-4">
              <div className="text-[11px] text-[var(--nr-fg-muted)]">Languages</div>
              <div className="mt-1 text-xs font-medium text-[var(--nr-fg)]">
                {task.analysis.languages.map((l) => `${l.name} (${l.sharePercent}%)`).join(' · ')}
              </div>
            </div>
          </div>

          <section className="space-y-2">
            <h2 className="text-[13px] font-semibold text-[var(--nr-fg)]">Module dependency graph</h2>
            <DependencyGraphSvg analysis={task.analysis} />
          </section>

          <section className="space-y-2">
            <h2 className="text-[13px] font-semibold text-[var(--nr-fg)]">Suspicious files</h2>
            <div className="rounded-[10px] nr-panel divide-y divide-[var(--nr-border)]">
              {task.analysis.suspiciousFiles.length > 0 ? (
                task.analysis.suspiciousFiles.map((file) => (
                  <div key={file} className="px-4 py-2.5 font-mono text-xs text-[var(--nr-fg)]">
                    {file}
                  </div>
                ))
              ) : (
                <div className="px-4 py-4 text-xs text-[var(--nr-fg-muted)]">No suspicious files flagged yet.</div>
              )}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'localization' && (
        <div className="space-y-3">
          <p className="text-xs text-[var(--nr-fg-muted)]">
            Candidates are ordered by rank with explicit evidence. No fabricated confidence percentages are displayed.
          </p>
          {task.faultLocations.length === 0 ? (
            <EmptyState
              icon={Info}
              title="No fault candidates yet"
              description="Submit this task for live AI analysis or connect an AST backend indexer."
            />
          ) : (
            task.faultLocations.map((loc) => (
              <div
                key={`${loc.filePath}-${loc.lineRange}`}
                className="rounded-[10px] nr-panel p-5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-xs font-medium text-[var(--nr-fg)]">
                    Rank #{loc.rank} · {loc.filePath}:{loc.lineRange}
                  </div>
                  <span className="text-xs font-mono text-[var(--nr-fg-muted)]">{loc.functionName}()</span>
                </div>
                <p className="text-[13px] text-[var(--nr-fg-secondary)] leading-relaxed">{loc.evidence}</p>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--nr-fg-muted)]">
                  <span>Symbol: {loc.relatedSymbol}</span>
                  {loc.recentCommit && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Commit: {loc.recentCommit}</span>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'root-cause' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="rounded-[10px] nr-panel p-5 space-y-3">
            <h2 className="text-[13px] font-semibold text-[var(--nr-fg)]">Confirmed facts</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-[13px] text-[var(--nr-fg-secondary)]">
              {task.rootCause.confirmedFacts.map((fact, i) => (
                <li key={i}>{fact}</li>
              ))}
            </ul>
            <div className="pt-3 border-t border-[var(--nr-border)]">
              <div className="text-xs font-medium text-[var(--nr-fg)] mb-1">Affected components</div>
              <div className="text-xs font-mono text-[var(--nr-fg-muted)]">
                {task.rootCause.affectedComponents.join(' · ') || 'None specified'}
              </div>
            </div>
          </section>

          <section className="rounded-[10px] nr-panel p-5 space-y-3">
            <h2 className="text-[13px] font-semibold text-[var(--nr-fg)]">AI root cause hypothesis</h2>
            <p className="text-xs font-medium text-[var(--nr-fg)]">{task.rootCause.detectedIssue}</p>
            <p className="text-[13px] text-[var(--nr-fg-secondary)] leading-relaxed">{task.rootCause.hypothesis}</p>
            <div className="pt-3 border-t border-[var(--nr-border)] space-y-1">
              <div className="text-xs font-medium text-[var(--nr-fg)]">Uncertainty & limitations</div>
              <ul className="list-disc pl-5 space-y-1 text-xs text-[var(--nr-fg-muted)]">
                {task.rootCause.limitations.map((lim, i) => (
                  <li key={i}>{lim}</li>
                ))}
              </ul>
            </div>
          </section>

          <section className="lg:col-span-2 rounded-[10px] nr-panel p-5 space-y-2">
            <h2 className="text-[13px] font-semibold text-[var(--nr-fg)]">Minimal repair plan</h2>
            <ol className="list-decimal pl-5 space-y-1.5 text-[13px] text-[var(--nr-fg-secondary)]">
              {task.repairPlan.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </section>
        </div>
      )}

      {activeTab === 'patch' && (
        <div className="space-y-4">
          {/* Patch Toolbar */}
          <div className="rounded-[10px] nr-panel p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-medium text-[var(--nr-fg)]">{task.patch.filePath}</span>
                <span aria-hidden="true" className="text-[var(--nr-fg-muted)]">·</span>
                <span className="font-mono text-[var(--nr-fg-muted)]">{patchVersionId}</span>
                <span aria-hidden="true" className="text-[var(--nr-fg-muted)]">·</span>
                <span className="font-mono text-[var(--nr-success)] tabular-nums">+{diffStats.added}</span>
                <span className="font-mono text-[var(--nr-danger)] tabular-nums">-{diffStats.removed}</span>
              </div>
              <p className="text-xs text-[var(--nr-fg-muted)] truncate">{task.patch.explanation}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="flex items-center p-0.5 rounded-[7px] bg-[var(--nr-bg-subtle)] border border-[var(--nr-border)]">
                {(
                  [
                    ['side-by-side', 'Split'],
                    ['inline', 'Inline'],
                    ['unified', 'Unified'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDiffViewMode(key)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-[5px] cursor-pointer ${
                      diffViewMode === key
                        ? 'bg-[var(--nr-surface-elevated)] text-[var(--nr-fg)]'
                        : 'text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <Button variant="secondary" size="sm" onClick={() => void handleCopyPatch()}>
                {copiedPatch ? <Check className="w-3.5 h-3.5 text-[var(--nr-success)]" /> : <Copy className="w-3.5 h-3.5" />}
                Copy patch
              </Button>
              <Button variant="secondary" size="sm" onClick={handleDownloadPatch}>
                <Download className="w-3.5 h-3.5" />
                .patch
              </Button>
            </div>
          </div>

          {/* Diff Viewport */}
          {diffViewMode === 'unified' ? (
            <div className="rounded-[10px] nr-panel overflow-x-auto bg-[var(--nr-bg)] p-4 font-mono text-xs leading-relaxed">
              {unifiedDiff.split('\n').map((line, i) => {
                const cls = line.startsWith('+') && !line.startsWith('+++')
                  ? 'bg-emerald-500/12 text-[var(--nr-success)]'
                  : line.startsWith('-') && !line.startsWith('---')
                    ? 'bg-red-500/12 text-[var(--nr-danger)]'
                    : line.startsWith('@@')
                      ? 'text-[var(--nr-info)]'
                      : 'text-[var(--nr-fg-secondary)]';
                return (
                  <div key={i} className={`px-2 whitespace-pre ${cls}`}>
                    {line}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-[380px] rounded-[10px] border border-[var(--nr-border)] overflow-hidden bg-[var(--nr-bg)]">
              <Suspense
                fallback={
                  <div className="h-full flex items-center justify-center text-xs text-[var(--nr-fg-muted)]">
                    Loading Monaco Diff Editor...
                  </div>
                }
              >
                <MonacoDiffEditor
                  height="100%"
                  language={task.patch.language || 'typescript'}
                  theme={theme === 'light' ? 'vs' : 'vs-dark'}
                  original={task.patch.originalCode}
                  modified={task.patch.modifiedCode}
                  keepCurrentOriginalModel
                  keepCurrentModifiedModel
                  options={{
                    readOnly: true,
                    renderSideBySide: diffViewMode === 'side-by-side',
                    wordWrap: 'on',
                    minimap: { enabled: false },
                    fontSize: 12,
                    automaticLayout: true,
                    scrollBeyondLastLine: false,
                  }}
                />
              </Suspense>
            </div>
          )}

          {/* Line-Level Review Threads */}
          <section className="rounded-[10px] nr-panel p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-semibold text-[var(--nr-fg)]">
                Review comments ({threads.filter((th) => !th.resolved).length} open)
              </h2>
              <span className="text-[11px] font-mono text-[var(--nr-fg-muted)]">Bound to {patchVersionId}</span>
            </div>

            <form onSubmit={handleAddComment} className="flex flex-col sm:flex-row gap-2">
              <input
                type="number"
                min={1}
                value={commentLine}
                onChange={(e) => setCommentLine(e.target.value)}
                aria-label="Target line number"
                className="w-20 rounded-[7px] border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-2.5 py-1.5 text-xs font-mono text-[var(--nr-fg)] tabular-nums"
              />
              <input
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder="Add a line-level review comment..."
                aria-label="Review comment text"
                className="flex-1 rounded-[7px] border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-1.5 text-xs text-[var(--nr-fg)]"
              />
              <Button type="submit" variant="secondary" size="sm" disabled={!commentDraft.trim()}>
                <MessageSquarePlus className="w-3.5 h-3.5" />
                Comment
              </Button>
            </form>

            <div className="divide-y divide-[var(--nr-border)] border-t border-[var(--nr-border)]">
              {threads.map((th) => (
                <div key={th.id} className={`py-3 flex items-start justify-between gap-3 ${th.resolved ? 'opacity-55' : ''}`}>
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2 text-[var(--nr-fg-muted)]">
                      <span className="font-mono text-[var(--nr-fg)]">Line {th.line}</span>
                      <span>·</span>
                      <span className="font-medium text-[var(--nr-fg-secondary)]">{th.author}</span>
                      <span>·</span>
                      <span>{th.createdAt}</span>
                    </div>
                    <p className="text-[var(--nr-fg-secondary)] leading-relaxed">{th.body}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setThreads((prev) =>
                        prev.map((x) => (x.id === th.id ? { ...x, resolved: !x.resolved } : x)),
                      )
                    }
                    className="text-[11px] font-medium text-[var(--nr-accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {th.resolved ? 'Reopen' : 'Resolve'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'verification' && (
        <div className="space-y-5">
          <div className="rounded-[10px] nr-panel p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold text-[var(--nr-fg)]">Sandbox execution</h2>
              <span className="text-xs text-[var(--nr-fg-muted)]">
                {task.sandbox.environment} · {task.sandbox.runtime}
              </span>
            </div>
            <p className="text-xs text-[var(--nr-fg-muted)]">{task.sandbox.note}</p>
            <div className="rounded-[7px] bg-[var(--nr-bg)] border border-[var(--nr-border)] p-3 font-mono text-xs text-[var(--nr-fg-secondary)] space-y-1">
              {task.sandbox.logs.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
          </div>

          <div className="rounded-[10px] nr-panel overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] text-[11px] font-medium text-[var(--nr-fg-muted)]">
                  <th className="py-2 px-4">Verification category</th>
                  <th className="py-2 px-4">Result</th>
                  <th className="py-2 px-4">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--nr-border)] text-xs">
                {task.verification.map((check) => {
                  const meta = VERIFICATION_STATUS_META[check.status];
                  return (
                    <tr key={check.id}>
                      <td className="py-2.5 px-4 font-medium text-[var(--nr-fg)] whitespace-nowrap">{check.category}</td>
                      <td className={`py-2.5 px-4 font-medium whitespace-nowrap ${meta.textClass}`}>{meta.label}</td>
                      <td className="py-2.5 px-4 text-[var(--nr-fg-secondary)]">{check.summary}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'approval' && (
        <div className="space-y-4 max-w-2xl">
          {!canApprove && (
            <PermissionNotice
              actionLabel="Approving or rejecting patches"
              requiredRole={requiredRoleLabel('repair:approve')}
            />
          )}

          <div className="rounded-[10px] nr-panel p-6 space-y-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[var(--nr-warning)] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-[var(--nr-fg)]">Human review & version-locked approval</h2>
                <p className="mt-1 text-xs text-[var(--nr-fg-muted)] leading-relaxed">
                  Approving binds your decision to exact revision{' '}
                  <span className="font-mono text-[var(--nr-fg)]">{patchVersionId}</span> (+{diffStats.added}/-
                  {diffStats.removed} lines). Review skipped or inconclusive verification checks before proceeding.
                </p>
              </div>
            </div>

            {task.approval && (
              <div className="rounded-[7px] border border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] p-3 text-xs space-y-1">
                <div className="font-semibold text-[var(--nr-fg)]">
                  Latest decision: {task.approval.decision} by {task.approval.reviewer}
                </div>
                <p className="text-[var(--nr-fg-secondary)]">{task.approval.note || 'No reviewer note recorded.'}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button variant="primary" disabled={!canApprove} onClick={() => setApprovalDialog('APPROVED')}>
                Approve {patchVersionId}
              </Button>
              <Button variant="secondary" disabled={!canApprove} onClick={() => setApprovalDialog('NEEDS_REVIEW')}>
                Request revision
              </Button>
              <Button variant="danger" disabled={!canApprove} onClick={() => setApprovalDialog('REJECTED')}>
                Reject patch
              </Button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'report' && (
        <div className="space-y-4 max-w-4xl">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--nr-fg)]">Final repair report</h2>
            <Button variant="primary" size="sm" onClick={handleDownloadReport}>
              <Download className="w-3.5 h-3.5" />
              Download Markdown
            </Button>
          </div>
          <pre className="rounded-[10px] nr-panel p-5 text-xs font-mono text-[var(--nr-fg-secondary)] whitespace-pre-wrap leading-relaxed overflow-x-auto">
            {formatRepairReportMarkdown(task)}
          </pre>
        </div>
      )}

      <ConfirmDialog
        open={approvalDialog !== null}
        onClose={() => setApprovalDialog(null)}
        title={
          approvalDialog === 'APPROVED'
            ? `Approve ${patchVersionId} for ${task.id}?`
            : approvalDialog === 'REJECTED'
              ? `Reject patch for ${task.id}?`
              : `Request revision on ${task.id}?`
        }
        description={`Decision applies strictly to patch revision ${patchVersionId}. Backend repository writes require verified OAuth authorization.`}
        confirmLabel={
          approvalDialog === 'APPROVED'
            ? 'Confirm approval'
            : approvalDialog === 'REJECTED'
              ? 'Confirm rejection'
              : 'Send revision request'
        }
        destructive={approvalDialog === 'REJECTED'}
        noteInput={{
          label: 'Reviewer note (optional)',
          placeholder: 'Document verification context or follow-up checks...',
        }}
        onConfirm={(note) => {
          if (!approvalDialog) return;
          decideApproval(
            task.id,
            approvalDialog,
            `[${patchVersionId}] ${note || 'Reviewed in NeuroRepair workspace.'}`,
          );
          toast.success(`Task ${task.id} (${patchVersionId}) marked ${approvalDialog}.`);
        }}
      />
    </div>
  );
}
