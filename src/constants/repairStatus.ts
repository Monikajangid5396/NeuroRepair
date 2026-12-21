import type { RepairStageRecord, RepairTaskStatus, VerificationStatus } from '../types/domain';

export interface StatusMeta {
  label: string;
  tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger';
  textClass: string;
  dotClass: string;
  surfaceClass: string;
  progressPercent: number;
}

export const REPAIR_STATUS_META: Record<RepairTaskStatus, StatusMeta> = {
  QUEUED: {
    label: 'Queued',
    tone: 'neutral',
    textClass: 'text-slate-600 dark:text-slate-400',
    dotClass: 'bg-slate-400',
    surfaceClass: 'bg-slate-100 dark:bg-slate-800/80',
    progressPercent: 5,
  },
  VALIDATING: {
    label: 'Validating',
    tone: 'info',
    textClass: 'text-sky-700 dark:text-sky-300',
    dotClass: 'bg-sky-500',
    surfaceClass: 'bg-sky-50 dark:bg-sky-950/60',
    progressPercent: 10,
  },
  INGESTING: {
    label: 'Ingesting',
    tone: 'info',
    textClass: 'text-sky-700 dark:text-sky-300',
    dotClass: 'bg-sky-500',
    surfaceClass: 'bg-sky-50 dark:bg-sky-950/60',
    progressPercent: 18,
  },
  ANALYZING: {
    label: 'Analyzing',
    tone: 'info',
    textClass: 'text-blue-700 dark:text-blue-300',
    dotClass: 'bg-blue-500',
    surfaceClass: 'bg-blue-50 dark:bg-blue-950/60',
    progressPercent: 32,
  },
  LOCALIZING: {
    label: 'Localizing',
    tone: 'info',
    textClass: 'text-blue-700 dark:text-blue-300',
    dotClass: 'bg-blue-500',
    surfaceClass: 'bg-blue-50 dark:bg-blue-950/60',
    progressPercent: 46,
  },
  PLANNING: {
    label: 'Planning',
    tone: 'info',
    textClass: 'text-blue-700 dark:text-blue-300',
    dotClass: 'bg-blue-500',
    surfaceClass: 'bg-blue-50 dark:bg-blue-950/60',
    progressPercent: 54,
  },
  GENERATING_PATCH: {
    label: 'Generating patch',
    tone: 'info',
    textClass: 'text-blue-700 dark:text-blue-300',
    dotClass: 'bg-blue-500',
    surfaceClass: 'bg-blue-50 dark:bg-blue-950/60',
    progressPercent: 64,
  },
  OPTIMIZING_PATCH: {
    label: 'Optimizing patch',
    tone: 'info',
    textClass: 'text-blue-700 dark:text-blue-300',
    dotClass: 'bg-blue-500',
    surfaceClass: 'bg-blue-50 dark:bg-blue-950/60',
    progressPercent: 72,
  },
  EXECUTING: {
    label: 'Executing',
    tone: 'warning',
    textClass: 'text-amber-700 dark:text-amber-300',
    dotClass: 'bg-amber-500',
    surfaceClass: 'bg-amber-50 dark:bg-amber-950/60',
    progressPercent: 78,
  },
  TESTING: {
    label: 'Testing',
    tone: 'warning',
    textClass: 'text-amber-700 dark:text-amber-300',
    dotClass: 'bg-amber-500',
    surfaceClass: 'bg-amber-50 dark:bg-amber-950/60',
    progressPercent: 85,
  },
  VERIFYING: {
    label: 'Verifying',
    tone: 'warning',
    textClass: 'text-amber-700 dark:text-amber-300',
    dotClass: 'bg-amber-500',
    surfaceClass: 'bg-amber-50 dark:bg-amber-950/60',
    progressPercent: 90,
  },
  NEEDS_REVIEW: {
    label: 'Needs review',
    tone: 'warning',
    textClass: 'text-amber-700 dark:text-amber-300',
    dotClass: 'bg-amber-500',
    surfaceClass: 'bg-amber-50 dark:bg-amber-950/60',
    progressPercent: 94,
  },
  APPROVED: {
    label: 'Approved',
    tone: 'success',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    dotClass: 'bg-emerald-500',
    surfaceClass: 'bg-emerald-50 dark:bg-emerald-950/60',
    progressPercent: 100,
  },
  REJECTED: {
    label: 'Rejected',
    tone: 'danger',
    textClass: 'text-red-700 dark:text-red-300',
    dotClass: 'bg-red-500',
    surfaceClass: 'bg-red-50 dark:bg-red-950/60',
    progressPercent: 100,
  },
  COMPLETED: {
    label: 'Completed',
    tone: 'success',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    dotClass: 'bg-emerald-500',
    surfaceClass: 'bg-emerald-50 dark:bg-emerald-950/60',
    progressPercent: 100,
  },
  FAILED: {
    label: 'Failed',
    tone: 'danger',
    textClass: 'text-red-700 dark:text-red-300',
    dotClass: 'bg-red-500',
    surfaceClass: 'bg-red-50 dark:bg-red-950/60',
    progressPercent: 100,
  },
  CANCELLED: {
    label: 'Cancelled',
    tone: 'neutral',
    textClass: 'text-slate-600 dark:text-slate-400',
    dotClass: 'bg-slate-400',
    surfaceClass: 'bg-slate-100 dark:bg-slate-800/80',
    progressPercent: 100,
  },
};

