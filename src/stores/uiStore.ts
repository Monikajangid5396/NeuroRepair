import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ThemeMode } from '../types/domain';
import type { EnterpriseRole } from '../lib/permissions';
import type { Locale, ResponseLanguage } from '../lib/i18n';
import type { PrivacyPreferencesContract, WorkspacePanelKind } from '../lib/api/contracts';

import { detectBrowserLocale } from '../lib/languageDetect';

interface UiState {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  commandPaletteOpen: boolean;
  notificationsOpen: boolean;
  shortcutsOpen: boolean;
  theme: ThemeMode;
  locale: Locale;
  languageMode: 'auto' | 'manual';
  responseLanguage: ResponseLanguage;
  workspacePanel: WorkspacePanelKind;
  temporaryChat: boolean;
  privacyPrefs: PrivacyPreferencesContract;

  // Optional organization workspace (Personal is default!)
  hasCreatedOrg: boolean;
  createdOrgName: string;
  activeOrganizationId: string;
  activeRole: EnterpriseRole;
  onboardingDismissed: boolean;

  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setNotificationsOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  setTheme: (theme: ThemeMode) => void;
  setLocale: (locale: Locale) => void;
  setAutoLocale: (locale: Locale) => void;
  setLanguageMode: (mode: 'auto' | 'manual') => void;
  setResponseLanguage: (lang: ResponseLanguage) => void;
  setWorkspacePanel: (panel: WorkspacePanelKind) => void;
  setTemporaryChat: (temp: boolean) => void;
  updatePrivacyPrefs: (patch: Partial<PrivacyPreferencesContract>) => void;
  createOptionalOrg: (name: string) => void;
  setActiveOrganizationId: (orgId: string) => void;
  setActiveRole: (role: EnterpriseRole) => void;
  setOnboardingDismissed: (dismissed: boolean) => void;
}

const DEFAULT_PRIVACY_PREFS: PrivacyPreferencesContract = {
  dataProcessingMode: 'standard',
  retentionDays: 30,
  memoryEnabled: false,
  shareForModelImprovement: false, // Never preselected
  allowExternalAiProviders: false, // Explicit user choice only
  temporaryConversationDefault: false,
};

/**
 * Zustand store strictly for non-sensitive synchronous client-side UI preferences.
 * Never store authentication tokens, credentials, or sensitive chat contents here.
 */
export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      mobileNavOpen: false,
      commandPaletteOpen: false,
      notificationsOpen: false,
      shortcutsOpen: false,
      theme: 'system',
      locale: detectBrowserLocale(),
      languageMode: 'auto',
      responseLanguage: 'auto',
      workspacePanel: 'none',
      temporaryChat: false,
      privacyPrefs: DEFAULT_PRIVACY_PREFS,
      hasCreatedOrg: false,
      createdOrgName: '',
      activeOrganizationId: 'personal',
      activeRole: 'org_admin',
      onboardingDismissed: false,

      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
      setNotificationsOpen: (open) => set({ notificationsOpen: open }),
      setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
      setTheme: (theme) => set({ theme }),
      setLocale: (locale) => set({ locale, languageMode: 'manual' }),
      setAutoLocale: (locale) =>
        set((s) => (s.languageMode === 'auto' ? { locale } : s)),
      setLanguageMode: (languageMode) =>
        set(() => ({
          languageMode,
          ...(languageMode === 'auto' ? { locale: detectBrowserLocale(), responseLanguage: 'auto' } : {}),
        })),
      setResponseLanguage: (responseLanguage) => set({ responseLanguage }),
      setWorkspacePanel: (workspacePanel) => set({ workspacePanel }),
      setTemporaryChat: (temporaryChat) => set({ temporaryChat }),
      updatePrivacyPrefs: (patch) =>
        set((s) => ({ privacyPrefs: { ...s.privacyPrefs, ...patch } })),
      createOptionalOrg: (name) =>
        set({
          hasCreatedOrg: true,
          createdOrgName: name.trim(),
          activeOrganizationId: 'org-custom',
        }),
      setActiveOrganizationId: (activeOrganizationId) => set({ activeOrganizationId }),
      setActiveRole: (activeRole) => set({ activeRole }),
      setOnboardingDismissed: (onboardingDismissed) => set({ onboardingDismissed }),
    }),
    {
      name: 'neurorepair-ui-prefs-v3',
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        theme: state.theme,
        locale: state.locale,
        languageMode: state.languageMode,
        responseLanguage: state.responseLanguage,
        privacyPrefs: state.privacyPrefs,
        hasCreatedOrg: state.hasCreatedOrg,
        createdOrgName: state.createdOrgName,
        activeOrganizationId: state.activeOrganizationId,
        activeRole: state.activeRole,
        onboardingDismissed: state.onboardingDismissed,
      }),
    },
  ),
);
