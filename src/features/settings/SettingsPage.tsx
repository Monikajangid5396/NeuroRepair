import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { useUiStore } from '../../stores/uiStore';
import { Avatar, Button, ConfirmDialog, PageHeader } from '../../components/ui/Primitives';
import { MOCK_SESSIONS } from '../../mocks/mockAdapter';
import type { ThemeMode } from '../../types/domain';
import type { Locale, ResponseLanguage } from '../../lib/i18n';
import { SUPPORTED_LANGUAGES, getLanguageMeta } from '../../lib/languageDetect';

type SettingsTab = 'general' | 'privacy' | 'appearance' | 'security' | 'organization';

const TABS: Array<{ key: SettingsTab; label: string }> = [
  { key: 'general', label: 'General & language' },
  { key: 'privacy', label: 'Privacy & data' },
  { key: 'appearance', label: 'Appearance' },
  { key: 'security', label: 'Security & sessions' },
  { key: 'organization', label: 'Organization (optional)' },
];

export function SettingsPage() {
  const [searchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as SettingsTab) || 'general';

  const user = useWorkspaceStore((s) => s.user);
  const updateUserProfile = useWorkspaceStore((s) => s.updateUserProfile);
  const resetSampleData = useWorkspaceStore((s) => s.resetSampleData);

  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const locale = useUiStore((s) => s.locale);
  const setLocale = useUiStore((s) => s.setLocale);
  const languageMode = useUiStore((s) => s.languageMode);
  const setLanguageMode = useUiStore((s) => s.setLanguageMode);
  const responseLanguage = useUiStore((s) => s.responseLanguage);
  const setResponseLanguage = useUiStore((s) => s.setResponseLanguage);
  const privacyPrefs = useUiStore((s) => s.privacyPrefs);
  const updatePrivacyPrefs = useUiStore((s) => s.updatePrivacyPrefs);
  const hasCreatedOrg = useUiStore((s) => s.hasCreatedOrg);
  const createdOrgName = useUiStore((s) => s.createdOrgName);
  const createOptionalOrg = useUiStore((s) => s.createOptionalOrg);

  const [tab, setTab] = useState<SettingsTab>(
    TABS.some((item) => item.key === initialTab) ? initialTab : 'general',
  );
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [orgDraft, setOrgDraft] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [sessions, setSessions] = useState(MOCK_SESSIONS);

  useEffect(() => {
    const requested = searchParams.get('tab') as SettingsTab | null;
    if (requested && TABS.some((item) => item.key === requested)) {
      setTab(requested);
    }
  }, [searchParams]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile({ name: name.trim() || user.name, email: email.trim() || user.email });
    toast.success('Profile preferences saved locally.');
  };

  const handleExportData = () => {
    const state = useWorkspaceStore.getState();
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        mode: 'local_mock_preview',
        profile: { name: state.user.name, email: state.user.email },
        projects: state.projects,
        conversationsCount: state.conversations.length,
        privacyPreferences: privacyPrefs,
      },
      null,
      2,
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'neurorepair-my-data.json';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported your local preview data.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={locale === 'hi' ? 'सेटिंग्स' : 'Settings'}
        description={
          locale === 'hi'
            ? 'भाषा, गोपनीयता, थीम और अपने व्यक्तिगत खाते की पसंद को नियंत्रित करें।'
            : 'Manage language, privacy, theme, security sessions, and optional team workspaces.'
        }
      />

      <div className="flex flex-col md:flex-row gap-6">
        <nav aria-label="Settings sections" className="md:w-56 shrink-0 flex md:flex-col gap-1 overflow-x-auto pb-1">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`px-3 py-2 rounded-lg text-sm text-left font-medium whitespace-nowrap cursor-pointer min-h-[40px] ${
                tab === item.key
                  ? 'bg-[var(--nr-surface-hover)] text-[var(--nr-fg)]'
                  : 'text-[var(--nr-fg-muted)] hover:bg-[var(--nr-surface-hover)]/60 hover:text-[var(--nr-fg)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex-1 max-w-2xl rounded-xl border border-[var(--nr-border)] bg-[var(--nr-surface)] p-6">
          {tab === 'general' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="flex items-center gap-4 pb-4 border-b border-[var(--nr-border)]">
                  <Avatar src={user.avatarUrl} name={user.name} size="lg" />
                  <div>
                    <div className="text-sm font-semibold text-[var(--nr-fg)]">{user.name}</div>
                    <div className="text-xs text-[var(--nr-fg-muted)]">{user.email} · Personal account</div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="st-name" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1.5">
                      Display name
                    </label>
                    <input
                      id="st-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="st-email" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1.5">
                      Email address
                    </label>
                    <input
                      id="st-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
                    />
                  </div>
                </div>
                <Button type="submit" variant="primary" size="sm">
                  Save profile
                </Button>
              </form>

              <div className="pt-5 border-t border-[var(--nr-border)] space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--nr-fg)]">Language</h2>
                    <p className="text-xs text-[var(--nr-fg-muted)] mt-0.5">
                      NeuroRepair automatically detects your device and message language across 25+ world and Indian languages — including right-to-left scripts.
                    </p>
                  </div>
                  {languageMode === 'manual' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setLanguageMode('auto');
                        toast.success('Switched back to automatic language detection.');
                      }}
                    >
                      Use Auto
                    </Button>
                  )}
                </div>

                <div className="rounded-lg border border-[var(--nr-border)] bg-[var(--nr-bg)] px-3.5 py-2.5 text-xs text-[var(--nr-fg-secondary)] flex items-center justify-between gap-2">
                  <span>
                    Mode: <strong className="text-[var(--nr-fg)]">{languageMode === 'auto' ? 'Automatic' : 'Manual'}</strong>
                  </span>
                  <span className="text-[var(--nr-fg-muted)]">
                    Active: {getLanguageMeta(locale).nativeName} ({getLanguageMeta(locale).englishName})
                  </span>
                </div>

                <details className="rounded-lg border border-[var(--nr-border)] px-3.5 py-2.5 text-xs">
                  <summary className="cursor-pointer font-medium text-[var(--nr-fg-secondary)] hover:text-[var(--nr-fg)]">
                    Advanced language override (optional)
                  </summary>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3">
                    <div>
                      <label htmlFor="ui-lang" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1.5">
                        Interface language
                      </label>
                      <select
                        id="ui-lang"
                        value={languageMode === 'auto' ? 'auto' : locale}
                        onChange={(e) => {
                          if (e.target.value === 'auto') {
                            setLanguageMode('auto');
                          } else {
                            setLocale(e.target.value as Locale);
                          }
                        }}
                        className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
                      >
                        <option value="auto">Automatic (device & message)</option>
                        {SUPPORTED_LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.nativeName} ({lang.englishName})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="reply-lang" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1.5">
                        AI response language
                      </label>
                      <select
                        id="reply-lang"
                        value={responseLanguage}
                        onChange={(e) => setResponseLanguage(e.target.value as ResponseLanguage)}
                        className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
                      >
                        <option value="auto">Automatic (match every message)</option>
                        {SUPPORTED_LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.nativeName} ({lang.englishName})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </details>
              </div>
            </div>
          )}

          {tab === 'privacy' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-semibold text-[var(--nr-fg)]">Privacy & data controls</h2>
                <p className="mt-1 text-xs text-[var(--nr-fg-muted)] leading-relaxed">
                  You control how your conversations and files are handled. Preferences below are saved in your browser for this mock preview; real enforcement requires the backend privacy service.
                </p>
              </div>

              <div className="space-y-4 text-xs">
                <div className="flex items-start justify-between gap-4 py-3 border-b border-[var(--nr-border)]">
                  <div>
                    <div className="font-medium text-[var(--nr-fg)]">Conversation retention</div>
                    <p className="mt-0.5 text-[var(--nr-fg-muted)]">Choose how long saved conversations remain available.</p>
                  </div>
                  <select
                    aria-label="Conversation retention period"
                    value={privacyPrefs.retentionDays}
                    onChange={(e) =>
                      updatePrivacyPrefs({ retentionDays: Number(e.target.value) as 0 | 30 | 90 | 365 })
                    }
                    className="rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-2.5 py-1.5 text-xs text-[var(--nr-fg)] shrink-0"
                  >
                    <option value={0}>Do not retain</option>
                    <option value={30}>30 days</option>
                    <option value={90}>90 days</option>
                    <option value={365}>1 year</option>
                  </select>
                </div>

                <label className="flex items-start justify-between gap-4 py-3 border-b border-[var(--nr-border)] cursor-pointer">
                  <div>
                    <div className="font-medium text-[var(--nr-fg)]">Use optional conversation memory</div>
                    <p className="mt-0.5 text-[var(--nr-fg-muted)]">
                      Let NeuroRepair remember preferences you explicitly ask it to keep. Off by default.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={privacyPrefs.memoryEnabled}
                    onChange={(e) => updatePrivacyPrefs({ memoryEnabled: e.target.checked })}
                    className="mt-1 w-4 h-4 accent-[var(--nr-accent)] shrink-0"
                  />
                </label>

                <label className="flex items-start justify-between gap-4 py-3 border-b border-[var(--nr-border)] cursor-pointer">
                  <div>
                    <div className="font-medium text-[var(--nr-fg)]">Allow data to improve models (opt-in)</div>
                    <p className="mt-0.5 text-[var(--nr-fg-muted)]">
                      Never preselected. Leave unchecked to ensure your messages are never requested for training.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={privacyPrefs.shareForModelImprovement}
                    onChange={(e) => updatePrivacyPrefs({ shareForModelImprovement: e.target.checked })}
                    className="mt-1 w-4 h-4 accent-[var(--nr-accent)] shrink-0"
                  />
                </label>

                <label className="flex items-start justify-between gap-4 py-3 border-b border-[var(--nr-border)] cursor-pointer">
                  <div>
                    <div className="font-medium text-[var(--nr-fg)]">Allow external AI provider routing</div>
                    <p className="mt-0.5 text-[var(--nr-fg-muted)]">
                      Uploaded files are never sent silently to third-party AI providers without your explicit permission.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={privacyPrefs.allowExternalAiProviders}
                    onChange={(e) => updatePrivacyPrefs({ allowExternalAiProviders: e.target.checked })}
                    className="mt-1 w-4 h-4 accent-[var(--nr-accent)] shrink-0"
                  />
                </label>
              </div>

              <div className="pt-2 flex flex-wrap gap-2.5">
                <Button variant="secondary" size="sm" onClick={handleExportData}>
                  Export my data (JSON)
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setResetOpen(true)}>
                  Reset sample data
                </Button>
                <Button variant="danger" size="sm" onClick={() => setDeleteAccountOpen(true)}>
                  Delete account
                </Button>
              </div>
            </div>
          )}

          {tab === 'appearance' && (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-[var(--nr-fg)]">Theme</h2>
              <p className="text-xs text-[var(--nr-fg-muted)]">
                Choose Light, Dark, or follow your device system preference.
              </p>
              <div className="grid grid-cols-3 gap-3">
                {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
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
            <div className="space-y-5 text-xs">
              <div>
                <h2 className="text-base font-semibold text-[var(--nr-fg)]">Security & active sessions</h2>
                <p className="mt-1 text-[var(--nr-fg-muted)]">
                  Authentication tokens are never stored in localStorage. Real session enforcement, MFA, and audit logs require the backend identity service.
                </p>
              </div>

              <div className="divide-y divide-[var(--nr-border)] border border-[var(--nr-border)] rounded-xl">
                {sessions.map((sess) => (
                  <div key={sess.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-medium text-[var(--nr-fg)]">
                        {sess.device} {sess.current ? '· This device' : ''}
                      </div>
                      <div className="text-[var(--nr-fg-muted)]">
                        {sess.locationLabel} · {sess.lastActiveAt}
                      </div>
                    </div>
                    {!sess.current && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSessions((prev) => prev.filter((s) => s.id !== sess.id));
                          toast.info('Session removed from mock list.');
                        }}
                      >
                        Revoke
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'organization' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[var(--nr-fg)]">Optional organization workspace</h2>
                <p className="mt-1 text-xs text-[var(--nr-fg-muted)] leading-relaxed">
                  Personal usage is always the default. Create a team or company workspace only if you want to collaborate on shared projects. Organization data remains separate from your personal data.
                </p>
              </div>

              {hasCreatedOrg ? (
                <div className="rounded-xl border border-[var(--nr-border)] bg-[var(--nr-bg)] p-4 text-xs space-y-1">
                  <div className="font-semibold text-[var(--nr-fg)]">{createdOrgName}</div>
                  <div className="text-[var(--nr-fg-muted)]">
                    Active optional workspace (mock preview). Switch back to your Personal Account anytime from the sidebar account menu.
                  </div>
                </div>
              ) : (
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (orgDraft.trim().length < 2) {
                      toast.error('Enter a workspace name (at least 2 characters).');
                      return;
                    }
                    createOptionalOrg(orgDraft);
                    setOrgDraft('');
                    toast.success('Optional organization workspace created (mock mode).');
                  }}
                >
                  <div>
                    <label htmlFor="org-name" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1.5">
                      Team or organization name
                    </label>
                    <input
                      id="org-name"
                      value={orgDraft}
                      onChange={(e) => setOrgDraft(e.target.value)}
                      placeholder="e.g., Study Group or Acme Team"
                      className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
                    />
                  </div>
                  <Button type="submit" variant="primary" size="sm">
                    Create workspace
                  </Button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset sample data?"
        description="Restores the default fictional preview conversations and projects in this browser."
        confirmLabel="Reset data"
        destructive
        onConfirm={() => {
          resetSampleData();
          toast.success('Sample preview data restored.');
        }}
      />

      <ConfirmDialog
        open={deleteAccountOpen}
        onClose={() => setDeleteAccountOpen(false)}
        title="Request account deletion?"
        description="In production, this permanently removes your account and saved data after backend confirmation. In mock mode, this only shows a confirmation state."
        confirmLabel="Confirm deletion request"
        destructive
        onConfirm={() => {
          toast.info('Account deletion request acknowledged (mock preview only — backend required).');
        }}
      />
    </div>
  );
}
