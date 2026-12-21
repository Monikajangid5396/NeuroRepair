import test from 'node:test';
import assert from 'node:assert/strict';
import { hasPermission, requiredRoleLabel } from './permissions';
import { formatLocaleNumber, t } from './i18n';
import { RealtimeManager } from './realtime';

test('RBAC permission matrix restricts sensitive actions by role', () => {
  // Viewer cannot create repairs, approve patches, edit code, or manage org
  assert.equal(hasPermission('viewer', 'repair:create'), false);
  assert.equal(hasPermission('viewer', 'repair:approve'), false);
  assert.equal(hasPermission('viewer', 'code:edit'), false);
  assert.equal(hasPermission('viewer', 'org:manage_members'), false);

  // Developer can create repairs & edit code, cannot approve patches
  assert.equal(hasPermission('developer', 'repair:create'), true);
  assert.equal(hasPermission('developer', 'code:edit'), true);
  assert.equal(hasPermission('developer', 'repair:approve'), false);

  // Reviewer can approve/reject patches, cannot create repairs or delete projects
  assert.equal(hasPermission('reviewer', 'repair:approve'), true);
  assert.equal(hasPermission('reviewer', 'repair:reject'), true);
  assert.equal(hasPermission('reviewer', 'repair:create'), false);
  assert.equal(hasPermission('reviewer', 'project:delete'), false);

  // Researcher can draft ML experiments, cannot edit source or approve patches
  assert.equal(hasPermission('researcher', 'ml:create_experiment'), true);
  assert.equal(hasPermission('researcher', 'code:edit'), false);
  assert.equal(hasPermission('researcher', 'repair:approve'), false);

  // Org Admin has full enterprise access
  assert.equal(hasPermission('org_admin', 'repair:create'), true);
  assert.equal(hasPermission('org_admin', 'repair:approve'), true);
  assert.equal(hasPermission('org_admin', 'project:delete'), true);
  assert.equal(hasPermission('org_admin', 'org:manage_settings'), true);

  assert.equal(requiredRoleLabel('repair:approve'), 'Reviewer or Admin');
});

test('i18n dictionary resolves English, Hindi, and falls back safely', () => {
  assert.equal(t('en', 'nav.bugRepair'), 'Bug Repair');
  assert.equal(t('hi', 'nav.bugRepair'), 'बग रिपेयर');
  assert.equal(t('hi', 'nonexistent.key'), 'nonexistent.key');
  assert.equal(formatLocaleNumber('en', 12000), '12,000');
  assert.equal(formatLocaleNumber('hi', 12000), '12,000');
});

test('RealtimeManager deduplicates IDs, enforces sequence order, and caps backoff', () => {
  const manager = new RealtimeManager();

  assert.equal(manager.shouldAccept({ id: 'e1', type: 'stage', payload: {}, sequence: 1 }), true);
  assert.equal(manager.shouldAccept({ id: 'e1', type: 'stage', payload: {}, sequence: 2 }), false);
  assert.equal(manager.shouldAccept({ id: 'e2', type: 'stage', payload: {}, sequence: 1 }), false);
  assert.equal(manager.shouldAccept({ id: 'e3', type: 'stage', payload: {}, sequence: 3 }), true);

  const delays: (number | null)[] = [];
  for (let i = 0; i < 6; i += 1) {
    delays.push(manager.getNextBackoffMs());
  }
  assert.deepEqual(delays, [800, 1600, 3200, 6400, 12800, null]);

  manager.resetBackoff();
  assert.equal(manager.getNextBackoffMs(), 800);
});
