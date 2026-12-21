import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ChevronRight,
  ChevronDown,
  FileCode2,
  Folder,
  FolderOpen,
  Search,
  Copy,
  Download,
  Check,
  Code2,
  X,
  GitBranch,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { toast } from 'sonner';
import { SEED_FILE_TREE } from '../../data/seedData';
import type { RepoFileNode } from '../../types/domain';
import { Button } from '../../components/ui/Primitives';
import { useUiStore } from '../../stores/uiStore';
import { hasPermission, requiredRoleLabel } from '../../lib/permissions';
import { explainCodeWithAI } from '../../services/api';
import { MarkdownContent } from '../../components/chat/MarkdownContent';

const MonacoEditor = lazy(() => import('@monaco-editor/react'));
const MonacoDiffEditor = lazy(() =>
  import('@monaco-editor/react').then((mod) => ({ default: mod.DiffEditor })),
);

function flattenFiles(nodes: RepoFileNode[]): RepoFileNode[] {
  const out: RepoFileNode[] = [];
  for (const n of nodes) {
    if (n.type === 'file') out.push(n);
    else if (n.children) out.push(...flattenFiles(n.children));
  }
  return out;
}

export function EngineeringPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const theme = useUiStore((s) => s.theme);
  const activeRole = useUiStore((s) => s.activeRole);
  const canEditCode = hasPermission(activeRole, 'code:edit');
  const allFiles = useMemo(() => flattenFiles(SEED_FILE_TREE), []);

  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(['src', 'src/auth', 'src/routes', 'tests']),
  );
  const [fileSearch, setFileSearch] = useState('');
  const [openTabs, setOpenTabs] = useState<string[]>(['src/auth/tokenService.ts', 'src/routes/authRoutes.ts']);
  const [activePath, setActivePath] = useState<string>('src/auth/tokenService.ts');
  const [contents, setContents] = useState<Record<string, string>>(() =>
    Object.fromEntries(allFiles.map((f) => [f.path, f.content ?? ''])),
  );
  const [diffMode, setDiffMode] = useState(false);
  const [bottomTab, setBottomTab] = useState<'logs' | 'tests' | 'problems'>('tests');
  const [copied, setCopied] = useState(false);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiExplanation, setAiExplanation] = useState<string>('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    const requestedFile = searchParams.get('file');
    if (requestedFile && allFiles.some((f) => f.path === requestedFile)) {
      setOpenTabs((prev) => (prev.includes(requestedFile) ? prev : [...prev, requestedFile]));
      setActivePath(requestedFile);
      const parts = requestedFile.split('/');
      const foldersToOpen: string[] = [];
      for (let i = 0; i < parts.length - 1; i += 1) {
        foldersToOpen.push(parts.slice(0, i + 1).join('/'));
      }
      if (foldersToOpen.length > 0) {
        setExpanded((prev) => {
          const next = new Set(prev);
          for (const folder of foldersToOpen) next.add(folder);
          return next;
        });
      }
    }
  }, [searchParams, allFiles]);

  const activeFile = allFiles.find((f) => f.path === activePath) ?? allFiles[0];
  const currentCode = contents[activeFile.path] ?? activeFile.content ?? '';
  const isDirty = currentCode !== (activeFile.content ?? '');

  const toggleFolder = (path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const openFile = (path: string) => {
    if (!openTabs.includes(path)) {
      setOpenTabs((prev) => [...prev, path]);
    }
    setActivePath(path);
    const next = new URLSearchParams(searchParams);
    next.set('file', path);
    setSearchParams(next, { replace: true });
  };

  const closeTab = (path: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const remaining = openTabs.filter((t) => t !== path);
    setOpenTabs(remaining);
    if (activePath === path && remaining.length > 0) {
      setActivePath(remaining[0]);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(currentCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = () => {
    const blob = new Blob([currentCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.name;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${activeFile.name}`);
  };

  const handleExplain = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await explainCodeWithAI({
        filePath: activeFile.path,
        language: activeFile.language || 'typescript',
        code: currentCode,
        question: aiQuestion.trim() || undefined,
      });
      setAiExplanation(res.explanation);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'Unable to explain file.');
    } finally {
      setAiLoading(false);
    }
  };

  const renderTree = (nodes: RepoFileNode[], depth = 0) =>
    nodes.map((node) => {
      if (node.type === 'folder') {
        const isOpen = expanded.has(node.path);
        return (
          <div key={node.path}>
            <button
              type="button"
              onClick={() => toggleFolder(node.path)}
              style={{ paddingLeft: `${depth * 12 + 10}px` }}
              className="w-full flex items-center gap-1.5 py-1.5 pr-2 text-xs text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
            >
              {isOpen ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
              {isOpen ? (
                <FolderOpen className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              ) : (
                <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              )}
              <span className="truncate font-medium">{node.name}</span>
            </button>
            {isOpen && node.children && renderTree(node.children, depth + 1)}
          </div>
        );
      }

      if (fileSearch.trim() && !node.path.toLowerCase().includes(fileSearch.trim().toLowerCase())) {
        return null;
      }

      const active = node.path === activePath;
      return (
        <button
          key={node.path}
          type="button"
          onClick={() => openFile(node.path)}
          style={{ paddingLeft: `${depth * 12 + 26}px` }}
          className={`w-full flex items-center gap-1.5 py-1.5 pr-2 text-xs truncate cursor-pointer ${
            active
              ? 'bg-[var(--nr-accent-subtle)] text-[var(--nr-accent)] font-medium'
              : 'text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)]'
          }`}
        >
          <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-80" />
          <span className="truncate">{node.name}</span>
        </button>
      );
    });

  const editorTheme = theme === 'light' ? 'vs' : 'vs-dark';

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] overflow-hidden">
      {/* Workspace Toolbar */}
      <div className="h-11 px-4 flex items-center justify-between gap-3 border-b border-[var(--nr-border)] bg-[var(--nr-surface)]">
        <div className="flex items-center gap-3 min-w-0 text-xs">
          <span className="font-semibold text-[var(--nr-fg)] whitespace-nowrap">acme/auth-gateway</span>
          <span className="inline-flex items-center gap-1 text-[var(--nr-fg-muted)] whitespace-nowrap">
            <GitBranch className="w-3.5 h-3.5" />
            fix/jwt-clock-skew
          </span>
          <span className="hidden md:inline text-[var(--nr-fg-muted)]">· Sample repository snapshot</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeFile.originalContent && (
            <div className="flex items-center p-0.5 rounded-lg bg-[var(--nr-bg-subtle)] border border-[var(--nr-border)]">
              <button
                type="button"
                onClick={() => setDiffMode(false)}
                className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                  !diffMode ? 'bg-[var(--nr-surface)] text-[var(--nr-fg)]' : 'text-[var(--nr-fg-muted)]'
                }`}
              >
                Code
              </button>
              <button
                type="button"
                onClick={() => setDiffMode(true)}
                className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                  diffMode ? 'bg-[var(--nr-surface)] text-[var(--nr-fg)]' : 'text-[var(--nr-fg-muted)]'
                }`}
              >
                Diff
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label="Copy current file"
            className="p-1.5 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            aria-label="Download current file"
            className="p-1.5 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Split Panels */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Project Explorer */}
        <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-[var(--nr-border)] bg-[var(--nr-surface)]">
          <div className="p-2.5 border-b border-[var(--nr-border)]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--nr-fg-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={fileSearch}
                onChange={(e) => setFileSearch(e.target.value)}
                placeholder="Filter files..."
                aria-label="Filter repository files"
                className="w-full rounded-md border border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] pl-8 pr-2 py-1.5 text-xs text-[var(--nr-fg)] placeholder:text-[var(--nr-fg-muted)]"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto py-2">{renderTree(SEED_FILE_TREE)}</div>
        </aside>

        {/* Center Editor + Bottom Output */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Open File Tabs */}
          <div className="flex items-center overflow-x-auto bg-[var(--nr-bg-subtle)] border-b border-[var(--nr-border)]">
            {openTabs.map((path) => {
              const name = path.split('/').pop() || path;
              const active = path === activePath;
              const tabDirty = (contents[path] ?? '') !== (allFiles.find((f) => f.path === path)?.content ?? '');
              return (
                <button
                  key={path}
                  type="button"
                  onClick={() => setActivePath(path)}
                  className={`flex items-center gap-2 px-3.5 py-2 text-xs border-r border-[var(--nr-border)] whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[var(--nr-surface)] text-[var(--nr-fg)] font-medium'
                      : 'text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5 opacity-75" />
                  <span>
                    {name}
                    {tabDirty ? ' •' : ''}
                  </span>
                  {openTabs.length > 1 && (
                    <span
                      role="button"
                      aria-label={`Close ${name}`}
                      onClick={(e) => closeTab(path, e)}
                      className="hover:text-[var(--nr-danger)] p-0.5 rounded"
                    >
                      <X className="w-3 h-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Breadcrumb Bar */}
          <div className="px-4 py-1 text-[11px] font-mono text-[var(--nr-fg-muted)] bg-[var(--nr-surface)] border-b border-[var(--nr-border)] flex items-center justify-between gap-2">
            <span className="truncate">{activeFile.path}</span>
            <span className="flex items-center gap-2 shrink-0">
              {!canEditCode && (
                <span
                  className="inline-flex items-center gap-1 font-sans text-amber-500"
                  title={`Requires ${requiredRoleLabel('code:edit')} to edit`}
                >
                  <Lock className="w-3 h-3" />
                  Read-only (UI preview)
                </span>
              )}
              <span>
                {activeFile.language}
                {isDirty ? ' · Unsaved local edits' : ''}
              </span>
            </span>
          </div>

          {/* Monaco Code / Diff Viewport */}
          <div className="flex-1 min-h-0 bg-[var(--nr-bg)]">
            <Suspense
              fallback={
                <div className="h-full flex items-center justify-center text-xs text-[var(--nr-fg-muted)]">
                  Loading Monaco Editor...
                </div>
              }
            >
              {diffMode && activeFile.originalContent ? (
                <MonacoDiffEditor
                  height="100%"
                  language={activeFile.language || 'typescript'}
                  theme={editorTheme}
                  original={activeFile.originalContent}
                  modified={currentCode}
                  options={{ readOnly: true, minimap: { enabled: false }, fontSize: 13 }}
                />
              ) : (
                <MonacoEditor
                  height="100%"
                  language={activeFile.language || 'typescript'}
                  theme={editorTheme}
                  value={currentCode}
                  onChange={(val) =>
                    setContents((prev) => ({
                      ...prev,
                      [activeFile.path]: val ?? '',
                    }))
                  }
                  options={{
                    readOnly: !canEditCode,
                    minimap: { enabled: false },
                    fontSize: 13,
                    wordWrap: 'on',
                    fontFamily: 'JetBrains Mono, monospace',
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                    padding: { top: 12 },
                  }}
                />
              )}
            </Suspense>
          </div>

          {/* Bottom Execution Output Panel (read-only authorized log output) */}
          <div className="h-40 shrink-0 border-t border-[var(--nr-border)] bg-[var(--nr-surface)] flex flex-col">
            <div className="flex items-center justify-between px-4 border-b border-[var(--nr-border)]">
              <div className="flex items-center gap-4">
                {(
                  [
                    ['tests', 'Test results'],
                    ['logs', 'Execution logs'],
                    ['problems', 'Problems'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setBottomTab(key)}
                    className={`py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                      bottomTab === key
                        ? 'border-[var(--nr-accent)] text-[var(--nr-fg)]'
                        : 'border-transparent text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[var(--nr-fg-muted)]">
                Read-only backend log preview
              </span>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-2.5 font-mono text-xs text-[var(--nr-fg-secondary)] space-y-1">
              {bottomTab === 'tests' && (
                <>
                  <div className="text-emerald-600 dark:text-emerald-400">PASS tests/tokenRotation.test.ts (sample log)</div>
                  <div>  ✓ rejects superseded refresh token with 401 instead of 500</div>
                  <div className="text-[var(--nr-fg-muted)]">Connect a sandbox execution backend to run live tests.</div>
                </>
              )}
              {bottomTab === 'logs' && (
                <>
                  <div>[backend-preview] Snapshot mounted: acme/auth-gateway@fix/jwt-clock-skew</div>
                  <div>[backend-preview] Static AST parser completed 284 files.</div>
                  <div className="text-[var(--nr-fg-muted)]">No interactive host shell is exposed to the browser.</div>
                </>
              )}
              {bottomTab === 'problems' && (
                <div className="text-[var(--nr-fg-muted)]">
                  0 TypeScript diagnostics detected on active sample snapshot.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right AI Context Panel */}
        <aside className="hidden xl:flex w-80 shrink-0 flex-col border-l border-[var(--nr-border)] bg-[var(--nr-surface)]">
          <div className="px-4 py-3 border-b border-[var(--nr-border)] flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[var(--nr-fg)] flex items-center gap-1.5">
              <Code2 className="w-3.5 h-3.5 text-[var(--nr-accent)]" />
              AI code context
            </h2>
            <span className="text-[11px] text-[var(--nr-fg-muted)]">Active file</span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="space-y-2">
              <label htmlFor="explain-prompt" className="block text-xs font-medium text-[var(--nr-fg-secondary)]">
                Ask about {activeFile.name}
              </label>
              <textarea
                id="explain-prompt"
                rows={3}
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder="Optional: e.g., What edge cases remain after adding the null check?"
                className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-xs text-[var(--nr-fg)] placeholder:text-[var(--nr-fg-muted)]"
              />
              <Button variant="primary" size="sm" className="w-full" onClick={() => void handleExplain()} disabled={aiLoading}>
                {aiLoading ? 'Analyzing file...' : 'Explain file with AI'}
              </Button>
            </div>

            {aiError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-[var(--nr-danger-subtle)] p-2.5 text-xs text-[var(--nr-danger)]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{aiError}</span>
              </div>
            )}

            {aiExplanation ? (
              <div className="pt-3 border-t border-[var(--nr-border)]">
                <MarkdownContent content={aiExplanation} />
              </div>
            ) : (
              <div className="pt-3 border-t border-[var(--nr-border)] text-xs text-[var(--nr-fg-muted)] space-y-2.5 leading-relaxed">
                <div className="font-medium text-[var(--nr-fg-secondary)]">How to use this panel:</div>
                <ol className="list-decimal list-inside space-y-1">
                  <li>Pick any file from the left folder tree.</li>
                  <li>Optionally ask a question above.</li>
                  <li>Click <strong className="text-[var(--nr-fg)]">Explain file with AI</strong> for a simple breakdown.</li>
                </ol>
                <p className="pt-1 text-[11px]">
                  Tip: Toggle <strong className="text-[var(--nr-fg-secondary)]">Code / Diff</strong> in the top bar when comparing edits.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
