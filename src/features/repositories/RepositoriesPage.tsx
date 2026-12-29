import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, GitBranch, Upload, Info } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { Button, ConfirmDialog, Modal, PageHeader } from '../../components/ui/Primitives';
import { repositorySchema, type RepositoryFormValues } from '../../schemas/forms';
import type { RepositoryItem } from '../../types/domain';

import { ProjectRegistryPanel } from './ProjectRegistryPanel';

import { ConfiguredRepositoryAnalysis } from './ConfiguredRepositoryAnalysis';

export function RepositoriesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const repositories = useWorkspaceStore((s) => s.repositories);
  const addRepository = useWorkspaceStore((s) => s.addRepository);
  const disconnectRepository = useWorkspaceStore((s) => s.disconnectRepository);

  const [modalOpen, setModalOpen] = useState(false);
  const [disconnectTarget, setDisconnectTarget] = useState<RepositoryItem | null>(null);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<RepositoryFormValues>({
    resolver: zodResolver(repositorySchema),
    defaultValues: { name: '', provider: 'github', defaultBranch: 'main', language: 'TypeScript' },
  });

  const provider = watch('provider');

  const onSubmit = (values: RepositoryFormValues) => {
    const isArchive = values.provider === 'zip_archive';
    const item: RepositoryItem = {
      id: `repo-${Date.now()}`,
      name: values.name,
      provider: values.provider,
      connectionType: isArchive ? 'uploaded_archive' : 'connected',
      defaultBranch: values.defaultBranch,
      branches: [values.defaultBranch],
      language: values.language,
      filesCount: 0,
      status: isArchive ? 'synced' : 'pending_auth',
      permissions: isArchive ? 'Local Archive Snapshot' : 'Pending backend OAuth authorization',
      lastSyncedAt: new Date().toISOString(),
    };
    addRepository(item);
    toast.success(
      isArchive
        ? `Registered archive "${values.name}".`
        : `Added "${values.name}" (pending backend OAuth connection).`,
    );
    reset();
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Repositories"
        description="Manage connected GitHub/GitLab repositories and uploaded archive snapshots. No access tokens are collected in the browser."
        actions={
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            Add repository
          </Button>
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--nr-border)] bg-[var(--nr-surface)] px-4 py-3 text-xs text-[var(--nr-fg-muted)]">
        <Info className="w-4 h-4 text-[var(--nr-accent)] shrink-0 mt-0.5" />
        <span>
          Production GitHub and GitLab connections use server-side OAuth authorization. Listed entries below are sample
          records and local archive registrations.
        </span>
      </div>

      <ProjectRegistryPanel />

      <ConfiguredRepositoryAnalysis />

      <div className="rounded-xl border border-[var(--nr-border)] bg-[var(--nr-surface)] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] text-xs font-medium text-[var(--nr-fg-muted)]">
              <th className="py-2.5 px-4">Repository</th>
              <th className="py-2.5 px-4">Type</th>
              <th className="py-2.5 px-4">Branch</th>
              <th className="py-2.5 px-4">Language</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4 text-right">Synced</th>
              <th className="py-2.5 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--nr-border)] text-sm">
            {repositories.map((repo) => (
              <tr key={repo.id} className="hover:bg-[var(--nr-surface-hover)]">
                <td className="py-3 px-4">
                  <div className="font-mono text-xs font-medium text-[var(--nr-fg)] flex items-center gap-2">
                    {repo.connectionType === 'uploaded_archive' ? (
                      <Upload className="w-3.5 h-3.5 text-[var(--nr-fg-muted)]" />
                    ) : (
                      <GitBranch className="w-3.5 h-3.5 text-[var(--nr-fg-muted)]" />
                    )}
                    {repo.name}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--nr-fg-muted)]">{repo.permissions}</div>
                </td>
                <td className="py-3 px-4 text-xs text-[var(--nr-fg-secondary)] whitespace-nowrap">
                  {repo.connectionType === 'uploaded_archive' ? 'Uploaded archive' : repo.provider === 'github' ? 'GitHub' : 'GitLab'}
                </td>
                <td className="py-3 px-4 font-mono text-xs text-[var(--nr-fg-secondary)]">{repo.defaultBranch}</td>
                <td className="py-3 px-4 text-xs text-[var(--nr-fg-secondary)]">{repo.language}</td>
                <td className="py-3 px-4 text-xs whitespace-nowrap">
                  {repo.status === 'synced' ? (
                    <span className="text-emerald-600 dark:text-emerald-400">Sample synced</span>
                  ) : repo.status === 'pending_auth' ? (
                    <span className="text-amber-600 dark:text-amber-400">Pending OAuth</span>
                  ) : (
                    <span className="text-[var(--nr-fg-muted)]">Disconnected</span>
                  )}
                </td>
                <td className="py-3 px-4 text-right text-xs text-[var(--nr-fg-muted)] tabular-nums whitespace-nowrap">
                  {formatDistanceToNow(new Date(repo.lastSyncedAt), { addSuffix: true })}
                </td>
                <td className="py-3 px-4 text-right">
                  {repo.status !== 'disconnected' && (
                    <button
                      type="button"
                      onClick={() => setDisconnectTarget(repo)}
                      className="text-xs text-[var(--nr-danger)] hover:underline cursor-pointer"
                    >
                      Disconnect
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add repository or archive">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="repo-provider" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Source type
            </label>
            <select
              id="repo-provider"
              {...register('provider')}
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
            >
              <option value="github">GitHub (backend OAuth required)</option>
              <option value="gitlab">GitLab (backend OAuth required)</option>
              <option value="zip_archive">ZIP repository archive</option>
            </select>
          </div>
          {provider !== 'zip_archive' && (
            <p className="text-xs text-[var(--nr-fg-muted)] leading-relaxed">
              This registers the repository reference in your workspace as <strong>Pending OAuth</strong>. Do not enter
              personal access tokens into frontend forms.
            </p>
          )}
          <div>
            <label htmlFor="repo-name" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Repository name
            </label>
            <input
              id="repo-name"
              {...register('name')}
              placeholder={provider === 'zip_archive' ? 'my-service-snapshot.zip' : 'org/repository'}
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-xs font-mono text-[var(--nr-fg)]"
            />
            {errors.name && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.name.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="repo-branch" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
                Default branch
              </label>
              <input
                id="repo-branch"
                {...register('defaultBranch')}
                className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-xs font-mono text-[var(--nr-fg)]"
              />
            </div>
            <div>
              <label htmlFor="repo-lang" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
                Primary language
              </label>
              <input
                id="repo-lang"
                {...register('language')}
                className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Register repository
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={disconnectTarget !== null}
        onClose={() => setDisconnectTarget(null)}
        title={`Disconnect ${disconnectTarget?.name}?`}
        description="Marks this repository disconnected in your local workspace. Existing historical repair reports remain readable."
        confirmLabel="Disconnect"
        destructive
        onConfirm={() => {
          if (!disconnectTarget) return;
          disconnectRepository(disconnectTarget.id);
          toast.info(`Disconnected ${disconnectTarget.name}.`);
        }}
      />
    </div>
  );
}
