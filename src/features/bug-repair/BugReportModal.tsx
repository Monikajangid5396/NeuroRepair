import React, { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Upload, X, AlertCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Modal } from '../../components/ui/Primitives';
import { bugReportSchema, type BugReportFormValues } from '../../schemas/forms';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { analyzeBugRepairWithAI } from '../../services/api';
import { buildStagesUpTo } from '../../constants/repairStatus';
import type { BugRepairTask } from '../../types/domain';
import { computeDiffStats } from '../../utils/bugRepair';

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.log', '.txt', '.json', '.md', '.ts', '.tsx', '.js', '.py', '.csv'];

export function BugReportModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (taskId: string) => void;
}) {
  const repositories = useWorkspaceStore((s) => s.repositories);
  const user = useWorkspaceStore((s) => s.user);
  const addBugRepair = useWorkspaceStore((s) => s.addBugRepair);

  const [files, setFiles] = useState<Array<{ name: string; sizeBytes: number; type: string }>>([]);
  const [dragActive, setDragActive] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<BugReportFormValues>({
    resolver: zodResolver(bugReportSchema),
    defaultValues: {
      repositoryId: repositories[0]?.id ?? '',
      branch: repositories[0]?.defaultBranch ?? 'main',
      title: '',
      description: '',
      errorMessage: '',
      stackTrace: '',
      relatedFile: '',
      expectedBehavior: '',
      actualBehavior: '',
      reproductionSteps: '',
      failingTest: '',
    },
  });

  const selectedRepoId = watch('repositoryId');
  const selectedRepo = repositories.find((r) => r.id === selectedRepoId) ?? repositories[0];

  const handleFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    const accepted: Array<{ name: string; sizeBytes: number; type: string }> = [];
    for (const file of Array.from(incoming)) {
      const lower = file.name.toLowerCase();
      if (!ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
        toast.error(`${file.name}: unsupported file type.`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        toast.error(`${file.name}: exceeds 2 MB limit.`);
        continue;
      }
      accepted.push({ name: file.name, sizeBytes: file.size, type: file.type || 'text/plain' });
    }
    setFiles((prev) => [...prev, ...accepted].slice(0, 5));
  };

  const onSubmit = async (values: BugReportFormValues) => {
    const repo = repositories.find((r) => r.id === values.repositoryId);
    if (!repo) {
      setSubmitError('Selected repository could not be found.');
      return;
    }

    setSubmitError(null);
    setAnalyzing(true);
    const taskId = `NR-${Math.floor(1100 + Math.random() * 8800)}`;
    const now = new Date().toISOString();

    try {
      const { analysis } = await analyzeBugRepairWithAI({
        repository: repo.name,
        branch: values.branch,
        title: values.title,
        description: values.description,
        errorMessage: values.errorMessage,
        stackTrace: values.stackTrace,
        relatedFile: values.relatedFile,
        expectedBehavior: values.expectedBehavior,
        actualBehavior: values.actualBehavior,
        reproductionSteps: values.reproductionSteps,
        failingTest: values.failingTest,
      });

      const diff = computeDiffStats(analysis.patch.originalCode, analysis.patch.modifiedCode);

      const newTask: BugRepairTask = {
        id: taskId,
        title: values.title,
        repositoryId: repo.id,
        repositoryName: repo.name,
        branch: values.branch,
        description: values.description,
        errorMessage: values.errorMessage,
        stackTrace: values.stackTrace || '',
        relatedFile: values.relatedFile || undefined,
        expectedBehavior: values.expectedBehavior,
        actualBehavior: values.actualBehavior,
        reproductionSteps: values.reproductionSteps,
        failingTest: values.failingTest || undefined,
        attachments: files,
        status: 'NEEDS_REVIEW',
        dataSource: 'live_ai',
        createdAt: now,
        updatedAt: now,
        owner: user.name,
        stages: buildStagesUpTo(16, 17),
        analysis: {
          languages: [{ name: repo.language, sharePercent: 100 }],
          totalFiles: repo.filesCount,
          parsedFiles: repo.filesCount,
          commitsAnalyzed: 0,
          suspiciousFiles: analysis.faultLocations.map((f) => f.filePath),
          nodes: analysis.faultLocations.slice(0, 4).map((f, idx) => ({
            id: `n-${idx}`,
            label: f.filePath.split('/').pop() || f.filePath,
            group: idx === 0 ? 'core' : 'service',
            x: 130 + idx * 140,
            y: idx % 2 === 0 ? 85 : 155,
          })),
          edges: analysis.faultLocations.slice(1, 4).map((_, idx) => ({
            from: 'n-0',
            to: `n-${idx + 1}`,
          })),
        },
        faultLocations: analysis.faultLocations.map((loc) => ({
          ...loc,
          relatedTests: values.failingTest ? [values.failingTest] : undefined,
        })),
        rootCause: analysis.rootCause,
        repairPlan: analysis.repairPlan,
        patch: {
          ...analysis.patch,
          filesModified: 1,
          optimizedChangedLines: diff.totalChanged,
          behavioralPreservation: 'Requires verification in an isolated repository sandbox before merge.',
        },
        sandbox: {
          environment: 'Not executed (report-only AI analysis)',
          runtime: 'Awaiting backend sandbox runner',
          buildCommand: 'npm run build',
          testCommand: 'npm test',
          status: 'not_executed',
          timeoutSec: 60,
          resourceSummary: 'No container invoked',
          logs: [
            'Live Gemini AI analysis completed from submitted bug report.',
            'No untrusted repository code was executed inside the browser or preview server.',
          ],
          note: 'Connect a secure backend sandbox runner to execute build/test verification automatically.',
        },
        verification: analysis.recommendedChecks.map((check, i) => ({
          id: `rc-${i}`,
          category:
            check.category.includes('Syntax')
              ? 'Syntax Validation'
              : check.category.includes('Compil')
                ? 'Compilation'
                : check.category.includes('Integration')
                  ? 'Integration Tests'
                  : check.category.includes('Regression')
                    ? 'Regression Tests'
                    : check.category.includes('Security')
                      ? 'Security Checks'
                      : check.category.includes('Static')
                        ? 'Static Analysis'
                        : 'Unit Tests',
          status: 'not_available',
          summary: `${check.description} (Pending live sandbox run)`,
          command: check.command,
        })),
      };

      addBugRepair(newTask);
      toast.success(`Live AI analysis completed for ${taskId}. Ready for human review.`);
      reset();
      setFiles([]);
      onClose();
      onCreated(taskId);
    } catch (error) {
      // Never silently fabricate an AI response on error; show error and allow explicit queue-only save
      const msg = error instanceof Error ? error.message : 'AI analysis failed.';
      setSubmitError(msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleQueueWithoutAI = () => {
    const vals = watch();
    if (!vals.title.trim() || vals.title.trim().length < 5) {
      setSubmitError('Enter a valid bug title (at least 5 characters) before queueing.');
      return;
    }
    const repo = repositories.find((r) => r.id === vals.repositoryId) ?? repositories[0];
    if (!repo) return;
    const taskId = `NR-${Math.floor(1100 + Math.random() * 8800)}`;
    const now = new Date().toISOString();
    const queuedTask: BugRepairTask = {
      id: taskId,
      title: vals.title,
      repositoryId: repo.id,
      repositoryName: repo.name,
      branch: vals.branch || repo.defaultBranch,
      description: vals.description || 'Queued bug report awaiting backend analysis.',
      errorMessage: vals.errorMessage || 'Pending error details',
      stackTrace: vals.stackTrace || '',
      relatedFile: vals.relatedFile || undefined,
      expectedBehavior: vals.expectedBehavior || 'Pending specification',
      actualBehavior: vals.actualBehavior || 'Pending observation',
      reproductionSteps: vals.reproductionSteps || 'Pending steps',
      failingTest: vals.failingTest || undefined,
      attachments: files,
      status: 'QUEUED',
      dataSource: 'sample_record',
      createdAt: now,
      updatedAt: now,
      owner: user.name,
      stages: buildStagesUpTo(1, 2),
      analysis: {
        languages: [{ name: repo.language, sharePercent: 100 }],
        totalFiles: repo.filesCount,
        parsedFiles: 0,
        commitsAnalyzed: 0,
        suspiciousFiles: [],
        nodes: [],
        edges: [],
      },
      faultLocations: [],
      rootCause: {
        detectedIssue: 'Queued — live analysis has not run yet.',
        hypothesis: 'No AI hypothesis generated while task is queued.',
        confirmedFacts: [vals.errorMessage || 'Bug report captured in local queue.'],
        affectedComponents: [],
        potentialSideEffects: [],
        limitations: ['Task was saved to queue without live AI execution.'],
      },
      repairPlan: ['Run repository ingestion and fault localization once AI/backend service is available.'],
      patch: {
        filePath: vals.relatedFile || 'unassigned',
        language: 'typescript',
        explanation: 'No patch generated yet.',
        originalCode: '// Original file not loaded yet',
        modifiedCode: '// Modified patch pending analysis',
        optimizationNote: 'Pending patch generation.',
        removedUnnecessaryChanges: 'None.',
        filesModified: 0,
      },
      sandbox: {
        environment: 'Not allocated',
        runtime: 'Pending',
        buildCommand: 'npm run build',
        testCommand: 'npm test',
        status: 'not_executed',
        timeoutSec: 60,
        resourceSummary: 'Not executed',
        logs: ['Task queued locally.'],
        note: 'Execution pending.',
      },
      verification: [
        { id: 'q1', category: 'Syntax Validation', status: 'not_available', summary: 'Pending patch generation.' },
      ],
    };

    addBugRepair(queuedTask);
    toast.info(`Saved ${taskId} to the queue (no AI analysis executed).`);
    reset();
    setFiles([]);
    setSubmitError(null);
    onClose();
    onCreated(taskId);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Start new bug repair"
      description="Submits structured defect context to the server-side Gemini analysis endpoint. No untrusted code is executed locally."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {submitError && (
          <div className="rounded-lg border border-red-500/30 bg-[var(--nr-danger-subtle)] p-3 text-xs text-[var(--nr-danger)] space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
            <button
              type="button"
              onClick={handleQueueWithoutAI}
              className="underline font-medium cursor-pointer"
            >
              Save task as QUEUED without running AI analysis
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="br-repo" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Repository
            </label>
            <select
              id="br-repo"
              {...register('repositoryId')}
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
            >
              {repositories.map((repo) => (
                <option key={repo.id} value={repo.id}>
                  {repo.name} ({repo.connectionType === 'uploaded_archive' ? 'Archive' : repo.provider})
                </option>
              ))}
            </select>
            {errors.repositoryId && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.repositoryId.message}</p>}
          </div>

          <div>
            <label htmlFor="br-branch" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Branch
            </label>
            <input
              id="br-branch"
              list="br-branch-options"
              {...register('branch')}
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)] font-mono"
            />
            <datalist id="br-branch-options">
              {selectedRepo?.branches.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
            {errors.branch && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.branch.message}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="br-title" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
            Bug title
          </label>
          <input
            id="br-title"
            {...register('title')}
            placeholder="e.g., Timeout error when retrying empty webhook payloads"
            className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
          />
          {errors.title && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.title.message}</p>}
        </div>

        <div>
          <label htmlFor="br-desc" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
            Bug description
          </label>
          <textarea
            id="br-desc"
            rows={2}
            {...register('description')}
            placeholder="Explain when the bug happens, impact, and relevant context."
            className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
          />
          {errors.description && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.description.message}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="br-error" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Error message
            </label>
            <input
              id="br-error"
              {...register('errorMessage')}
              placeholder="TypeError: Cannot read properties..."
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-xs font-mono text-[var(--nr-fg)]"
            />
            {errors.errorMessage && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.errorMessage.message}</p>}
          </div>

          <div>
            <label htmlFor="br-file" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Related file or function (optional)
            </label>
            <input
              id="br-file"
              {...register('relatedFile')}
              placeholder="src/webhooks/handler.ts"
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-xs font-mono text-[var(--nr-fg)]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="br-stack" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
            Stack trace (optional)
          </label>
          <textarea
            id="br-stack"
            rows={3}
            {...register('stackTrace')}
            placeholder="Paste stack trace lines here..."
            className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-xs font-mono text-[var(--nr-fg)]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="br-expected" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Expected behavior
            </label>
            <textarea
              id="br-expected"
              rows={2}
              {...register('expectedBehavior')}
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-xs text-[var(--nr-fg)]"
            />
            {errors.expectedBehavior && (
              <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.expectedBehavior.message}</p>
            )}
          </div>
          <div>
            <label htmlFor="br-actual" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Actual behavior
            </label>
            <textarea
              id="br-actual"
              rows={2}
              {...register('actualBehavior')}
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-xs text-[var(--nr-fg)]"
            />
            {errors.actualBehavior && (
              <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.actualBehavior.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="br-repro" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Reproduction steps
            </label>
            <textarea
              id="br-repro"
              rows={2}
              {...register('reproductionSteps')}
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-xs text-[var(--nr-fg)]"
            />
            {errors.reproductionSteps && (
              <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.reproductionSteps.message}</p>
            )}
          </div>
          <div>
            <label htmlFor="br-test" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Failing test info (optional)
            </label>
            <textarea
              id="br-test"
              rows={2}
              {...register('failingTest')}
              placeholder="tests/handler.test.ts > handles empty body"
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-xs font-mono text-[var(--nr-fg)]"
            />
          </div>
        </div>

        {/* Drag & drop file attachment */}
        <div>
          <span className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
            Additional logs or source files (optional, max 2 MB each)
          </span>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-lg border border-dashed p-3 text-center text-xs cursor-pointer transition-colors ${
              dragActive
                ? 'border-[var(--nr-accent)] bg-[var(--nr-accent-subtle)]'
                : 'border-[var(--nr-border-strong)] bg-[var(--nr-bg-subtle)] hover:border-[var(--nr-accent)]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ALLOWED_EXTENSIONS.join(',')}
              onChange={(e) => handleFiles(e.target.files)}
              className="hidden"
            />
            <Upload className="w-4 h-4 mx-auto mb-1 text-[var(--nr-fg-muted)]" />
            <span className="text-[var(--nr-fg-secondary)]">Drop files here or click to attach</span>
          </div>
          {files.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {files.map((f) => (
                <span
                  key={f.name}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[var(--nr-bg-subtle)] border border-[var(--nr-border)] text-xs text-[var(--nr-fg-secondary)]"
                >
                  {f.name}
                  <button
                    type="button"
                    aria-label={`Remove ${f.name}`}
                    onClick={() => setFiles((p) => p.filter((x) => x.name !== f.name))}
                    className="hover:text-[var(--nr-danger)] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-[var(--nr-border)] flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={analyzing}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={analyzing}>
            {analyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing with Gemini...
              </>
            ) : (
              'Submit & analyze'
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
