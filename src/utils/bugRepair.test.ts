import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUnifiedDiff,
  computeDiffStats,
  computePatchVersionId,
  computeStageProgress,
  filterRepairTasks,
  formatRepairReportMarkdown,
  isActiveStatus,
} from './bugRepair';
import { REPAIR_STATUS_META, WORKFLOW_STAGES, buildStagesUpTo } from '../constants/repairStatus';
import { SEED_BUG_REPAIRS } from '../data/seedData';
import type { RepairTaskStatus } from '../types/domain';

test('all 17 repair task statuses have explicit UI metadata entries', () => {
  const expected: RepairTaskStatus[] = [
    'QUEUED',
    'VALIDATING',
    'INGESTING',
    'ANALYZING',
    'LOCALIZING',
    'PLANNING',
    'GENERATING_PATCH',
    'OPTIMIZING_PATCH',
    'EXECUTING',
    'TESTING',
    'VERIFYING',
    'NEEDS_REVIEW',
    'APPROVED',
    'REJECTED',
    'COMPLETED',
    'FAILED',
    'CANCELLED',
  ];

  assert.equal(WORKFLOW_STAGES.length, 17);
  for (const status of expected) {
    assert.ok(REPAIR_STATUS_META[status], `Missing metadata for ${status}`);
    assert.ok(REPAIR_STATUS_META[status].label.length > 0);
  }
});

test('computeDiffStats counts added, removed, and unchanged lines accurately', () => {
  const original = 'const a = 1;\nconst b = 2;\nreturn a + b;';
  const modified = 'const a = 1;\nif (!a) throw new Error();\nconst b = 2;\nreturn a + b;';
  const stats = computeDiffStats(original, modified);

  assert.equal(stats.added, 1);
  assert.equal(stats.removed, 0);
  assert.equal(stats.unchanged, 3);
  assert.equal(stats.totalChanged, 1);
});

test('computeStageProgress reflects completed and active workflow stages', () => {
  const stages = buildStagesUpTo(16, 17);
  const progress = computeStageProgress(stages);
  assert.ok(progress >= 94 && progress < 100);

  const doneStages = buildStagesUpTo(17, null);
  assert.equal(computeStageProgress(doneStages), 100);
});

test('isActiveStatus differentiates terminal and in-flight states', () => {
  assert.equal(isActiveStatus('ANALYZING'), true);
  assert.equal(isActiveStatus('NEEDS_REVIEW'), true);
  assert.equal(isActiveStatus('APPROVED'), false);
  assert.equal(isActiveStatus('REJECTED'), false);
  assert.equal(isActiveStatus('FAILED'), false);
});

test('filterRepairTasks matches query text and status buckets', () => {
  const reviewOnly = filterRepairTasks(SEED_BUG_REPAIRS, '', 'needs_review');
  assert.equal(reviewOnly.length, 1);
  assert.equal(reviewOnly[0].id, 'NR-1042');

  const queryMatch = filterRepairTasks(SEED_BUG_REPAIRS, 'decimal rounding', 'all');
  assert.equal(queryMatch.length, 1);
  assert.equal(queryMatch[0].id, 'NR-1039');
});

test('formatRepairReportMarkdown outputs structured sections', () => {
  const report = formatRepairReportMarkdown(SEED_BUG_REPAIRS[0]);
  assert.ok(report.includes('# NeuroRepair Final Report:'));
  assert.ok(report.includes('## Root Cause Analysis'));
  assert.ok(report.includes('## Verification Results'));
  assert.ok(report.includes('## Known Limitations'));
});

test('computePatchVersionId is deterministic and changes when code changes', () => {
  const idA1 = computePatchVersionId('NR-1042', 'const x = 1;', 'const x = 2;');
  const idA2 = computePatchVersionId('NR-1042', 'const x = 1;', 'const x = 2;');
  const idB = computePatchVersionId('NR-1042', 'const x = 1;', 'const x = 3;');

  assert.match(idA1, /^pv-[0-9a-f]{8}$/);
  assert.equal(idA1, idA2);
  assert.notEqual(idA1, idB);
});

test('buildUnifiedDiff emits unified headers and +/- change lines', () => {
  const diff = buildUnifiedDiff(
    'src/auth/tokenService.ts',
    'const a = 1;\nreturn a;',
    'const a = 1;\nif (!a) return 0;\nreturn a;',
  );

  assert.ok(diff.includes('--- a/src/auth/tokenService.ts'));
  assert.ok(diff.includes('+++ b/src/auth/tokenService.ts'));
  assert.ok(diff.includes('+if (!a) return 0;'));
  assert.ok(diff.includes(' const a = 1;'));
  assert.ok(diff.includes(' return a;'));
  const removedLines = diff.split('\n').filter((l) => l.startsWith('-') && !l.startsWith('---'));
  assert.equal(removedLines.length, 0);
});
