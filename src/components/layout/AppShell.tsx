import React, { useMemo, useRef, useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Home,
  MessageSquare,
  Code2,
  Wrench,
  FolderKanban,
  GitBranch,
  FlaskConical,
  BookOpen,
  History,
  Plug,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  LogOut,
  ChevronDown,
  Keyboard,
  Shield,
  Globe,
  HelpCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandMark } from './BrandMark';
import { CommandPalette } from './CommandPalette';
import { ShortcutDialog } from './ShortcutDialog';
import { QuickGuideModal } from './QuickGuideModal';
import { Avatar } from '../ui/Primitives';
import { AppErrorBoundary, OfflineBanner } from '../feedback/ErrorBoundary';
import { useUiStore } from '../../stores/uiStore';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { SEED_ORGANIZATIONS } from '../../data/seedData';
import { ROLE_LABELS, type EnterpriseRole } from '../../lib/permissions';
import { clearAllPrivateCache, clearOrgCache } from '../../lib/queryKeys';
import { t } from '../../lib/i18n';

interface NavEntry {
  labelKey: string;
  to: string;
  icon: React.ElementType;
}

const PRIMARY_NAV: NavEntry[] = [
  { labelKey: 'nav.home', to: '/dashboard', icon: Home },
  { labelKey: 'nav.assistant', to: '/assistant', icon: MessageSquare },
  { labelKey: 'nav.engineering', to: '/engineering', icon: Code2 },
  { labelKey: 'nav.bugRepair', to: '/bug-repair', icon: Wrench },
];

const WORKSPACE_NAV: NavEntry[] = [
  { labelKey: 'nav.projects', to: '/projects', icon: FolderKanban },
  { labelKey: 'nav.repositories', to: '/repositories', icon: GitBranch },
  { labelKey: 'nav.mlLab', to: '/ml-lab', icon: FlaskConical },
  { labelKey: 'nav.research', to: '/research', icon: BookOpen },
  { labelKey: 'nav.history', to: '/history', icon: History },
];

