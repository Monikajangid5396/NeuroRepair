import { useState } from 'react';
import { toast } from 'sonner';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { useUiStore } from '../../stores/uiStore';
import { Avatar, Button, ConfirmDialog, PageHeader } from '../../components/ui/Primitives';
import type { ThemeMode } from '../../types/domain';

type SettingsTab = 'profile' | 'appearance' | 'security' | 'notifications' | 'organization' | 'ai' | 'privacy';

const TABS: Array<{ key: SettingsTab; label: string }> = [
  { key: 'profile', label: 'Profile' },
  { key: 'appearance', label: 'Appearance' },
  { key: 'security', label: 'Security' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'organization', label: 'Organization' },
  { key: 'ai', label: 'AI preferences' },
  { key: 'privacy', label: 'Privacy & data' },
];

export function SettingsPage() {
  const user = useWorkspaceStore((s) => s.user);
  const updateUserProfile = useWorkspaceStore((s) => s.updateUserProfile);
  const aiModelPreference = useWorkspaceStore((s) => s.aiModelPreference);
  const setAiModelPreference = useWorkspaceStore((s) => s.setAiModelPreference);
  const resetSampleData = useWorkspaceStore((s) => s.resetSampleData);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const [tab, setTab] = useState<SettingsTab>('profile');
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState(user.role);
  const [resetOpen, setResetOpen] = useState(false);

  const [notifPrefs, setNotifPrefs] = useState({
    email: true,
    inApp: true,
    repairComplete: true,
    approvals: true,
  });

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile({ name: name.trim() || user.name, email: email.trim() || user.email, role: role.trim() || user.role });
    toast.success('Profile preferences updated.');
  };

  const handleExportData = () => {
    const state = useWorkspaceStore.getState();
    const payload = JSON.stringify(
      {
        projects: state.projects,
        repositories: state.repositories,
        bugRepairs: state.bugRepairs,
        experiments: state.experiments,
        papers: state.papers,
      },
      null,
      2,
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'neurorepair-workspace-export.json';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported local workspace JSON.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Configure your profile, theme, notifications, organization notes, and local workspace preferences."
      />

      <div className="flex flex-col md:flex-row gap-6">
        <nav className="md:w-52 shrink-0 flex md:flex-col gap-1 overflow-x-auto pb-1">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`px-3 py-2 rounded-lg text-sm text-left font-medium whitespace-nowrap cursor-pointer ${
                tab === item.key
                  ? 'bg-[var(--nr-accent-subtle)] text-[var(--nr-accent)]'
                  : 'text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex-1 max-w-2xl rounded-xl border border-[var(--nr-border)] bg-[var(--nr-surface)] p-6">
          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="flex items-center gap-4 pb-4 border-b border-[var(--nr-border)]">
                <Avatar src={user.avatarUrl} name={user.name} size="lg" />
                <div>
                  <div className="text-sm font-semibold text-[var(--nr-fg)]">{user.name}</div>
                  <div className="text-xs text-[var(--nr-fg-muted)]">{user.email}</div>
                </div>
              </div>
              <div>
                <label htmlFor="st-name" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
                  Full name
                </label>
                <input
                  id="st-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
                />
              </div>
              <div>
                <label htmlFor="st-email" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
                  Email
                </label>
                <input
                  id="st-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
                />
              </div>
              <div>
                <label htmlFor="st-role" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
                  Role
                </label>
                <input
                  id="st-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
                />
              </div>
              <Button type="submit" variant="primary">
                Save profile
              </Button>
            </form>
          )}

          {tab === 'appearance' && (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-[var(--nr-fg)]">Theme mode</h2>
              <p className="text-xs text-[var(--nr-fg-muted)]">
                Dark mode is tuned for extended code review and diff sessions.
              </p>
              <div className="grid grid-cols-3 gap-3">
                {(['dark', 'light', 'system'] as ThemeMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setTheme(mode)}
                    className={`p-4 rounded-xl border text-sm font-medium capitalize cursor-pointer ${
                      theme === mode
                        ? 'border-[var(--nr-accent)] bg-[var(--nr-accent-subtle)] text-[var(--nr-accent)]'
                        : 'border-[var(--nr-border)] bg-[var(--nr-bg)] text-[var(--nr-fg-secondary)] hover:border-[var(--nr-border-strong)]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'security' && (
            <div className="space-y-4 text-sm text-[var(--nr-fg-secondary)]">
              <h2 className="text-base font-semibold text-[var(--nr-fg)]">Security posture</h2>
              <p className="text-xs text-[var(--nr-fg-muted)] leading-relaxed">
                Session enforcement, MFA, and password rotation must be backed by an authenticated server identity provider
                (such as FastAPI with HttpOnly cookies or OAuth2).
              </p>
              <div className="rounded-lg border border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] p-4 text-xs space-y-2">
                <div className="flex justify-between">
                  <span>Browser credential storage</span>
                  <span className="font-medium text-emerald-600 dark:text-emerald-400">No API keys stored</span>
                </div>
                <div className="flex justify-between">
                  <span>MFA enforcement</span>
                  <span className="text-[var(--nr-fg-muted)]">Requires backend auth</span>
                </div>
                <div className="flex justify-between">
                  <span>Active session</span>
                  <span className="text-[var(--nr-fg-muted)]">Local demo session</span>
                </div>
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-[var(--nr-fg)]">Notification preferences</h2>
              {(
                [
                  ['email', 'Email notifications'],
                  ['inApp', 'In-app activity alerts'],
                  ['repairComplete', 'Bug repair completion updates'],
                  ['approvals', 'Human review & approval requests'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between py-2 border-b border-[var(--nr-border)] text-sm cursor-pointer">
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={notifPrefs[key]}
                    onChange={(e) => setNotifPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                  />
                </label>
              ))}
            </div>
          )}

          {tab === 'organization' && (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-[var(--nr-fg)]">Acme Systems R&D</h2>
              <p className="text-xs text-[var(--nr-fg-muted)]">
                Role-based access controls and member invitations are enforced server-side when connected to the backend API.
              </p>
              <div className="divide-y divide-[var(--nr-border)] text-xs border border-[var(--nr-border)] rounded-lg">
                {[
                  { name: user.name, role: 'Admin / Platform Engineer' },
                  { name: 'Meera Nair', role: 'Lead Backend Engineer' },
                  { name: 'Daniel Brooks', role: 'Security Reviewer' },
                ].map((m) => (
                  <div key={m.name} className="px-4 py-3 flex items-center justify-between">
                    <span className="font-medium text-[var(--nr-fg)]">{m.name}</span>
                    <span className="text-[var(--nr-fg-muted)]">{m.role}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'ai' && (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-[var(--nr-fg)]">AI preferences</h2>
              <div>
                <label htmlFor="ai-model" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
                  Default server-side model
                </label>
                <select
                  id="ai-model"
                  value={aiModelPreference}
                  onChange={(e) => {
                    setAiModelPreference(e.target.value);
                    toast.success('Updated preferred model setting.');
                  }}
                  className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
                >
                  <option value="gemini-helium">gemini-helium (active Express proxy default)</option>
                </select>
                <p className="mt-2 text-xs text-[var(--nr-fg-muted)]">
                  Model calls run strictly through server-side Express routes (`/api/assistant/chat`,
                  `/api/bug-repair/analyze`, `/api/engineering/explain`) with stateless storage (`store: false`).
                </p>
              </div>
            </div>
          )}

          {tab === 'privacy' && (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-[var(--nr-fg)]">Privacy & local workspace data</h2>
              <p className="text-xs text-[var(--nr-fg-muted)] leading-relaxed">
                Sample projects, repair history, and edits are persisted locally in your browser via `localStorage`. Export
                a backup JSON or restore the initial sample records anytime.
              </p>
              <div className="flex flex-wrap gap-2.5 pt-2">
                <Button variant="secondary" onClick={handleExportData}>
                  Export workspace JSON
                </Button>
                <Button variant="danger" onClick={() => setResetOpen(true)}>
                  Reset sample data
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset workspace to initial sample data?"
        description="This replaces locally saved projects, repairs, conversations, and notes with the default seed records."
        confirmLabel="Reset data"
        destructive
        onConfirm={() => {
          resetSampleData();
          toast.success('Sample workspace data restored.');
        }}
      />
    </div>
  );
}
