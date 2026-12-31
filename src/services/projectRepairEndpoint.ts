export function projectRepairEndpoint(
  action: 'localize' | 'propose-patch' | 'verify-behavior' | 'adaptive-repair',
  repositoryId?: string,
) {

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (repositoryId === undefined) {

    if (
      action === 'verify-behavior' ||
      action === 'adaptive-repair'
    ) {
      throw new Error('Registered project required.');
    }

    return {
      url: `/neurorepair-local-api/api/repository/${action}`,
      headers,
    };
  }

  if (!/^[0-9a-f]{32}$/.test(repositoryId)) {
    throw new Error('Invalid project identifier.');
  }

  headers['X-NeuroRepair-Project'] = '1';

  return {
    url: `/neurorepair-local-api/api/projects/${repositoryId}/${action}`,
    headers,
  };
}