const SYSTEM_NAV: NavEntry[] = [
  { labelKey: 'nav.integrations', to: '/integrations', icon: Plug },
  { labelKey: 'nav.settings', to: '/settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const shortcutsOpen = useUiStore((s) => s.shortcutsOpen);
  const setShortcutsOpen = useUiStore((s) => s.setShortcutsOpen);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const locale = useUiStore((s) => s.locale);
  const setLocale = useUiStore((s) => s.setLocale);
  const activeOrgId = useUiStore((s) => s.activeOrganizationId);
  const setActiveOrgId = useUiStore((s) => s.setActiveOrganizationId);
  const activeRole = useUiStore((s) => s.activeRole);
  const setActiveRole = useUiStore((s) => s.setActiveRole);

  const user = useWorkspaceStore((s) => s.user);
  const notifications = useWorkspaceStore((s) => s.notifications);
  const markAllRead = useWorkspaceStore((s) => s.markAllNotificationsRead);
  const signOutDemo = useWorkspaceStore((s) => s.signOutDemo);

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all');
  const [profileOpen, setProfileOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);
  const visibleNotifs = useMemo(
    () => (notifFilter === 'unread' ? notifications.filter((n) => !n.read) : notifications),
    [notifications, notifFilter],
  );
  const activeOrg = useMemo(
    () => SEED_ORGANIZATIONS.find((o) => o.id === activeOrgId) ?? SEED_ORGANIZATIONS[0],
    [activeOrgId],
  );

  const breadcrumbs = useMemo(() => {
    const map: Record<string, string> = {
      '/dashboard': t(locale, 'nav.home'),
      '/assistant': t(locale, 'nav.assistant'),
      '/engineering': t(locale, 'nav.engineering'),
      '/bug-repair': t(locale, 'nav.bugRepair'),
      '/projects': t(locale, 'nav.projects'),
      '/repositories': t(locale, 'nav.repositories'),
      '/ml-lab': t(locale, 'nav.mlLab'),
      '/research': t(locale, 'nav.research'),
      '/history': t(locale, 'nav.history'),
      '/integrations': t(locale, 'nav.integrations'),
      '/settings': t(locale, 'nav.settings'),
    };
    const segments = location.pathname.split('/').filter(Boolean);
    const base = segments[0] ? `/${segments[0]}` : '/dashboard';
    const title = map[base] ?? 'Workspace';
    return segments[1] ? [title, segments[1]] : [title];
  }, [location.pathname, locale]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname, setMobileNavOpen]);

  const handleSwitchOrg = (nextOrgId: string) => {
    clearOrgCache(queryClient, activeOrgId);
    setActiveOrgId(nextOrgId);
    const nextOrg = SEED_ORGANIZATIONS.find((o) => o.id === nextOrgId);
    toast.success(`Switched workspace to ${nextOrg?.name ?? nextOrgId}. Cache isolated.`);
  };

  const isFullHeightWorkspace =
    location.pathname.startsWith('/assistant') || location.pathname.startsWith('/engineering');

  const renderNavSection = (label: string, items: NavEntry[], collapsed: boolean) => (
    <div className="mb-4">
      {!collapsed && (
        <div className="px-2.5 mb-1 text-[11px] font-medium text-[var(--nr-fg-muted)]">
          {label}
        </div>
      )}
      <div className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const text = t(locale, item.labelKey);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              title={collapsed ? text : undefined}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-[7px] px-2.5 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[var(--nr-surface-hover)] text-[var(--nr-fg)] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)]'
                    : 'text-[var(--nr-fg-muted)] hover:bg-[var(--nr-surface-hover)]/70 hover:text-[var(--nr-fg)]'
                } ${collapsed ? 'justify-center px-2' : ''}`
              }
            >
              <Icon className="w-[15px] h-[15px] shrink-0" aria-hidden="true" />
              {!collapsed && <span>{text}</span>}
            </NavLink>
          );
        })}
      </div>
    </div>
  );

  const sidebarContent = (collapsed: boolean) => (
    <div className="flex flex-col h-full bg-[var(--nr-sidebar)] border-r border-[var(--nr-border)]">
      {/* Brand Header */}
      <div
        className={`h-13 flex items-center border-b border-[var(--nr-border)] px-3.5 ${
          collapsed ? 'justify-center px-2' : 'justify-between'
        }`}
      >
        <NavLink to="/dashboard" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <BrandMark className="w-6 h-6 shrink-0" />
          {!collapsed && (
            <span className="font-display font-semibold text-[15px] tracking-tight text-[var(--nr-fg)]">
              NeuroRepair
            </span>
          )}
        </NavLink>
        {!collapsed && (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Collapse sidebar"
            className="hidden lg:inline-flex p-1 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
          >
            <PanelLeftClose className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Organization Switcher */}
      {!collapsed && (
        <div className="px-2.5 py-2.5 border-b border-[var(--nr-border)]">
          <label htmlFor="org-switcher" className="sr-only">
            Switch organization
          </label>
          <div className="relative">
            <select
              id="org-switcher"
              value={activeOrg.id}
              onChange={(e) => handleSwitchOrg(e.target.value)}
              className="w-full appearance-none rounded-[7px] border border-[var(--nr-border)] bg-[var(--nr-surface)] px-2.5 py-1.5 pr-7 text-xs font-medium text-[var(--nr-fg)] cursor-pointer hover:border-[var(--nr-border-strong)]"
            >
              {SEED_ORGANIZATIONS.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3 h-3 text-[var(--nr-fg-muted)] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
          </div>
          <div className="mt-1 px-0.5 text-[11px] text-[var(--nr-fg-muted)] flex items-center justify-between">
            <span className="truncate">{ROLE_LABELS[activeRole]}</span>
            <span className="tabular-nums shrink-0">{activeOrg.membersCount} seats</span>
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-2 py-3">
        {renderNavSection(t(locale, 'nav.platform'), PRIMARY_NAV, collapsed)}
        {renderNavSection(t(locale, 'nav.workspaces'), WORKSPACE_NAV, collapsed)}
        {renderNavSection(t(locale, 'nav.system'), SYSTEM_NAV, collapsed)}
      </nav>

      {/* Collapsed Expand Toggle */}
      {collapsed && (
        <div className="p-2 border-t border-[var(--nr-border)] flex justify-center">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Expand sidebar"
            className="p-1.5 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* User & Version Footer */}
      {!collapsed && (
        <div className="p-3 border-t border-[var(--nr-border)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Avatar src={user.avatarUrl} name={user.name} size="sm" />
            <div className="min-w-0">
              <div className="text-xs font-medium text-[var(--nr-fg)] truncate">{user.name}</div>
              <div className="text-[11px] text-[var(--nr-fg-muted)] truncate">{user.role}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            aria-label="Keyboard shortcuts"
            className="p-1 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] shrink-0 cursor-pointer"
          >
            <Keyboard className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--nr-bg)] text-[var(--nr-fg)]">
      {/* Desktop Sidebar */}
      <aside className={`hidden lg:block shrink-0 ${sidebarCollapsed ? 'w-14' : 'w-[232px]'}`}>
        <div className="sticky top-0 h-screen">{sidebarContent(sidebarCollapsed)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/65" onClick={() => setMobileNavOpen(false)} />
          <div className="relative w-[256px] max-w-[85vw] h-full z-10">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3 p-1.5 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] bg-[var(--nr-surface)] z-20 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent(false)}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <OfflineBanner message={t(locale, 'offline.banner')} />

        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-13 flex items-center justify-between gap-4 px-4 sm:px-6 bg-[var(--nr-bg)]/90 backdrop-blur-md border-b border-[var(--nr-border)]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 -ml-1.5 rounded-md text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] min-w-0">
              {breadcrumbs.map((crumb, i) => (
                <React.Fragment key={crumb}>
                  {i > 0 && <span className="text-[var(--nr-fg-muted)]">/</span>}
                  <span
                    className={`truncate ${
                      i === breadcrumbs.length - 1
                        ? 'font-medium text-[var(--nr-fg)]'
                        : 'text-[var(--nr-fg-muted)]'
                    }`}
                  >
                    {crumb}
                  </span>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div ref={popoverRef} className="flex items-center gap-1 sm:gap-1.5 shrink-0 relative">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open command palette"
              className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1 rounded-[7px] border border-[var(--nr-border)] bg-[var(--nr-surface)] hover:border-[var(--nr-border-strong)] text-xs text-[var(--nr-fg-muted)] whitespace-nowrap cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{t(locale, 'action.search')}</span>
              <kbd className="font-mono text-[10px] px-1 py-0.25 rounded border border-[var(--nr-border-strong)] bg-[var(--nr-bg-subtle)] ml-2">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Search commands"
              className="sm:hidden p-2 rounded-md text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              aria-label="Open quick guide"
              title={locale === 'hi' ? 'आसान गाइड खोलें' : 'How NeuroRepair works'}
              className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">{t(locale, 'action.guide')}</span>
            </button>

            <button
              type="button"
              onClick={() => setLocale(locale === 'en' ? 'hi' : 'en')}
              aria-label={`Switch language (current ${locale.toUpperCase()})`}
              title="Switch English / Hindi"
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="uppercase">{locale}</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="p-2 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setProfileOpen(false);
              }}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative p-2 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[13px] h-[13px] px-0.5 rounded-full bg-[var(--nr-primary-bg)] text-[var(--nr-primary-fg)] text-[9px] font-semibold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setProfileOpen((v) => !v);
                setNotifOpen(false);
              }}
              aria-label="Open account menu"
              className="pl-1 rounded-full cursor-pointer"
            >
              <Avatar src={user.avatarUrl} name={user.name} size="sm" />
            </button>

            {/* Notifications Center Popover */}
            {notifOpen && (
              <div className="absolute right-8 top-11 w-80 rounded-[10px] nr-panel-elevated overflow-hidden z-40">
                <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[var(--nr-border)]">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-[var(--nr-fg)]">Notifications</span>
                    <button
                      type="button"
                      onClick={() => setNotifFilter((f) => (f === 'all' ? 'unread' : 'all'))}
                      className="text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] underline cursor-pointer"
                    >
                      {notifFilter === 'all' ? 'Unread only' : 'Show all'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="text-[11px] text-[var(--nr-accent)] hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[var(--nr-border)]">
                  {visibleNotifs.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-[var(--nr-fg-muted)]">
                      All caught up.
                    </div>
                  ) : (
                    visibleNotifs.map((n) => (
                      <div key={n.id} className={`px-3.5 py-2.5 text-xs ${n.read ? 'opacity-60' : ''}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[var(--nr-fg)]">{n.title}</span>
                          <span className="text-[var(--nr-fg-muted)] shrink-0">{n.time}</span>
                        </div>
                        <p className="mt-0.5 text-[var(--nr-fg-muted)] leading-relaxed">{n.detail}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Profile + Live RBAC Preview Menu */}
            {profileOpen && (
              <div className="absolute right-0 top-11 w-64 rounded-[10px] nr-panel-elevated overflow-hidden z-40">
                <div className="px-3.5 py-3 border-b border-[var(--nr-border)]">
                  <div className="text-xs font-semibold text-[var(--nr-fg)] truncate">{user.name}</div>
                  <div className="text-[11px] text-[var(--nr-fg-muted)] truncate">{user.email}</div>
                </div>
                <div className="p-3 border-b border-[var(--nr-border)] space-y-1.5">
                  <label
                    htmlFor="role-preview-select"
                    className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--nr-fg-secondary)]"
                  >
                    <Shield className="w-3 h-3" />
                    {locale === 'hi' ? 'रोल बदलकर देखें (डेमो)' : 'Switch view role (demo)'}
                  </label>
                  <p className="text-[11px] text-[var(--nr-fg-muted)] leading-snug">
                    {locale === 'hi'
                      ? 'देखें कि Admin, Developer या Viewer को कौनसे बटन दिखते हैं।'
                      : 'Test which buttons each role can use.'}
                  </p>
                  <select
                    id="role-preview-select"
                    value={activeRole}
                    onChange={(e) => {
                      const next = e.target.value as EnterpriseRole;
                      setActiveRole(next);
                      toast.info(`Previewing interface as ${ROLE_LABELS[next]}.`);
                    }}
                    className="w-full rounded-[6px] border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-2.5 py-1.5 text-xs text-[var(--nr-fg)]"
                  >
                    {(Object.keys(ROLE_LABELS) as EnterpriseRole[]).map((role) => (
                      <option key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="p-1.5 space-y-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/settings');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Settings</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      clearAllPrivateCache(queryClient);
                      signOutDemo();
                      navigate('/login');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[var(--nr-danger)] hover:bg-[var(--nr-danger-subtle)] cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Main Content wrapped in Route Error Boundary */}
        <main
          className={
            isFullHeightWorkspace
              ? 'flex-1 min-h-0 flex flex-col'
              : 'flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto'
          }
        >
          <AppErrorBoundary scope={breadcrumbs[0]}>{children}</AppErrorBoundary>
        </main>
      </div>

      <CommandPalette />
      <ShortcutDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <QuickGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
