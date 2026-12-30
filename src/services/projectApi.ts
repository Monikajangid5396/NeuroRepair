export interface RegisteredProject {
  repository_id: string;
  name: string;
  file_count: number;
  source_bytes: number;
  mode: 'analysis-only';
  execution_enabled: false;
}

export interface RegisteredFile {
  relative_path: string;
  size_bytes: number;
  sha256: string;
}

export interface FolderSelection {
  name: string;
  files: { relativePath: string; file: File }[];
  sourceBytes: number;
  skipped: number;
}

const PREFIX = '/neurorepair-local-api/api/projects';

const EXCLUDED = new Set([
  '.git', '.venv', 'venv', '__pycache__',
  'node_modules', 'build', 'dist', 'site-packages',
  'vendor', 'uploads', 'user_data', 'artifacts',
]);

const SENSITIVE = new Set([
  'credentials.py', 'credential.py', 'secrets.py',
  'secret.py', 'tokens.py', 'private_key.py',
  'api_keys.py', 'passwords.py',
]);

export function selectProjectFolder(
  input: File[],
): FolderSelection {
  return selectSourceFiles(input, true);
}

export function selectChatSourceFiles(
  input: File[],
): FolderSelection {

  if (input.some(file =>
    file.name.includes('/') || file.name.includes('\\\\')
  )) {
    throw new Error('Unsafe attachment filename.');
  }

  const selection = selectSourceFiles(input, false);

  if (selection.skipped > 0) {
    throw new Error(
      'Select only eligible Python source files. ' +
      'Sensitive and unsupported files are not accepted.'
    );
  }

  return {
    ...selection,
    name: 'Chat files - ' +
      selection.files[0].relativePath.slice(0, 48) +
      (selection.files.length > 1
        ? ` (+${selection.files.length - 1})`
        : ''),
  };
}

function selectSourceFiles(
  input: File[],
  fromFolder: boolean,
): FolderSelection {
  if (!input.length || input.length > 10000) {
    throw new Error('Select a folder containing at most 10,000 entries.');
  }

  let name = '';
  let sourceBytes = 0;
  let skipped = 0;

  const files: FolderSelection['files'] = [];
  const seen = new Set<string>();

  for (const file of input) {

    const path = fromFolder
      ? file.webkitRelativePath
      : `Chat-source/${file.name}`;

    if (!path || path.includes('\\') || path.includes(':')) {
      throw new Error('Invalid folder selection.');
    }

    const parts = path.split('/');

    if (
      parts.length < 2 ||
      parts.some(part =>
        !part || part === '.' || part === '..' ||
        /[\x00-\x1f\x7f]/.test(part)
      )
    ) {
      throw new Error('Unsafe source path.');
    }

    if (!name) name = parts[0];

    if (name !== parts[0]) {
      throw new Error('Select one project folder at a time.');
    }

    const relative = parts.slice(1);
    const filename = relative.at(-1)!.toLowerCase();

    if (
      relative.some(part => part.startsWith('.')) ||
      relative.slice(0, -1).some(part =>
        EXCLUDED.has(part.toLowerCase())
      ) ||
      SENSITIVE.has(filename) ||
      !filename.endsWith('.py')
    ) {
      skipped++;
      continue;
    }

    const relativePath = relative.join('/');

    if (
      relativePath.length > 240 ||
      relative.length > 33 ||
      relative.some(part =>
        part !== part.trim() ||
        part.endsWith('.') ||
        part.length > 128
      )
    ) {
      throw new Error('Unsupported source path.');
    }

    const key = relativePath.toLowerCase();

    if (seen.has(key)) {
      throw new Error('Duplicate source file path.');
    }

    seen.add(key);

    if (file.size > 256 * 1024) {
      throw new Error('A Python file exceeds the 256 KiB limit.');
    }

    sourceBytes += file.size;

    if (
      files.length >= 128 ||
      sourceBytes > 2 * 1024 * 1024
    ) {
      throw new Error('Project exceeds 128 files or 2 MiB of source.');
    }

    files.push({ relativePath, file });
  }

  if (!files.length || !name.trim() || name.length > 80) {
    throw new Error('No eligible Python project found.');
  }

  return { name, files, sourceBytes, skipped };
}