export const VERIFICATION_STATUS_META: Record<
  VerificationStatus,
  { label: string; textClass: string }
> = {
  passed: { label: 'Passed', textClass: 'text-emerald-600 dark:text-emerald-400' },
  failed: { label: 'Failed', textClass: 'text-red-600 dark:text-red-400' },
  skipped: { label: 'Skipped', textClass: 'text-slate-500 dark:text-slate-400' },
  not_available: { label: 'Not available', textClass: 'text-slate-500 dark:text-slate-400' },
  inconclusive: { label: 'Inconclusive', textClass: 'text-amber-600 dark:text-amber-400' },
};

export const WORKFLOW_STAGES: Array<{ id: number; key: string; label: string }> = [
  { id: 1, key: 'request_validation', label: 'Request validation' },
  { id: 2, key: 'repository_acquisition', label: 'Repository acquisition' },
  { id: 3, key: 'repository_scanning', label: 'Repository scanning' },
  { id: 4, key: 'ast_parsing', label: 'AST parsing' },
  { id: 5, key: 'dependency_analysis', label: 'Dependency analysis' },
  { id: 6, key: 'git_history_analysis', label: 'Git history analysis' },
  { id: 7, key: 'context_construction', label: 'Context construction' },
  { id: 8, key: 'fault_localization', label: 'Fault localization' },
  { id: 9, key: 'root_cause_analysis', label: 'Root cause analysis' },
  { id: 10, key: 'repair_planning', label: 'Repair planning' },
  { id: 11, key: 'patch_generation', label: 'Patch generation' },
  { id: 12, key: 'patch_optimization', label: 'Patch optimization' },
  { id: 13, key: 'sandbox_execution', label: 'Sandbox execution' },
  { id: 14, key: 'build_verification', label: 'Build verification' },
  { id: 15, key: 'test_execution', label: 'Test execution' },
  { id: 16, key: 'final_verification', label: 'Final verification' },
  { id: 17, key: 'human_review', label: 'Human review' },
];

export function buildStagesUpTo(
  completedCount: number,
  activeStageId: number | null,
  failedStageId?: number,
): RepairStageRecord[] {
  const baseTime = Date.now() - completedCount * 4200;
  return WORKFLOW_STAGES.map((stage, idx) => {
    const startedAt = new Date(baseTime + idx * 3800).toISOString();
    const completedAt = new Date(baseTime + idx * 3800 + 2400).toISOString();

    if (failedStageId && stage.id === failedStageId) {
      return {
        ...stage,
        state: 'failed',
        startedAt,
        durationSec: 2.1,
        retries: 1,
        logs: [`Started ${stage.label.toLowerCase()}.`, 'Encountered blocking error requiring inspection.'],
        error: 'Execution stopped during verification check.',
      };
    }

    if (stage.id <= completedCount) {
      return {
        ...stage,
        state: 'completed',
        startedAt,
        completedAt,
        durationSec: Number((1.2 + (idx % 4) * 0.7).toFixed(1)),
        retries: 0,
        logs: [`Started ${stage.label.toLowerCase()}.`, `Completed ${stage.label.toLowerCase()} with structured output.`],
      };
    }

    if (activeStageId === stage.id) {
      return {
        ...stage,
        state: 'active',
        startedAt,
        retries: 0,
        logs: [`Awaiting ${stage.label.toLowerCase()} confirmation.`],
      };
    }

    return {
      ...stage,
      state: 'pending',
      retries: 0,
      logs: [],
    };
  });
}
