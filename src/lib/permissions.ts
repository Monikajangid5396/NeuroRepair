/**
 * Centralized UI Permission Matrix (RBAC)
 * IMPORTANT: Frontend role checks are strictly for UX clarity and hiding
 * unavailable actions. Real authorization MUST always be enforced by the backend.
 */
export type EnterpriseRole =
  | 'super_admin'
  | 'org_admin'
  | 'team_admin'
  | 'developer'
  | 'researcher'
  | 'reviewer'
  | 'viewer';

export type Permission =
  | 'repair:create'
  | 'repair:approve'
  | 'repair:reject'
  | 'project:create'
  | 'project:delete'
  | 'repo:manage'
  | 'ml:create_experiment'
  | 'org:manage_members'
  | 'org:manage_settings'
  | 'code:edit';

export const ROLE_LABELS: Record<EnterpriseRole, string> = {
  super_admin: 'Super Admin',
  org_admin: 'Organization Admin',
  team_admin: 'Team Admin',
  developer: 'Developer',
  researcher: 'Researcher',
  reviewer: 'Reviewer',
  viewer: 'Viewer',
};

const ROLE_PERMISSIONS: Record<EnterpriseRole, readonly Permission[]> = {
  super_admin: [
    'repair:create',
    'repair:approve',
    'repair:reject',
    'project:create',
    'project:delete',
    'repo:manage',
    'ml:create_experiment',
    'org:manage_members',
    'org:manage_settings',
    'code:edit',
  ],
  org_admin: [
    'repair:create',
    'repair:approve',
    'repair:reject',
    'project:create',
    'project:delete',
    'repo:manage',
    'ml:create_experiment',
    'org:manage_members',
    'org:manage_settings',
    'code:edit',
  ],
  team_admin: [
    'repair:create',
    'repair:approve',
    'repair:reject',
    'project:create',
    'repo:manage',
    'ml:create_experiment',
    'code:edit',
  ],
  developer: ['repair:create', 'project:create', 'code:edit'],
  researcher: ['ml:create_experiment'],
  reviewer: ['repair:approve', 'repair:reject'],
  viewer: [],
};

export function hasPermission(role: EnterpriseRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function requiredRoleLabel(permission: Permission): string {
  switch (permission) {
    case 'repair:approve':
    case 'repair:reject':
      return 'Reviewer or Admin';
    case 'repair:create':
    case 'code:edit':
      return 'Developer or Admin';
    case 'project:create':
      return 'Developer or Admin';
    case 'project:delete':
    case 'org:manage_members':
    case 'org:manage_settings':
      return 'Organization Admin';
    case 'repo:manage':
      return 'Team Admin or Organization Admin';
    case 'ml:create_experiment':
      return 'Researcher or Admin';
  }
}