function encodeBase64(bytes: Uint8Array): string {

  let binary = '';

  for (let offset = 0; offset < bytes.length; offset += 32768) {

    binary += String.fromCharCode(
      ...bytes.subarray(offset, offset + 32768)
    );
  }

  return btoa(binary);
}

export class DuplicateProjectError extends Error {

  constructor(
    public readonly projects: RegisteredProject[],
  ) {
    super('An identical project is already registered.');
    this.name = 'DuplicateProjectError';
  }
}

export function projectDisplayName(
  project: RegisteredProject,
  projects: RegisteredProject[],
): string {

  const ambiguous = projects.some(item =>
    item.repository_id !== project.repository_id &&
    item.name === project.name
  );

  return ambiguous
    ? `${project.name} · ${project.repository_id}`
    : project.name;
}

export function mergeRegisteredProjects(
  current: RegisteredProject[],
  incoming: RegisteredProject[],
): RegisteredProject[] {

  const projects = new Map(
    current.map(item => [item.repository_id, item])
  );

  for (const item of incoming) {
    projects.set(item.repository_id, item);
  }

  return [...projects.values()];
}

async function projectRequest(
  endpoint: string,
  options?: RequestInit,
  expectedProjectName?: string,
) {

  const response = await fetch(PREFIX + endpoint, options);
  const data = await response.json().catch(() => null);

  if (
    response.status === 409 &&
    expectedProjectName !== undefined &&
    (endpoint === '/register' ||
      endpoint === '/register-zip') &&
    data?.detail?.code === 'DUPLICATE_PROJECT'
  ) {

    const candidates = data.detail.existing_projects;

    if (
      !Array.isArray(candidates) ||
      candidates.length < 1 ||
      candidates.length > 4
    ) {
      throw new Error('Invalid duplicate-project response.');
    }

    const projects = candidates.map(validateProject);

    if (
      new Set(projects.map(item => item.repository_id)).size
        !== projects.length ||
      projects.some(item =>
        item.name !== expectedProjectName.trim() ||
        item.file_count < 1 ||
        item.file_count > 128 ||
        item.source_bytes < 0 ||
        item.source_bytes > 2 * 1024 * 1024
      )
    ) {
      throw new Error('Invalid duplicate-project response.');
    }

    throw new DuplicateProjectError(projects);
  }

  if (!response.ok) {
    throw new Error(
      typeof data?.detail === 'string'
        ? data.detail
        : 'Local project request failed.'
    );
  }

  return data;
}

function validateProject(data: unknown): RegisteredProject {

  const item = data as RegisteredProject;

  if (
    !item ||
    typeof item.repository_id !== 'string' ||
    !/^[0-9a-f]{32}$/.test(item.repository_id) ||
    typeof item.name !== 'string' ||
    !Number.isInteger(item.file_count) ||
    !Number.isInteger(item.source_bytes) ||
    item.mode !== 'analysis-only' ||
    item.execution_enabled !== false
  ) {
    throw new Error('Invalid registered project response.');
  }

  return item;
}

export type ProjectStorageMode =
  'temporary' | 'persistent';

export async function getProjectStorage(
  signal?: AbortSignal,
): Promise<ProjectStorageMode> {

  const data = await projectRequest(
    '/storage',
    { signal, cache: 'no-store' }
  );

  if (
    !data ||
    !['temporary', 'persistent'].includes(data.storage_mode) ||
    data.execution_enabled !== false
  ) {
    throw new Error('Invalid project storage status.');
  }

  return data.storage_mode;
}


export async function listProjects(
  signal?: AbortSignal,
): Promise<RegisteredProject[]> {

  const data = await projectRequest('', { signal });

  if (!Array.isArray(data)) {
    throw new Error('Invalid project listing.');
  }

  return data.map(validateProject);
}

