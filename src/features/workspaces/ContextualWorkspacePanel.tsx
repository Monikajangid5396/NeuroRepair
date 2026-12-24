import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  X,
  FileText,
  Wrench,
  GitBranch,
  Layers,
  FlaskConical,
  BookOpen,
  Activity,
  Download,
  Copy,
  Check,
  Search,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Lock,
} from 'lucide-react';
import { toast } from 'sonner';
import type { WorkspacePanelKind } from '../../lib/api/contracts';
import {
  MOCK_APP_BUILDER_SAMPLE,
  MOCK_DOCUMENT_SAMPLE,
  MOCK_JOBS,
  MOCK_PENDING_APPROVAL,
} from '../../mocks/mockAdapter';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { useUiStore } from '../../stores/uiStore';
import { t } from '../../lib/i18n';
import { Button } from '../../components/ui/Primitives';
import { ApprovalModal } from '../../components/shared/ApprovalModal';
import { buildUnifiedDiff, computeDiffStats, computePatchVersionId, formatRepairReportMarkdown } from '../../utils/bugRepair';
import { SEED_FILE_TREE } from '../../data/seedData';
import type { RepoFileNode } from '../../types/domain';

function flattenFiles(nodes: RepoFileNode[]): RepoFileNode[] {
  const out: RepoFileNode[] = [];
  for (const n of nodes) {
    if (n.type === 'file') out.push(n);
    else if (n.children) out.push(...flattenFiles(n.children));
  }
  return out;
}

export function ContextualWorkspacePanel({
  kind,
  onClose,
}: {
  kind: Exclude<WorkspacePanelKind, 'none'>;
  onClose: () => void;
}) {
  const locale = useUiStore((s) => s.locale);
  const meta: Record<Exclude<WorkspacePanelKind, 'none'>, { label: string; icon: React.ElementType }> = {
    document: { label: t(locale, 'ws.document'), icon: FileText },
    'zip-repair': { label: t(locale, 'ws.zipRepair'), icon: Wrench },
    repository: { label: t(locale, 'ws.repository'), icon: GitBranch },
    'app-builder': { label: t(locale, 'ws.appBuilder'), icon: Layers },
    'ml-workspace': { label: t(locale, 'ws.mlWorkspace'), icon: FlaskConical },
    research: { label: t(locale, 'ws.research'), icon: BookOpen },
    tasks: { label: t(locale, 'ws.tasks'), icon: Activity },
  };
  const Icon = meta[kind].icon;

  return (
    <aside
      aria-label={`${meta[kind].label} workspace`}
      className="fixed inset-0 z-40 lg:static lg:z-auto w-full lg:w-[460px] xl:w-[520px] shrink-0 flex flex-col bg-[var(--nr-surface)] lg:border-l border-[var(--nr-border)] h-full overflow-hidden"
    >
      {/* Panel header */}
      <div className="h-14 lg:h-12 px-4 flex items-center justify-between gap-2 border-b border-[var(--nr-border)] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Icon className="w-4 h-4 text-[var(--nr-fg-muted)] shrink-0" aria-hidden="true" />
          <h2 className="text-[13px] font-semibold text-[var(--nr-fg)] truncate">{meta[kind].label}</h2>
          <span className="text-[11px] text-[var(--nr-fg-muted)] shrink-0">· Mock preview</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close workspace panel"
          className="p-1.5 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer min-w-[34px] min-h-[34px] flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Panel body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {kind === 'document' && <DocumentWorkspaceView />}
        {kind === 'zip-repair' && <ZipRepairWorkspaceView />}
        {kind === 'repository' && <RepositoryWorkspaceView />}
        {kind === 'app-builder' && <AppBuilderWorkspaceView />}
        {kind === 'ml-workspace' && <MlWorkspaceView />}
        {kind === 'research' && <ResearchWorkspaceView />}
        {kind === 'tasks' && <TasksWorkspaceView />}
      </div>
    </aside>
  );
}

