import type { BugRepairTask, RepairStageRecord, RepairTaskStatus } from '../types/domain';
import { REPAIR_STATUS_META } from '../constants/repairStatus';

export interface DiffStats {
  added: number;
  removed: number;
  unchanged: number;
  totalChanged: number;
}

/**
 * Computes added, removed, and unchanged line counts between original and modified code.
 * Uses an LCS-lite trimmed line comparison so unit tests stay deterministic and fast.
 */
export function computeDiffStats(originalCode: string, modifiedCode: string): DiffStats {
  const origLines = originalCode.replace(/\r\n/g, '\n').split('\n');
  const modLines = modifiedCode.replace(/\r\n/g, '\n').split('\n');

  const m = origLines.length;
  const n = modLines.length;

  // Classic LCS DP matrix for accurate minimal diff line counts
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (origLines[i] === modLines[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const unchanged = dp[0][0];
  const removed = m - unchanged;
  const added = n - unchanged;

  return {
    added,
    removed,
    unchanged,
    totalChanged: added + removed,
  };
}

/**
 * Calculates workflow progress percentage from explicit stage records.
 */
export function computeStageProgress(stages: RepairStageRecord[]): number {
  if (!stages.length) return 0;
  const completed = stages.filter((s) => s.state === 'completed' || s.state === 'skipped').length;
  const activeBonus = stages.some((s) => s.state === 'active') ? 0.4 : 0;
  return Math.min(100, Math.round(((completed + activeBonus) / stages.length) * 100));
}

export function isActiveStatus(status: RepairTaskStatus): boolean {
  return !['APPROVED', 'REJECTED', 'COMPLETED', 'FAILED', 'CANCELLED'].includes(status);
}

export function getStatusLabel(status: RepairTaskStatus): string {
  return REPAIR_STATUS_META[status]?.label ?? status;
}

export function filterRepairTasks(
  tasks: BugRepairTask[],
  query: string,
  filter: 'all' | 'active' | 'needs_review' | 'completed' | 'failed',
): BugRepairTask[] {
  const q = query.trim().toLowerCase();
  return tasks.filter((task) => {
    const matchesQuery =
      !q ||
      task.title.toLowerCase().includes(q) ||
      task.repositoryName.toLowerCase().includes(q) ||
      task.id.toLowerCase().includes(q) ||
      task.errorMessage.toLowerCase().includes(q);

    if (!matchesQuery) return false;

    if (filter === 'all') return true;
    if (filter === 'needs_review') return task.status === 'NEEDS_REVIEW';
    if (filter === 'completed') return task.status === 'COMPLETED' || task.status === 'APPROVED';
    if (filter === 'failed') return task.status === 'FAILED' || task.status === 'REJECTED' || task.status === 'CANCELLED';
    return isActiveStatus(task.status) && task.status !== 'NEEDS_REVIEW';
  });
}

export function formatRepairReportMarkdown(task: BugRepairTask): string {
  const diff = computeDiffStats(task.patch.originalCode, task.patch.modifiedCode);
  return [
    `# NeuroRepair Final Report: ${task.title}`,
    '',
    `- **Task ID**: ${task.id}`,
    `- **Repository**: ${task.repositoryName} (${task.branch})`,
    `- **Status**: ${getStatusLabel(task.status)}`,
    `- **Source**: ${task.dataSource === 'live_ai' ? 'Live Gemini AI Analysis' : 'Sample Workspace Record'}`,
    `- **Created**: ${task.createdAt}`,
    `- **Owner**: ${task.owner}`,
    '',
    '## Original Bug Report',
    task.description,
    '',
    task.errorMessage ? `**Error**: \`${task.errorMessage}\`` : '',
    '',
    '## Root Cause Analysis',
    `- **Detected Issue**: ${task.rootCause.detectedIssue}`,
    `- **AI Hypothesis**: ${task.rootCause.hypothesis}`,
    '',
    '### Confirmed Facts',
    ...task.rootCause.confirmedFacts.map((f) => `- ${f}`),
    '',
    '## Repair Plan',
    ...task.repairPlan.map((step, i) => `${i + 1}. ${step}`),
    '',
    '## Patch Summary',
    `- **File**: ${task.patch.filePath}`,
    `- **Lines Changed**: +${diff.added} / -${diff.removed}`,
    `- **Explanation**: ${task.patch.explanation}`,
    '',
    '## Verification Results',
    ...task.verification.map((v) => `- **${v.category}**: ${v.status.toUpperCase()} — ${v.summary}`),
    '',
    '## Known Limitations',
    ...task.rootCause.limitations.map((l) => `- ${l}`),
    task.approval
      ? `\n## Approval Record\n- **Decision**: ${task.approval.decision}\n- **Reviewer**: ${task.approval.reviewer}\n- **Note**: ${task.approval.note}\n- **Decided At**: ${task.approval.decidedAt}`
      : '',
  ]
    .filter((line) => line !== undefined)
    .join('\n');
}

/**
 * Computes a deterministic short patch version fingerprint so reviewers
 * verify they approve the exact code revision displayed in the diff viewer.
 */
export function computePatchVersionId(taskId: string, originalCode: string, modifiedCode: string): string {
  const input = `${taskId}|${originalCode}|${modifiedCode}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return `pv-${hex}`;
}

export function buildUnifiedDiff(filePath: string, originalCode: string, modifiedCode: string): string {
  const origLines = originalCode.replace(/\r\n/g, '\n').split('\n');
  const modLines = modifiedCode.replace(/\r\n/g, '\n').split('\n');
  const m = origLines.length;
  const n = modLines.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (origLines[i] === modLines[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const header = [`--- a/${filePath}`, `+++ b/${filePath}`, `@@ -1,${m} +1,${n} @@`];
  const body: string[] = [];

  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (origLines[i] === modLines[j]) {
      body.push(` ${origLines[i]}`);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      body.push(`-${origLines[i]}`);
      i += 1;
    } else {
      body.push(`+${modLines[j]}`);
      j += 1;
    }
  }
  while (i < m) {
    body.push(`-${origLines[i]}`);
    i += 1;
  }
  while (j < n) {
    body.push(`+${modLines[j]}`);
    j += 1;
  }

  return [...header, ...body].join('\n');
}