export async function registerFolder(
  selection: FolderSelection,
): Promise<RegisteredProject> {

  const files = [];

  for (const item of selection.files) {

    const bytes = new Uint8Array(
      await item.file.arrayBuffer()
    );

    if (bytes.length !== item.file.size) {
      throw new Error('Selected source changed while reading.');
    }

    files.push({
      relative_path: item.relativePath,
      content_base64: encodeBase64(bytes),
    });
  }

  const result = await projectRequest('/register', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-NeuroRepair-Project': '1',
    },
    body: JSON.stringify({
      name: selection.name,
      files,
    }),
  }, selection.name);

  return validateProject(result);
}

export async function listProjectFiles(
  id: string,
): Promise<RegisteredFile[]> {

  if (!/^[0-9a-f]{32}$/.test(id)) {
    throw new Error('Invalid repository ID.');
  }

  const data = await projectRequest(`/${id}/files`);

  if (
    !Array.isArray(data) ||
    data.some(item =>
      !item ||
      typeof item.relative_path !== 'string' ||
      !Number.isInteger(item.size_bytes) ||
      !/^[0-9a-f]{64}$/.test(item.sha256)
    )
  ) {
    throw new Error('Invalid file inventory.');
  }

  return data;
}


export interface ArchiveSelection {
  name: string;
  file: File;
}

export function selectProjectArchive(
  file: File,
): ArchiveSelection {

  if (!file.name.toLowerCase().endsWith('.zip')) {
    throw new Error('Select a ZIP archive.');
  }

  if (file.size <= 0 || file.size > 2 * 1024 * 1024) {
    throw new Error('ZIP file must be between 1 byte and 2 MiB.');
  }

  if (
    file.name.includes('/') ||
    file.name.includes(String.fromCharCode(92)) ||
    file.name.includes(':') ||
    Array.from(file.name).some(character => {
      const code = character.charCodeAt(0);
      return code < 32 || code === 127;
    })
  ) {
    throw new Error('Invalid ZIP filename.');
  }

  const name = file.name.slice(0, -4).trim().slice(0, 80);

  if (!name) {
    throw new Error('Invalid ZIP project name.');
  }

  return { name, file };
}

export async function registerArchive(
  selection: ArchiveSelection,
): Promise<RegisteredProject> {

  const validated = selectProjectArchive(selection.file);

  const bytes = new Uint8Array(
    await validated.file.arrayBuffer()
  );

  if (bytes.length !== validated.file.size) {
    throw new Error('ZIP archive changed while reading.');
  }

  const result = await projectRequest('/register-zip', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-NeuroRepair-Project': '1',
    },
    body: JSON.stringify({
      name: validated.name,
      archive_base64: encodeBase64(bytes),
    }),
  }, validated.name);

  return validateProject(result);
}


export async function renameProject(
  repositoryId: string,
  name: string,
): Promise<RegisteredProject> {

  if (!/^[0-9a-f]{32}$/.test(repositoryId)) {
    throw new Error('Invalid repository identifier.');
  }

  const cleaned = name.trim();

  if (!cleaned || cleaned.length > 80) {
    throw new Error('Project name must contain 1–80 characters.');
  }

  const data = await projectRequest(
    `/${repositoryId}/rename`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-NeuroRepair-Project': '1',
      },
      body: JSON.stringify({ name: cleaned }),
    }
  );

  const result = validateProject(data);

  if (
    result.repository_id !== repositoryId ||
    result.name !== cleaned
  ) {
    throw new Error('Unexpected renamed project response.');
  }

  return result;
}

export async function deleteProject(
  repositoryId: string,
): Promise<void> {

  if (!/^[0-9a-f]{32}$/.test(repositoryId)) {
    throw new Error('Invalid repository identifier.');
  }

  const data = await projectRequest(
    `/${repositoryId}/delete`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-NeuroRepair-Project': '1',
      },
      body: JSON.stringify({
        confirm_repository_id: repositoryId,
      }),
    }
  );

  if (
    !data ||
    data.repository_id !== repositoryId ||
    data.deleted !== true ||
    data.restart_required !== true
  ) {
    throw new Error('Invalid project deletion response.');
  }
}