function DocumentWorkspaceView() {
  const [query, setQuery] = useState('');
  const [activePage, setActivePage] = useState(MOCK_DOCUMENT_SAMPLE.pageContents[0].page);
  const [zoomPercent, setZoomPercent] = useState(100);
  const filteredPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MOCK_DOCUMENT_SAMPLE.pageContents;
    return MOCK_DOCUMENT_SAMPLE.pageContents.filter(
      (p) => p.heading.toLowerCase().includes(q) || p.text.toLowerCase().includes(q),
    );
  }, [query]);
  const selectedIndex = Math.max(
    0,
    filteredPages.findIndex((p) => p.page === activePage),
  );
  const selected = filteredPages[selectedIndex] ?? filteredPages[0] ?? MOCK_DOCUMENT_SAMPLE.pageContents[0];

  const handleExportSummary = () => {
    const md = [
      `# Document Analysis: ${MOCK_DOCUMENT_SAMPLE.fileName}`,
      '',
      `> Note: Mock sample preview — connect backend extraction service for real PDF parsing.`,
      '',
      `## Summary`,
      MOCK_DOCUMENT_SAMPLE.summary,
      '',
      ...MOCK_DOCUMENT_SAMPLE.pageContents.flatMap((p) => [
        `### ${p.heading} (p.${p.page})`,
        p.text,
        `*Source:* ${p.citations.join(', ')}`,
        '',
      ]),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'document-analysis-sample.md';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported sample document analysis.');
  };

  return (
    <div className="space-y-4">
      <div className="pb-3 border-b border-[var(--nr-border)] flex items-start justify-between gap-2">
        <div>
          <div className="text-sm font-medium text-[var(--nr-fg)]">{MOCK_DOCUMENT_SAMPLE.fileName}</div>
          <div className="mt-1 text-xs text-[var(--nr-fg-muted)] tabular-nums">
            {MOCK_DOCUMENT_SAMPLE.pages} pages · {MOCK_DOCUMENT_SAMPLE.sizeLabel} · {MOCK_DOCUMENT_SAMPLE.uploadedAt}
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={handleExportSummary}>
          <Download className="w-3.5 h-3.5" />
          Export
        </Button>
      </div>

      <div className="space-y-1.5">
        <h3 className="text-xs font-semibold text-[var(--nr-fg)]">Summary</h3>
        <p className="text-xs text-[var(--nr-fg-secondary)] leading-relaxed">{MOCK_DOCUMENT_SAMPLE.summary}</p>
        <p className="text-[11px] text-[var(--nr-fg-muted)]">{MOCK_DOCUMENT_SAMPLE.uncertaintyNote}</p>
      </div>

      <div className="relative">
        <Search className="w-3.5 h-3.5 text-[var(--nr-fg-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search inside document..."
          aria-label="Search inside document"
          className="w-full rounded-lg border border-[var(--nr-border)] bg-[var(--nr-bg)] pl-8 pr-3 py-1.5 text-xs text-[var(--nr-fg)]"
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {filteredPages.map((p) => (
            <button
              key={p.page}
              type="button"
              onClick={() => setActivePage(p.page)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                selected?.page === p.page
                  ? 'bg-[var(--nr-primary-bg)] text-[var(--nr-primary-fg)]'
                  : 'bg-[var(--nr-bg-subtle)] text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]'
              }`}
            >
              Page {p.page}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 shrink-0 text-[11px] text-[var(--nr-fg-muted)] tabular-nums">
          <button
            type="button"
            aria-label="Decrease text zoom"
            onClick={() => setZoomPercent((z) => Math.max(85, z - 10))}
            className="px-1.5 py-0.5 rounded border border-[var(--nr-border)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
          >
            -
          </button>
          <span>{zoomPercent}%</span>
          <button
            type="button"
            aria-label="Increase text zoom"
            onClick={() => setZoomPercent((z) => Math.min(140, z + 10))}
            className="px-1.5 py-0.5 rounded border border-[var(--nr-border)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
          >
            +
          </button>
        </div>
      </div>

      {selected && (
        <div className="rounded-xl border border-[var(--nr-border)] bg-[var(--nr-bg)] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--nr-fg)]">{selected.heading}</span>
            <span className="text-[var(--nr-fg-muted)] tabular-nums">p.{selected.page}</span>
          </div>
          <p
            className="text-[var(--nr-fg-secondary)] leading-relaxed"
            style={{ fontSize: `${(12 * zoomPercent) / 100}px` }}
          >
            {selected.text}
          </p>
          <div className="pt-2 border-t border-[var(--nr-border)] flex items-center justify-between gap-2 text-[11px] text-[var(--nr-fg-muted)]">
            <span>Source reference: {selected.citations.join(', ')}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={selectedIndex <= 0}
                onClick={() => filteredPages[selectedIndex - 1] && setActivePage(filteredPages[selectedIndex - 1].page)}
                className="px-2 py-0.5 rounded border border-[var(--nr-border)] disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={selectedIndex >= filteredPages.length - 1}
                onClick={() => filteredPages[selectedIndex + 1] && setActivePage(filteredPages[selectedIndex + 1].page)}
                className="px-2 py-0.5 rounded border border-[var(--nr-border)] disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ZipRepairWorkspaceView() {
  const bugRepairs = useWorkspaceStore((s) => s.bugRepairs);
  const decideApproval = useWorkspaceStore((s) => s.decideRepairApproval);
  const task = bugRepairs[0];
  const [diffMode, setDiffMode] = useState<'unified' | 'side'>('unified');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!task) {
    return <p className="text-xs text-[var(--nr-fg-muted)]">Upload a project ZIP in the chat to start repair analysis.</p>;
  }

  const unified = buildUnifiedDiff(task.patch.filePath, task.patch.originalCode, task.patch.modifiedCode);
  const stats = computeDiffStats(task.patch.originalCode, task.patch.modifiedCode);
  const versionId = computePatchVersionId(task.id, task.patch.originalCode, task.patch.modifiedCode);

  const downloadBlob = (content: string, name: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${name} (mock artifact)`);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(unified).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="space-y-4">
      {/* Stage overview — simple first */}
      <div className="pb-3 border-b border-[var(--nr-border)] space-y-1">
        <div className="text-xs text-[var(--nr-fg-muted)] font-mono">
          {task.repositoryName} · {versionId}
        </div>
        <h3 className="text-sm font-semibold text-[var(--nr-fg)]">{task.title}</h3>
        <p className="text-xs text-[var(--nr-fg-muted)]">
          Status: <strong className="text-[var(--nr-fg-secondary)]">{task.status.replace(/_/g, ' ')}</strong> · Original project preserved
        </p>
      </div>

      {/* Plain-language summary */}
      <div className="space-y-2 text-xs">
        <div>
          <span className="font-semibold text-[var(--nr-fg)]">What went wrong: </span>
          <span className="text-[var(--nr-fg-secondary)]">{task.rootCause.detectedIssue}</span>
        </div>
        <div>
          <span className="font-semibold text-[var(--nr-fg)]">Proposed fix: </span>
          <span className="text-[var(--nr-fg-secondary)]">{task.patch.explanation}</span>
        </div>
        <div className="text-[var(--nr-fg-muted)] tabular-nums">
          {task.patch.filesModified} file modified · <span className="text-[var(--nr-success)]">+{stats.added}</span>{' '}
          <span className="text-[var(--nr-danger)]">-{stats.removed}</span> lines
        </div>
      </div>

      {/* Diff viewer */}
      <div className="rounded-xl border border-[var(--nr-border)] bg-[var(--nr-bg)] overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 bg-[var(--nr-bg-subtle)] border-b border-[var(--nr-border)]">
          <span className="font-mono text-[11px] text-[var(--nr-fg-secondary)] truncate">{task.patch.filePath}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDiffMode(diffMode === 'unified' ? 'side' : 'unified')}
              className="text-[11px] text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
            >
              {diffMode === 'unified' ? 'Split' : 'Unified'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label="Copy patch"
              className="p-1 text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[var(--nr-success)]" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {diffMode === 'unified' ? (
          <div className="p-3 overflow-x-auto font-mono text-[11px] leading-relaxed">
            {unified.split('\n').map((line, i) => {
              const cls =
                line.startsWith('+') && !line.startsWith('+++')
                  ? 'bg-emerald-500/12 text-[var(--nr-success)]'
                  : line.startsWith('-') && !line.startsWith('---')
                    ? 'bg-red-500/12 text-[var(--nr-danger)]'
                    : line.startsWith('@@')
                      ? 'text-[var(--nr-info)]'
                      : 'text-[var(--nr-fg-secondary)]';
              return (
                <div key={i} className={`whitespace-pre px-1.5 ${cls}`}>
                  {line}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 divide-x divide-[var(--nr-border)] font-mono text-[10px] leading-relaxed">
            <pre className="p-2.5 overflow-x-auto text-[var(--nr-fg-muted)]">{task.patch.originalCode}</pre>
            <pre className="p-2.5 overflow-x-auto text-[var(--nr-fg)]">{task.patch.modifiedCode}</pre>
          </div>
        )}
      </div>

      {/* Verification checks */}
      <div className="space-y-2">
        <h4 className="text-xs font-semibold text-[var(--nr-fg)]">Verification (sample status)</h4>
        <div className="divide-y divide-[var(--nr-border)] border border-[var(--nr-border)] rounded-lg text-xs">
          {task.verification.slice(0, 5).map((v) => {
            const Icon =
              v.status === 'passed'
                ? CheckCircle2
                : v.status === 'failed'
                  ? XCircle
                  : v.status === 'inconclusive'
                    ? AlertTriangle
                    : Clock;
            const tone =
              v.status === 'passed'
                ? 'text-[var(--nr-success)]'
                : v.status === 'failed'
                  ? 'text-[var(--nr-danger)]'
                  : 'text-[var(--nr-fg-muted)]';
            return (
              <div key={v.id} className="flex items-center justify-between px-3 py-2 gap-2">
                <span className="text-[var(--nr-fg-secondary)] truncate">{v.category}</span>
                <span className={`inline-flex items-center gap-1 capitalize shrink-0 ${tone}`}>
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  {v.status.replace('_', ' ')}
                </span>
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-[var(--nr-fg-muted)]">
          Verification incomplete (mock sample) — passing checks never guarantees a patch is bug-free. Manual review required.
        </p>
      </div>

      {/* Approval & Downloads */}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" size="sm" onClick={() => setApprovalOpen(true)}>
          Review & approve
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => downloadBlob(unified, `${task.id}-${versionId}.patch`, 'text/plain')}
        >
          <Download className="w-3.5 h-3.5" />
          Patch
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => downloadBlob(formatRepairReportMarkdown(task), `${task.id}-report.md`, 'text/markdown')}
        >
          <Download className="w-3.5 h-3.5" />
          Report
        </Button>
      </div>

      {/* Expandable Level 3 details (Neuro-Symbolic status, honest unavailable states) */}
      <div className="pt-2 border-t border-[var(--nr-border)]">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex items-center gap-1.5 text-xs font-medium text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
          aria-expanded={showAdvanced}
        >
          {showAdvanced ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          <span>Technical details & neuro-symbolic status</span>
        </button>
        {showAdvanced && (
          <div className="mt-3 space-y-2 text-xs text-[var(--nr-fg-muted)]">
            <div className="rounded-lg border border-[var(--nr-border)] bg-[var(--nr-bg)] p-3 space-y-1.5">
              <div className="flex justify-between gap-2"><span>AST analysis</span><span className="text-[var(--nr-fg-secondary)]">Not available (mock)</span></div>
              <div className="flex justify-between gap-2"><span>Dependency graph</span><span className="text-[var(--nr-fg-secondary)]">Not available (mock)</span></div>
              <div className="flex justify-between gap-2"><span>Git history</span><span className="text-[var(--nr-fg-secondary)]">Not available (mock)</span></div>
              <div className="flex justify-between gap-2"><span>Context pruning / tokens</span><span className="text-[var(--nr-fg-secondary)]">Awaiting backend</span></div>
              <div className="flex justify-between gap-2"><span>Calibrated confidence</span><span className="text-[var(--nr-fg-secondary)]">Not provided</span></div>
            </div>
            <p>Suspicious files (sample): {task.analysis.suspiciousFiles.join(', ')}</p>
            <p>Limitations: {task.rootCause.limitations[0]}</p>
            <Link
              to={`/bug-repair/${task.id}`}
              className="inline-flex items-center gap-1 text-[var(--nr-accent)] hover:underline pt-1"
            >
              <span>Open full Monaco diff & 17-stage view</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        )}
      </div>

      <ApprovalModal
        open={approvalOpen}
        request={{ ...MOCK_PENDING_APPROVAL, versionId }}
        onClose={() => setApprovalOpen(false)}
        onApprove={(note) => {
          decideApproval(task.id, 'APPROVED', `[${versionId}] ${note || 'Approved in contextual workspace.'}`);
          toast.success(`Approved revision ${versionId} (mock state).`);
        }}
        onReject={(note) => {
          decideApproval(task.id, 'REJECTED', `[${versionId}] ${note || 'Rejected in contextual workspace.'}`);
          toast.info(`Rejected revision ${versionId}.`);
        }}
        onRequestChanges={(note) => {
          decideApproval(task.id, 'NEEDS_REVIEW', `[${versionId}] ${note || 'Changes requested.'}`);
          toast.info('Requested revision changes.');
        }}
      />
    </div>
  );
}

function RepositoryWorkspaceView() {
  const files = useMemo(() => flattenFiles(SEED_FILE_TREE), []);
  const [selectedPath, setSelectedPath] = useState(files[0]?.path ?? '');
  const active = files.find((f) => f.path === selectedPath) ?? files[0];

  return (
    <div className="space-y-4">
      <div className="pb-3 border-b border-[var(--nr-border)] space-y-1">
        <div className="text-sm font-medium text-[var(--nr-fg)]">acme/auth-gateway</div>
        <div className="flex items-center gap-2 text-xs text-[var(--nr-fg-muted)]">
          <Lock className="w-3 h-3" aria-hidden="true" />
          <span>Read-only by default · GitHub sample</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {files.map((f) => (
          <button
            key={f.path}
            type="button"
            onClick={() => setSelectedPath(f.path)}
            className={`px-2.5 py-1 rounded-md font-mono text-[11px] cursor-pointer ${
              selectedPath === f.path
                ? 'bg-[var(--nr-primary-bg)] text-[var(--nr-primary-fg)]'
                : 'bg-[var(--nr-bg-subtle)] text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]'
            }`}
          >
            {f.name}
          </button>
        ))}
      </div>

      {active && (
        <div className="rounded-xl border border-[var(--nr-border)] bg-[var(--nr-bg)] overflow-hidden">
          <div className="px-3 py-2 bg-[var(--nr-bg-subtle)] border-b border-[var(--nr-border)] font-mono text-[11px] text-[var(--nr-fg-muted)]">
            {active.path}
          </div>
          <pre className="p-3 overflow-x-auto font-mono text-[11px] leading-relaxed text-[var(--nr-fg-secondary)]">
            {active.content}
          </pre>
        </div>
      )}

      <div className="pt-2 border-t border-[var(--nr-border)] text-xs flex items-center justify-between">
        <span className="text-[var(--nr-fg-muted)]">Write actions require approval</span>
        <Link to="/engineering" className="inline-flex items-center gap-1 text-[var(--nr-accent)] hover:underline">
          <span>Open full editor</span>
          <ExternalLink className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}

function AppBuilderWorkspaceView() {
  const [tab, setTab] = useState<'preview' | 'code'>('preview');
  const [activeFile, setActiveFile] = useState(MOCK_APP_BUILDER_SAMPLE.files[0].path);
  const currentFile =
    MOCK_APP_BUILDER_SAMPLE.files.find((f) => f.path === activeFile) ?? MOCK_APP_BUILDER_SAMPLE.files[0];

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-[var(--nr-fg)]">Expense Tracker (Starter)</h3>
        <p className="text-xs text-[var(--nr-fg-muted)]">{MOCK_APP_BUILDER_SAMPLE.summary}</p>
      </div>

      <div className="text-xs space-y-1 pb-3 border-b border-[var(--nr-border)]">
        <div className="font-medium text-[var(--nr-fg)]">Proposed stack</div>
        <div className="text-[var(--nr-fg-muted)]">
          {MOCK_APP_BUILDER_SAMPLE.proposedStack.frontend} · {MOCK_APP_BUILDER_SAMPLE.proposedStack.backend}
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--nr-bg-subtle)] w-fit">
        {(['preview', 'code'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setTab(mode)}
            className={`px-3 py-1 rounded-md text-xs font-medium capitalize cursor-pointer ${
              tab === mode ? 'bg-[var(--nr-surface)] text-[var(--nr-fg)]' : 'text-[var(--nr-fg-muted)]'
            }`}
          >
            {mode}
          </button>
        ))}
      </div>

      {tab === 'preview' ? (
        <div className="rounded-xl border border-[var(--nr-border)] overflow-hidden bg-white h-[280px]">
          <iframe
            title="Isolated application preview"
            sandbox="allow-scripts"
            srcDoc={MOCK_APP_BUILDER_SAMPLE.previewHtml}
            className="w-full h-full border-0"
          />
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {MOCK_APP_BUILDER_SAMPLE.files.map((f) => (
              <button
                key={f.path}
                type="button"
                onClick={() => setActiveFile(f.path)}
                className={`px-2.5 py-1 rounded-md font-mono text-[11px] cursor-pointer ${
                  activeFile === f.path
                    ? 'bg-[var(--nr-primary-bg)] text-[var(--nr-primary-fg)]'
                    : 'bg-[var(--nr-bg-subtle)] text-[var(--nr-fg-muted)]'
                }`}
              >
                {f.path}
              </button>
            ))}
          </div>
          <pre className="rounded-xl border border-[var(--nr-border)] bg-[var(--nr-bg)] p-3 overflow-x-auto font-mono text-[11px] text-[var(--nr-fg-secondary)]">
            {currentFile.code}
          </pre>
        </div>
      )}

      <div className="flex items-center gap-2 pt-1">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => toast.info('Project ZIP export requires the backend generator service.')}
        >
          <Download className="w-3.5 h-3.5" />
          Export ZIP
        </Button>
      </div>
    </div>
  );
}

function MlWorkspaceView() {
  const experiments = useWorkspaceStore((s) => s.experiments);
  const datasets = useWorkspaceStore((s) => s.datasets);
  const [showConfig, setShowConfig] = useState(false);
  const exp = experiments[0];
  const ds = datasets[0];

  return (
    <div className="space-y-4">
      <div className="pb-3 border-b border-[var(--nr-border)]">
        <div className="text-sm font-medium text-[var(--nr-fg)]">{ds?.name || 'Uploaded dataset'}</div>
        <div className="mt-1 text-xs text-[var(--nr-fg-muted)] tabular-nums">
          {ds?.rows.toLocaleString()} rows · {ds?.columns} columns · Missing: {ds?.missingRate} · Sample record
        </div>
      </div>

      {exp && exp.lossCurve.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-[var(--nr-fg)]">Sample training curve (mock data)</h3>
          <div className="h-44 rounded-xl border border-[var(--nr-border)] bg-[var(--nr-bg)] p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={exp.lossCurve}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--nr-border)" />
                <XAxis dataKey="epoch" tick={{ fontSize: 10, fill: 'var(--nr-fg-muted)' }} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--nr-fg-muted)' }} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--nr-surface-elevated)',
                    borderColor: 'var(--nr-border-strong)',
                    fontSize: 11,
                  }}
                />
                <Line type="monotone" dataKey="trainLoss" name="Train" stroke="#2563eb" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="valLoss" name="Validation" stroke="#d97706" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="pt-2 border-t border-[var(--nr-border)]">
        <button
          type="button"
          onClick={() => setShowConfig((v) => !v)}
          className="flex items-center gap-1.5 text-xs font-medium text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
          aria-expanded={showConfig}
        >
          {showConfig ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          <span>Advanced configuration</span>
        </button>
        {showConfig && (
          <div className="mt-3 rounded-lg border border-[var(--nr-border)] bg-[var(--nr-bg)] p-3 text-xs space-y-2 text-[var(--nr-fg-secondary)]">
            <div className="flex justify-between"><span>Model</span><span className="font-mono">{exp?.modelName}</span></div>
            <div className="flex justify-between"><span>Epochs</span><span className="tabular-nums">{exp?.epochs}</span></div>
            <div className="flex justify-between"><span>Learning rate</span><span className="tabular-nums">{exp?.learningRate}</span></div>
            <div className="flex justify-between"><span>Batch size</span><span className="tabular-nums">{exp?.batchSize}</span></div>
          </div>
        )}
      </div>

      <Link to="/ml-lab" className="inline-flex items-center gap-1 text-xs text-[var(--nr-accent)] hover:underline">
        <span>Open full AI/ML Lab</span>
        <ExternalLink className="w-3 h-3" />
      </Link>
    </div>
  );
}

function ResearchWorkspaceView() {
  const papers = useWorkspaceStore((s) => s.papers);
  const paper = papers[0];
  if (!paper) return null;

  return (
    <div className="space-y-4">
      <div className="pb-3 border-b border-[var(--nr-border)]">
        <div className="text-[11px] text-[var(--nr-fg-muted)]">
          {paper.venue} · {paper.year} · Sample metadata
        </div>
        <h3 className="mt-1 text-sm font-semibold text-[var(--nr-fg)] leading-snug">{paper.title}</h3>
        <div className="mt-0.5 text-xs text-[var(--nr-fg-muted)]">{paper.authors}</div>
      </div>

      <div className="space-y-2 text-xs">
        <h4 className="font-semibold text-[var(--nr-fg)]">Verified source excerpts</h4>
        <ul className="list-disc pl-4 space-y-1.5 text-[var(--nr-fg-secondary)] leading-relaxed">
          {paper.sourceExcerpts.map((ex, i) => (
            <li key={i}>{ex}</li>
          ))}
        </ul>
      </div>

      <div className="space-y-2 text-xs pt-2 border-t border-[var(--nr-border)]">
        <h4 className="font-semibold text-[var(--nr-fg)]">AI interpretation (review needed)</h4>
        <ul className="list-disc pl-4 space-y-1.5 text-[var(--nr-fg-muted)] leading-relaxed">
          {paper.aiSuggestions.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      </div>

      <Link to="/research" className="inline-flex items-center gap-1 text-xs text-[var(--nr-accent)] hover:underline">
        <span>Open full Research view</span>
        <ExternalLink className="w-3 h-3" />
      </Link>
    </div>
  );
}

function TasksWorkspaceView() {
  return (
    <div className="space-y-3">
      <p className="text-xs text-[var(--nr-fg-muted)]">
        Background tasks run asynchronously so you can keep chatting. Shown below are mock sample tasks. Percentages are omitted when exact backend progress is unknown.
      </p>
      <div className="divide-y divide-[var(--nr-border)] border border-[var(--nr-border)] rounded-xl overflow-hidden">
        {MOCK_JOBS.map((job) => {
          const isRunning = job.state === 'running' || job.state === 'queued';
          return (
            <div key={job.id} className="p-3.5 space-y-2 bg-[var(--nr-bg)]">
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-medium text-[var(--nr-fg)]">{job.title}</div>
                <span className="text-[10px] font-mono text-[var(--nr-fg-muted)] shrink-0">{job.id}</span>
              </div>
              <div className="text-[11px] text-[var(--nr-fg-muted)]">
                <span className="capitalize font-medium text-[var(--nr-fg-secondary)]">
                  {job.state.replace(/_/g, ' ')}
                </span>{' '}
                · {job.stageLabel}
              </div>
              {isRunning && (
                <div
                  role="progressbar"
                  aria-label={`${job.title} in progress`}
                  className="h-1 w-full overflow-hidden rounded-full bg-[var(--nr-bg-subtle)]"
                >
                  <div className="h-full w-1/3 bg-[var(--nr-accent)] animate-pulse rounded-full" />
                </div>
              )}
              <div className="flex items-center gap-2 pt-0.5">
                {job.canCancel && (
                  <button
                    type="button"
                    onClick={() => toast.info(`Cancel request for ${job.id} requires the backend job runner.`)}
                    className="text-[11px] text-[var(--nr-fg-muted)] hover:text-[var(--nr-danger)] cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                {job.canRetry && (
                  <button
                    type="button"
                    onClick={() => toast.info(`Retry request for ${job.id} requires the backend job runner.`)}
                    className="text-[11px] text-[var(--nr-accent)] hover:underline cursor-pointer"
                  >
                    Retry
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
