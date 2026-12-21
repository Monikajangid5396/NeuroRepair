import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ThemeMode } from '../types/domain';
import type { EnterpriseRole } from '../lib/permissions';
import type { Locale } from '../lib/i18n';

interface UiState {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  commandPaletteOpen: boolean;
  notificationsOpen: boolean;
  shortcutsOpen: boolean;
  theme: ThemeMode;
  locale: Locale;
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
  setActiveOrganizationId: (orgId: string) => void;
  setActiveRole: (role: EnterpriseRole) => void;
  setOnboardingDismissed: (dismissed: boolean) => void;
}

/**
 * Zustand store strictly for synchronous client-side UI preferences.
 * Remote/domain records remain isolated from UI toggles.
 */
export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      mobileNavOpen: false,
      commandPaletteOpen: false,
      notificationsOpen: false,
      shortcutsOpen: false,
      theme: 'dark',
      locale: 'en',
      activeOrganizationId: 'org-acme-rd',
      activeRole: 'org_admin',
      onboardingDismissed: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
      setNotificationsOpen: (open) => set({ notificationsOpen: open }),
      setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
      setTheme: (theme) => set({ theme }),
      setLocale: (locale) => set({ locale }),
      setActiveOrganizationId: (activeOrganizationId) => set({ activeOrganizationId }),
      setActiveRole: (activeRole) => set({ activeRole }),
      setOnboardingDismissed: (onboardingDismissed) => set({ onboardingDismissed }),
    }),
    {
      name: 'neurorepair-ui-prefs-v2',
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        theme: state.theme,
        locale: state.locale,
        activeOrganizationId: state.activeOrganizationId,
        activeRole: state.activeRole,
        onboardingDismissed: state.onboardingDismissed,
      }),
    },
  ),
);
