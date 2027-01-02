import { ConfiguredBugLocalization } from '../bug-repair/ConfiguredBugLocalization';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderOpen, FileCode, RefreshCw, UploadCloud } from 'lucide-react';

import {
  selectProjectFolder,
  registerFolder,
  selectProjectArchive,
  registerArchive,
  listProjects,
  getProjectStorage,
  renameProject,
  deleteProject,
  listProjectFiles,
  DuplicateProjectError,
  projectDisplayName,
  mergeRegisteredProjects,
} from '../../services/projectApi';

import type {
  FolderSelection,
  ArchiveSelection,
  RegisteredProject,
  RegisteredFile,
  ProjectStorageMode,
} from '../../services/projectApi';

export function ProjectRegistryPanel({
  enableRepair = false,
}: {
  enableRepair?: boolean;
} = {}) {

  const [repairProjectId, setRepairProjectId] =
    useState<string | null>(null);


  const [storageMode, setStorageMode] =
    useState<ProjectStorageMode | null>(null);

  const [editing, setEditing] =
    useState<string | null>(null);

  const [newName, setNewName] = useState('');

  const [deleting, setDeleting] =
    useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const [duplicateProjects, setDuplicateProjects] =
    useState<RegisteredProject[]>([]);

  const [projects, setProjects] = useState<RegisteredProject[]>([]);
  const [selection, setSelection] = useState<FolderSelection | null>(null);

  const [archiveSelection, setArchiveSelection] =
    useState<ArchiveSelection | null>(null);
  const [inventory, setInventory] = useState<RegisteredFile[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {

    const controller = new AbortController();

    Promise.all([
      listProjects(controller.signal),
      getProjectStorage(controller.signal),
    ])
      .then(([items, mode]) => {
        setProjects(items);
        setStorageMode(mode);
      })
      .catch(err => {
        if (err.name !== 'AbortError') {
          setError(err.message);
        }
      });

    return () => controller.abort();

  }, []);

  async function refresh() {

    setDuplicateProjects([]);
    setBusy(true);
    setError('');

    try {
      setStorageMode(null);

      const [items, mode] = await Promise.all([
        listProjects(),
        getProjectStorage(),
      ]);

      setProjects(items);
      setStorageMode(mode);
      setSelected(null);
      setInventory([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to list projects.');
    } finally {
      setBusy(false);
    }
  }

  function chooseArchive(files: File[]) {

    if (busy || storageMode === null || files.length === 0) return;

    setSelection(null);
    setArchiveSelection(null);
    setDuplicateProjects([]);
    setError('');
    setNotice('');

    try {
      if (files.length !== 1) {
        throw new Error('Select exactly one ZIP archive.');
      }

      setArchiveSelection(selectProjectArchive(files[0]));

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Invalid ZIP file.'
      );
    }
  }

  async function submit() {

    if (
      (!selection && !archiveSelection) ||
      busy ||
      storageMode === null
    ) return;

    setBusy(true);
    setError('');

    try {

      const result = archiveSelection
        ? await registerArchive(archiveSelection)
        : await registerFolder(selection!);

      setProjects(previous =>
        mergeRegisteredProjects(previous, [result])
      );

      setDuplicateProjects([]);
      setNotice('Project imported successfully.');
      setSelection(null);
      setArchiveSelection(null);

    } catch (err) {

      if (err instanceof DuplicateProjectError) {

        setProjects(previous =>
          mergeRegisteredProjects(previous, err.projects)
        );

        setDuplicateProjects(err.projects);
        setSelection(null);
        setArchiveSelection(null);
        setNotice('');

      } else {

        setError(
          err instanceof Error
            ? err.message
            : 'Import failed.'
        );
      }

    } finally {
      setBusy(false);
    }
  }

  async function saveName(project: RegisteredProject) {

    if (busy || !newName.trim()) return;

    setDuplicateProjects([]);

    setBusy(true);
    setError('');
    setNotice('');

    try {

      const updated = await renameProject(
        project.repository_id,
        newName
      );

      setProjects(previous =>
        previous.map(item =>
          item.repository_id === updated.repository_id
            ? updated
            : item
        )
      );

      setEditing(null);
      setNotice('Project renamed.');

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : 'Unable to rename project.'
      );

    } finally {

      setBusy(false);
    }
  }

  async function removeProject(project: RegisteredProject) {

    if (
      busy ||
      deleting !== project.repository_id
    ) return;

    setBusy(true);
    setError('');
    setNotice('');

    try {

      await deleteProject(project.repository_id);

      if (repairProjectId === project.repository_id) {
        setRepairProjectId(null);
      }

      setDuplicateProjects([]);

      setDeleting(null);

      setProjects(previous =>
        previous.filter(item =>
          item.repository_id !== project.repository_id
        )
      );

      if (selected === project.repository_id) {

        setSelected(null);
        setInventory([]);
      }

      if (editing === project.repository_id) {
        setEditing(null);
      }

      setNotice(
        'Project removed. Restart the server to reclaim its storage slot.'
      );

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : 'Unable to delete project.'
      );

    } finally {

      setBusy(false);
    }
  }

  async function viewFiles(project: RegisteredProject) {

    setBusy(true);
    setError('');
    setSelected(null);
    setInventory([]);

    try {

      const files = await listProjectFiles(project.repository_id);

      setInventory(files);
      setSelected(project.repository_id);

    } catch (err) {

      setError(err instanceof Error ? err.message : 'Unable to load files.');

    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border border-[var(--nr-border)] bg-[var(--nr-surface)] p-5 space-y-4">

      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          Local project registry
        </h2>
        <button
          type="button"
          disabled={busy}
          onClick={() => void refresh()}
          aria-label="Refresh registered projects"
          className="p-2 rounded-lg border border-[var(--nr-border)]"
        >
          <RefreshCw className="w-4 h-4"/>
        </button>
      </div>

      <p className="text-xs text-[var(--nr-fg-muted)]">
        Import eligible Python files or ZIP projects into isolated
        repositories. Imported projects are analysis-only.

        {' '}

        {storageMode === 'persistent'
          ? 'Source is retained locally after server restart.'
          : storageMode === 'temporary'
            ? 'Server restart clears registered projects.'
            : 'Checking server storage mode. Imports are unavailable until confirmed.'}
      </p>

      <div className="rounded-lg border border-[var(--nr-border)] p-3 space-y-1"
           role="status">

        <p className="text-sm font-medium">
          {storageMode === 'persistent'
            ? 'Persistent local storage'
            : storageMode === 'temporary'
              ? 'Temporary session storage'
              : 'Storage status unavailable'}
        </p>

        <p className="text-xs text-[var(--nr-fg-muted)]">
          {storageMode === 'persistent'
            ? 'Imported source remains on local disk. Storage is not encrypted.'
            : storageMode === 'temporary'
              ? 'Imported source is removed when the registry closes.'
              : 'Refresh registered projects to check storage availability.'}
        </p>

      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

        <label className="flex flex-col gap-3 rounded-xl border border-[var(--nr-border)] p-5">

          <FolderOpen className="w-7 h-7 text-blue-500" />

          <span className="font-semibold">
            Select a local folder
          </span>

          <span className="text-xs text-[var(--nr-fg-muted)]">
            Up to 128 eligible Python files and 2 MiB of source.
          </span>

          <input
            type="file"
            multiple
            disabled={busy || storageMode === null}
            ref={element => {
              element?.setAttribute('webkitdirectory', '');
            }}
            className="mt-auto block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600 file:px-3 file:py-2 file:text-white disabled:opacity-50"
            onChange={event => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = '';

              if (!files.length || busy || storageMode === null) return;

              setSelection(null);
              setArchiveSelection(null);
              setDuplicateProjects([]);
              setError('');
              setNotice('');

              try {
                setSelection(selectProjectFolder(files));
              } catch (error) {
                setError(
                  error instanceof Error
                    ? error.message
                    : 'Invalid folder.'
                );
              }
            }}
          />

        </label>

        <div
          className="flex flex-col gap-3 rounded-xl border-2 border-dashed border-[var(--nr-border)] p-5 hover:border-blue-500 transition-colors"
          onDragOver={event => {
            event.preventDefault();
            event.dataTransfer.dropEffect =
              busy || storageMode === null ? 'none' : 'copy';
          }}
          onDrop={event => {
            event.preventDefault();
            chooseArchive(Array.from(event.dataTransfer.files));
          }}
        >

          <UploadCloud className="w-7 h-7 text-blue-500" />

          <label className="flex flex-col gap-3 flex-1">

            <span className="font-semibold">
              Import ZIP project
            </span>

            <span className="text-xs text-[var(--nr-fg-muted)]">
              Drag and drop one ZIP archive, or choose a file.
              Maximum 2 MiB.
            </span>

            <input
              type="file"
              accept=".zip"
              disabled={busy || storageMode === null}
              className="mt-auto block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600 file:px-3 file:py-2 file:text-white disabled:opacity-50"
              onChange={event => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = '';
                chooseArchive(files);
              }}
            />

          </label>

        </div>

      </div>

      <p className="text-xs text-[var(--nr-fg-muted)]">
        Review source files for secrets before confirming import.
        No files are uploaded by selection alone.
      </p>

      {archiveSelection && (
        <div className="rounded-lg border border-[var(--nr-border)] p-3 space-y-3">

          <p className="font-medium">
            {archiveSelection.file.name}
          </p>

          <p className="text-xs">
            {archiveSelection.file.size} compressed bytes
          </p>

          <p className="text-xs text-[var(--nr-fg-muted)]">
            The entire archive is uploaded to the local server.
            Only eligible Python source files are registered.
            Review the archive for secrets before confirming.
            No cloud transfer or source execution.
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || storageMode === null}
              onClick={() => void submit()}
              className="rounded-lg bg-blue-600 px-3 py-2 text-xs text-white disabled:opacity-50"
            >
              {busy ? 'Importing...' : 'Import ZIP locally'}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => setArchiveSelection(null)}
              className="rounded-lg border border-[var(--nr-border)] px-3 py-2 text-xs"
            >
              Cancel
            </button>
          </div>

        </div>
      )}

      {selection && (
        <div className="rounded-lg border border-[var(--nr-border)] p-3 space-y-3">

          <p className="font-medium">{selection.name}</p>

          <p className="text-xs text-[var(--nr-fg-muted)]">
            {selection.files.length} Python files · {selection.sourceBytes} bytes ·
            {' '}{selection.skipped} excluded entries
          </p>

          <ul className="max-h-48 overflow-y-auto space-y-1 text-xs font-mono">
            {selection.files.map(item => (
              <li key={item.relativePath}>{item.relativePath}</li>
            ))}
          </ul>

          <p className="text-xs text-[var(--nr-fg-muted)]">
            Review this list before importing.
            Sensitive filenames are excluded, but source files may still contain secrets.
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || storageMode === null}
              onClick={() => void submit()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              {busy ? 'Importing...' : 'Import selected Python files'}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => setSelection(null)}
              className="rounded-lg border border-[var(--nr-border)] px-3 py-2 text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {duplicateProjects.length > 0 && (
        <section
          aria-label="Existing identical projects"
          className="rounded-lg border border-amber-500/50 p-3 space-y-3"
        >
          <p className="text-sm font-semibold">
            Identical project already registered
          </p>

          <p className="text-xs text-[var(--nr-fg-muted)]">
            No duplicate was created. Select an existing snapshot.
          </p>

          {duplicateProjects.map(project => (
            <div
              key={project.repository_id}
              className="space-y-2 rounded-lg border border-[var(--nr-border)] p-3"
            >
              <p className="text-sm">{project.name}</p>
              <p className="text-xs font-mono break-all">
                {project.repository_id}
              </p>

              <Link
                to={`/?repository=${encodeURIComponent(project.repository_id)}`}
                className="inline-block rounded-lg bg-blue-600 px-3 py-2 text-xs text-white"
              >
                Use existing project
              </Link>
            </div>
          ))}

          <button
            type="button"
            onClick={() => setDuplicateProjects([])}
            className="text-xs underline"
          >
            Dismiss
          </button>
        </section>
      )}

      {notice && (
        <p role="status" className="text-sm text-[var(--nr-fg-muted)]">
          {notice}
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-[var(--nr-danger)]">
          {error}
        </p>
      )}

      <div className="space-y-2">
        {projects.length === 0 && (
          <p className="text-sm text-[var(--nr-fg-muted)]">
            No registered projects.
          </p>
        )}

        {projects.map(project => (
          <div
            key={project.repository_id}
            className="rounded-lg border border-[var(--nr-border)] p-3 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-medium break-all">
                  {projectDisplayName(project, projects)}
                </p>
                <p className="text-xs text-[var(--nr-fg-muted)]">
                  {project.file_count} {project.file_count === 1 ? 'file' : 'files'} · {project.source_bytes} bytes · Analysis-only
                </p>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => void viewFiles(project)}
                className="rounded-lg border border-[var(--nr-border)] px-3 py-2 text-xs"
              >
                View files
              </button>
            </div>

            {selected === project.repository_id && (
              <ul className="max-h-80 overflow-y-auto space-y-2 pt-2">
                {inventory.map(file => (
                  <li
                    key={file.relative_path}
                    className="flex items-center gap-2 text-xs"
                  >
                    <FileCode className="w-4 h-4 shrink-0"/>
                    <span className="flex-1 break-all font-mono">
                      {file.relative_path}
                    </span>
                    <span>{file.size_bytes} B</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap gap-2">

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setEditing(project.repository_id);
                  setDeleting(null);
                  setNewName(project.name);
                  setNotice('');
                  setError('');
                }}
                className="rounded-lg border border-[var(--nr-border)] px-3 py-2 text-xs"
              >
                Rename
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDeleting(project.repository_id);
                  setEditing(null);
                  setError('');
                  setNotice('');
                }}
                className="rounded-lg border border-[var(--nr-border)] px-3 py-2 text-xs text-[var(--nr-danger)]"
              >
                Delete project
              </button>

            </div>

            {deleting === project.repository_id && (

              <div
                role="group"
                aria-label="Confirm project deletion"
                className="rounded-lg border border-red-500/60 p-3 space-y-3"
              >

                <p className="text-sm font-semibold">
                  Delete imported project {project.name}?
                </p>

                <p className="text-xs text-[var(--nr-fg-muted)]">
                  The registered project and saved persistent record
                  will be removed. Original source files and existing
                  conversations remain unchanged.
                  Restart the server to reclaim temporary storage.
                </p>

                <div className="flex flex-wrap gap-2">

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDeleting(null)}
                    className="rounded-lg border border-[var(--nr-border)] px-3 py-2 text-xs"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void removeProject(project)}
                    className="rounded-lg bg-red-600 px-3 py-2 text-xs text-white"
                  >
                    {busy ? 'Removing...' : 'Confirm deletion'}
                  </button>

                </div>

              </div>
            )}

            {editing === project.repository_id && (

              <div className="space-y-2">

                <label className="block text-xs">
                  New project name

                  <input
                    type="text"
                    value={newName}
                    maxLength={80}
                    disabled={busy}
                    onChange={event => setNewName(event.target.value)}
                    className="mt-1 block w-full rounded-lg border border-[var(--nr-border)] bg-transparent p-2"
                  />
                </label>

                <div className="flex gap-2">

                  <button
                    type="button"
                    disabled={busy || !newName.trim()}
                    onClick={() => void saveName(project)}
                    className="rounded-lg bg-blue-600 px-3 py-2 text-xs text-white"
                  >
                    Save name
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setEditing(null)}
                    className="rounded-lg border border-[var(--nr-border)] px-3 py-2 text-xs"
                  >
                    Cancel
                  </button>

                </div>

              </div>
            )}

            <Link
              to={`/?repository=${encodeURIComponent(project.repository_id)}`}
              className="inline-block rounded-lg bg-blue-600 px-3 py-2 text-xs text-white"
            >
              Open Repository Chat
            </Link>

            {enableRepair && (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={busy}
                  aria-expanded={
                    repairProjectId === project.repository_id
                  }
                  onClick={() =>
                    setRepairProjectId(previous =>
                      previous === project.repository_id
                        ? null
                        : project.repository_id
                    )
                  }
                  className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
                >
                  {repairProjectId === project.repository_id
                    ? 'Close repair workspace'
                    : 'Locate and repair bug'}
                </button>

                {repairProjectId === project.repository_id && (
                  <ConfiguredBugLocalization
                    key={project.repository_id}
                    repositoryId={project.repository_id}
                    repositoryName={project.name}
                  />
                )}
              </div>
            )}

            <p className="text-xs text-[var(--nr-fg-muted)]">
              Local analysis only. Imported source is not executed.
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
