import { ProjectRegistryPanel } from '../repositories/ProjectRegistryPanel';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Search, Archive, Trash2, FolderKanban } from 'lucide-react';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { useUiStore } from '../../stores/uiStore';
import { hasPermission, requiredRoleLabel } from '../../lib/permissions';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  PermissionNotice,
} from '../../components/ui/Primitives';
import { projectSchema, type ProjectFormValues } from '../../schemas/forms';
import { MOCK_ARTIFACTS } from '../../mocks/mockAdapter';
import type { ProjectItem } from '../../types/domain';

export function ProjectsPage() {
  const [view, setView] = useState<'live' | 'workspace'>('live');

  const activeRole = useUiStore((s) => s.activeRole);
  const canRepair = hasPermission(activeRole, 'repair:create');

  return (
    <div className="space-y-6">
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Project data source"
      >
        <Button
          variant={view === 'live' ? 'primary' : 'secondary'}
          onClick={() => setView('live')}
        >
          Registered repositories
        </Button>

        <Button
          variant={view === 'workspace' ? 'primary' : 'secondary'}
          onClick={() => setView('workspace')}
        >
          Local workspace records
        </Button>
      </div>

      {view === 'live' ? (
        <>
          <PageHeader
            title="Projects"
            description="Import Python projects and analyze them using the local NeuroRepair AI engine."
          />
          <ProjectRegistryPanel enableRepair={canRepair} />
        </>
      ) : (
        <>
          <p className="rounded-lg border border-[var(--nr-border)] p-3 text-sm">
            Workspace records and sample artifacts are separate
            from registered AI engine repositories.
          </p>
          <WorkspaceProjectsPage />
        </>
      )}
    </div>
  );
}

function WorkspaceProjectsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const projects = useWorkspaceStore((s) => s.projects);
  const addProject = useWorkspaceStore((s) => s.addProject);
  const updateProject = useWorkspaceStore((s) => s.updateProject);
  const deleteProject = useWorkspaceStore((s) => s.deleteProject);
  const user = useWorkspaceStore((s) => s.user);
  const activeRole = useUiStore((s) => s.activeRole);
  const canCreate = hasPermission(activeRole, 'project:create');
  const canDelete = hasPermission(activeRole, 'project:delete');

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'archived'>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'name'>('updated');
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectItem | null>(null);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setCreateOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: { name: '', description: '', repositoryName: 'acme/auth-gateway', owner: user.name },
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.repositoryName.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) =>
      sortBy === 'name'
        ? a.name.localeCompare(b.name)
        : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }, [projects, query, statusFilter, sortBy]);

  const onCreate = (values: ProjectFormValues) => {
    const item: ProjectItem = {
      id: `proj-${Date.now()}`,
      ...values,
      status: 'active',
      activeTasks: 0,
      members: [values.owner],
      updatedAt: new Date().toISOString(),
      dataSource: 'user_created',
    };
    addProject(item);
    toast.success(`Created project "${values.name}".`);
    reset({ name: '', description: '', repositoryName: 'acme/auth-gateway', owner: user.name });
    setCreateOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Group connected repositories, engineering members, and bug repair workflows."
        actions={
          <Button
            variant="primary"
            disabled={!canCreate}
            title={!canCreate ? `Requires ${requiredRoleLabel('project:create')}` : undefined}
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="w-4 h-4" />
            Create project
          </Button>
        }
      />

      {!canCreate && (
        <PermissionNotice
          actionLabel="creating or archiving projects"
          requiredRole={requiredRoleLabel('project:create')}
        />
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--nr-bg-subtle)] border border-[var(--nr-border)] w-fit">
          {(['all', 'active', 'archived'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                statusFilter === tab
                  ? 'bg-[var(--nr-surface)] text-[var(--nr-fg)]'
                  : 'text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-60">
            <Search className="w-4 h-4 text-[var(--nr-fg-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects..."
              aria-label="Search projects"
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-surface)] pl-9 pr-3 py-1.5 text-xs text-[var(--nr-fg)]"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'updated' | 'name')}
            aria-label="Sort projects"
            className="rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-surface)] px-2.5 py-1.5 text-xs text-[var(--nr-fg)]"
          >
            <option value="updated">Recently updated</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects match"
          description="Create a new project to organize repositories and track engineering tasks."
          action={
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              Create project
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((project) => (
            <div
              key={project.id}
              className="nr-panel flex flex-col rounded-xl p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-base font-semibold text-[var(--nr-fg)]">{project.name}</h2>
                <span className="text-[11px] font-medium text-[var(--nr-fg-muted)] capitalize shrink-0">
                  {project.status}
                </span>
              </div>
              <p className="mt-2 text-xs text-[var(--nr-fg-secondary)] leading-relaxed flex-1">
                {project.description}
              </p>
              <div className="mt-4 pt-3 border-t border-[var(--nr-border)] space-y-1.5 text-xs text-[var(--nr-fg-muted)]">
                <div className="font-mono text-[var(--nr-fg-secondary)] truncate">{project.repositoryName}</div>
                <div className="flex items-center justify-between gap-2">
                  <span>Owner: {project.owner}</span>
                  <span className="tabular-nums">{project.activeTasks} active tasks</span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2">
                  <span className="tabular-nums">
                    Updated {formatDistanceToNow(new Date(project.updatedAt), { addSuffix: true })}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!canCreate}
                      title={!canCreate ? `Requires ${requiredRoleLabel('project:create')}` : undefined}
                      onClick={() => {
                        updateProject(project.id, {
                          status: project.status === 'active' ? 'archived' : 'active',
                        });
                        toast.success(
                          project.status === 'active'
                            ? `Archived "${project.name}".`
                            : `Restored "${project.name}".`,
                        );
                      }}
                      aria-label={project.status === 'active' ? `Archive ${project.name}` : `Restore ${project.name}`}
                      className="p-1.5 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!canDelete}
                      title={!canDelete ? `Requires ${requiredRoleLabel('project:delete')}` : undefined}
                      onClick={() => setDeleteTarget(project)}
                      aria-label={`Delete ${project.name}`}
                      className="p-1.5 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-danger)] hover:bg-[var(--nr-danger-subtle)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Unified Artifacts Library */}
      <section className="space-y-3 pt-4 border-t border-[var(--nr-border)]">
        <div>
          <h2 className="text-base font-semibold text-[var(--nr-fg)]">Artifacts</h2>
          <p className="text-xs text-[var(--nr-fg-muted)]">
            Repaired archives, generated applications, reports, patches, and sample models.
          </p>
        </div>
        <div className="nr-panel rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] text-[11px] font-medium text-[var(--nr-fg-muted)]">
                <th className="py-2.5 px-4">Name</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Version</th>
                <th className="py-2.5 px-4 text-right">Size</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--nr-border)] text-xs">
              {MOCK_ARTIFACTS.map((art) => (
                <tr key={art.id} className="hover:bg-[var(--nr-surface-hover)]/50">
                  <td className="py-3 px-4 font-mono text-[var(--nr-fg)]">{art.name}</td>
                  <td className="py-3 px-4 text-[var(--nr-fg-secondary)] capitalize">
                    {art.type.replace(/_/g, ' ')}
                  </td>
                  <td className="py-3 px-4 font-mono text-[var(--nr-fg-muted)]">{art.version}</td>
                  <td className="py-3 px-4 text-right tabular-nums text-[var(--nr-fg-muted)]">{art.sizeLabel}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        toast.info(`Authorized download for ${art.name} requires the backend artifact service.`)
                      }
                      className="text-xs font-medium text-[var(--nr-accent)] hover:underline cursor-pointer"
                    >
                      Download
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create project">
        <form onSubmit={handleSubmit(onCreate)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="proj-name" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Project name
            </label>
            <input
              id="proj-name"
              {...register('name')}
              placeholder="e.g., Payment Retry Engine"
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
            />
            {errors.name && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.name.message}</p>}
          </div>
          <div>
            <label htmlFor="proj-desc" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Description
            </label>
            <textarea
              id="proj-desc"
              rows={3}
              {...register('description')}
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
            />
            {errors.description && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.description.message}</p>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="proj-repo" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
                Repository
              </label>
              <input
                id="proj-repo"
                {...register('repositoryName')}
                className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-xs font-mono text-[var(--nr-fg)]"
              />
              {errors.repositoryName && (
                <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.repositoryName.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="proj-owner" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
                Owner
              </label>
              <input
                id="proj-owner"
                {...register('owner')}
                className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
              />
              {errors.owner && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.owner.message}</p>}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create project
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title={`Delete project "${deleteTarget?.name}"?`}
        description="This removes the project record from your local workspace. Associated repository files are not altered."
        confirmLabel="Delete project"
        destructive
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteProject(deleteTarget.id);
          toast.success(`Deleted "${deleteTarget.name}".`);
        }}
      />
    </div>
  );
}
