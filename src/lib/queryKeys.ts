import type { QueryClient } from '@tanstack/react-query';

/**
 * Organization-isolated TanStack Query key factory.
 * Scoping keys by orgId guarantees switching tenants or logging out
 * never serves cached data from another organization.
 */
export const queryKeys = {
  serverHealth: () => ['system', 'health'] as const,
  org: (orgId: string) => ['org', orgId] as const,
  projects: (orgId: string, filter?: string) => ['org', orgId, 'projects', filter ?? 'all'] as const,
  repositories: (orgId: string) => ['org', orgId, 'repositories'] as const,
  bugRepairs: (orgId: string, status?: string) => ['org', orgId, 'bug-repairs', status ?? 'all'] as const,
  bugRepairDetail: (orgId: string, taskId: string) => ['org', orgId, 'bug-repairs', taskId] as const,
  notifications: (orgId: string) => ['org', orgId, 'notifications'] as const,
  experiments: (orgId: string) => ['org', orgId, 'experiments'] as const,
};

export function clearOrgCache(queryClient: QueryClient, previousOrgId: string): void {
  queryClient.removeQueries({ queryKey: queryKeys.org(previousOrgId) });
}

export function clearAllPrivateCache(queryClient: QueryClient): void {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] === 'org' });
}
