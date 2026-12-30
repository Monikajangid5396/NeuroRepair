
import { ConfiguredBugLocalization } from '../bug-repair/ConfiguredBugLocalization';
import { ConfiguredRepositoryAnalysis } from '../repositories/ConfiguredRepositoryAnalysis';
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
  Search,
  ChevronDown,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import type { WorkspacePanelKind } from '../../lib/api/contracts';
import {
  MOCK_APP_BUILDER_SAMPLE,
  MOCK_DOCUMENT_SAMPLE,
  MOCK_JOBS,
} from '../../mocks/mockAdapter';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { useUiStore } from '../../stores/uiStore';
import { t } from '../../lib/i18n';
import { Button } from '../../components/ui/Primitives';

export function ContextualWorkspacePanel({
  kind,
  onClose,
  initialPrompt = '',
  repositoryId,
  repositoryName,
}: {
  kind: Exclude<WorkspacePanelKind, 'none'>;
  onClose: () => void;
  initialPrompt?: string;
  repositoryId?: string;
  repositoryName?: string;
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
          <span className="text-[11px] text-[var(--nr-fg-muted)] shrink-0">{kind === 'zip-repair' || kind === 'repository'
            ? '· Local repository'
            : '· Mock preview'}</span>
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
        {kind === 'zip-repair' && (
          <>
            <p className="text-xs text-[var(--nr-fg-muted)]">
              {repositoryId
                ? `Selected imported project: ${repositoryName || repositoryId}. Static repair only.`
                : 'Uses the trusted server-configured Python repository.'}
            </p>
            <ConfiguredBugLocalization
              key={repositoryId ?? 'configured'}
              initialPrompt={initialPrompt}
              repositoryId={repositoryId}
              repositoryName={repositoryName}
            />
          </>
        )}
        {kind === 'repository' && (
          <ConfiguredRepositoryAnalysis
            initialPrompt={initialPrompt}
          />
        )}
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
