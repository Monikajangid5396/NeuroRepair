import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  FolderKanban,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  PanelRightClose,
  Menu,
  X,
  MoreHorizontal,
  Pencil,
  Archive,
  Trash2,
  Settings,
  Shield,
  Sun,
  Moon,
  Keyboard,
  LogOut,
  Building2,
  Check,
  Activity,
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandMark } from './BrandMark';
import { CommandPalette } from './CommandPalette';
import { ShortcutDialog } from './ShortcutDialog';
import { Avatar } from '../ui/Primitives';
import { AppErrorBoundary, OfflineBanner } from '../feedback/ErrorBoundary';
import { useUiStore } from '../../stores/uiStore';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { clearAllPrivateCache, clearOrgCache } from '../../lib/queryKeys';
import { groupConversationsByDate } from '../../utils/chatHelpers';
import { t } from '../../lib/i18n';
import { MOCK_JOBS } from '../../mocks/mockAdapter';

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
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
  const workspacePanel = useUiStore((s) => s.workspacePanel);
  const setWorkspacePanel = useUiStore((s) => s.setWorkspacePanel);
  const hasCreatedOrg = useUiStore((s) => s.hasCreatedOrg);
  const createdOrgName = useUiStore((s) => s.createdOrgName);
  const activeOrgId = useUiStore((s) => s.activeOrganizationId);
  const setActiveOrgId = useUiStore((s) => s.setActiveOrganizationId);

  const user = useWorkspaceStore((s) => s.user);
  const conversations = useWorkspaceStore((s) => s.conversations);
  const renameConversation = useWorkspaceStore((s) => s.renameConversation);
  const toggleArchiveConversation = useWorkspaceStore((s) => s.toggleArchiveConversation);
  const deleteConversation = useWorkspaceStore((s) => s.deleteConversation);
  const signOutDemo = useWorkspaceStore((s) => s.signOutDemo);

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [openConvMenuId, setOpenConvMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const accountRef = useRef<HTMLDivElement>(null);
  const convListRef = useRef<HTMLDivElement>(null);

  const activeConvId = searchParams.get('c') || '';
  const isChatRoute = location.pathname === '/' || location.pathname === '/chat' || location.pathname === '/assistant';

  const visibleConversations = useMemo(
    () => conversations.filter((c) => c.archived === showArchived),
    [conversations, showArchived],
  );
  const groupedConversations = useMemo(
    () => groupConversationsByDate(visibleConversations),
    [visibleConversations],
  );

  const currentTitle = useMemo(() => {
    if (isChatRoute && activeConvId) {
      const match = conversations.find((c) => c.id === activeConvId);
      if (match) return match.title;
    }
    if (isChatRoute) return 'NeuroRepair';
    if (location.pathname.startsWith('/projects')) return t(locale, 'sidebar.projects');
    if (location.pathname.startsWith('/settings')) return t(locale, 'nav.settings');
    if (location.pathname.startsWith('/bug-repair')) return t(locale, 'ws.zipRepair');
    if (location.pathname.startsWith('/engineering')) return t(locale, 'ws.repository');
    if (location.pathname.startsWith('/ml-lab')) return t(locale, 'ws.mlWorkspace');
    if (location.pathname.startsWith('/research')) return t(locale, 'ws.research');
    return 'NeuroRepair';
  }, [isChatRoute, activeConvId, conversations, location.pathname, locale]);

  const activeJobsCount = useMemo(
    () => MOCK_JOBS.filter((j) => j.state === 'running' || j.state === 'waiting_for_approval').length,
    [],
  );

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (convListRef.current && !convListRef.current.contains(e.target as Node)) {
        setOpenConvMenuId(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname, activeConvId, setMobileNavOpen]);

  const handleNewChat = () => {
    setWorkspacePanel('none');
    navigate('/');
    setMobileNavOpen(false);
  };

  const handleRenameSubmit = (id: string) => {
    const trimmed = renameValue.trim();
    if (trimmed) {
      renameConversation(id, trimmed);
      toast.success(locale === 'hi' ? 'नाम बदल दिया गया।' : 'Conversation renamed.');
    }
    setRenamingId(null);
    setOpenConvMenuId(null);
  };

  const handleSwitchWorkspace = (target: 'personal' | 'org-custom') => {
    clearOrgCache(queryClient, activeOrgId);
    setActiveOrgId(target);
    toast.success(
      target === 'personal'
        ? locale === 'hi'
          ? 'व्यक्तिगत खाते में बदल दिया गया।'
          : 'Switched to personal account.'
        : `Switched to ${createdOrgName}.`,
    );
  };

  const renderSidebar = (collapsed: boolean) => (
    <div className="flex flex-col h-full bg-[var(--nr-sidebar)] border-r border-[var(--nr-border)]">
      {/* Brand + collapse toggle */}
      <div
        className={`h-14 flex items-center px-3.5 shrink-0 ${
          collapsed ? 'justify-center px-2' : 'justify-between'
        }`}
      >
        <button
          type="button"
          onClick={handleNewChat}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer rounded-md focus-visible:outline-2"
          aria-label="NeuroRepair home"
        >
          <BrandMark className="w-6 h-6 shrink-0" />
          {!collapsed && (
            <span className="font-display font-semibold text-[15px] tracking-tight text-[var(--nr-fg)]">
              NeuroRepair
            </span>
          )}
        </button>
        {!collapsed && (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Collapse sidebar"
            className="hidden lg:inline-flex p-1.5 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Essential Level 1 actions: New chat, Search, Projects */}
      <div className="px-2.5 pb-2 space-y-1 shrink-0">
        <button
          type="button"
          onClick={handleNewChat}
          title={collapsed ? t(locale, 'sidebar.newChat') : undefined}
          className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium bg-[var(--nr-surface)] border border-[var(--nr-border)] text-[var(--nr-fg)] hover:border-[var(--nr-border-strong)] hover:bg-[var(--nr-surface-hover)] transition-colors cursor-pointer whitespace-nowrap min-h-[40px] ${
            collapsed ? 'justify-center px-2' : ''
          }`}
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          {!collapsed && <span>{t(locale, 'sidebar.newChat')}</span>}
        </button>

        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          title={collapsed ? t(locale, 'sidebar.search') : undefined}
          className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] text-[var(--nr-fg-muted)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] transition-colors cursor-pointer whitespace-nowrap min-h-[38px] ${
            collapsed ? 'justify-center px-2' : ''
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>{t(locale, 'sidebar.search')}</span>}
          </span>
          {!collapsed && (
            <kbd className="hidden sm:inline font-mono text-[10px] text-[var(--nr-fg-muted)] opacity-75">
              ⌘K
            </kbd>
          )}
        </button>

        <NavLink
          to="/projects"
          title={collapsed ? t(locale, 'sidebar.projects') : undefined}
          className={({ isActive }) =>
            `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap min-h-[38px] ${
              isActive
                ? 'bg-[var(--nr-surface-hover)] text-[var(--nr-fg)]'
                : 'text-[var(--nr-fg-muted)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)]'
            } ${collapsed ? 'justify-center px-2' : ''}`
          }
        >
          <FolderKanban className="w-4 h-4 shrink-0" aria-hidden="true" />
          {!collapsed && <span>{t(locale, 'sidebar.projects')}</span>}
        </NavLink>
      </div>

      {/* Expand button when collapsed */}
      {collapsed && (
        <div className="flex-1 flex flex-col items-center justify-end pb-3">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Expand sidebar"
            className="p-2 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Date-grouped conversation history */}
      {!collapsed && (
        <nav
          ref={convListRef}
          aria-label={t(locale, 'sidebar.conversations')}
          className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4"
        >
          <div className="flex items-center justify-between px-2">
            <span className="text-[11px] font-medium text-[var(--nr-fg-muted)]">
              {t(locale, 'sidebar.conversations')}
            </span>
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className="text-[11px] text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
            >
              {showArchived
                ? locale === 'hi'
                  ? 'सक्रिय देखें'
                  : 'Active'
                : locale === 'hi'
                  ? 'संग्रहित'
                  : 'Archived'}
            </button>
          </div>

          {groupedConversations.length === 0 ? (
            <p className="px-2 py-4 text-xs text-[var(--nr-fg-muted)]">
              {t(locale, 'sidebar.noConversations')}
            </p>
          ) : (
            groupedConversations.map((group) => (
              <div key={group.labelKey} className="space-y-1">
                <div className="px-2 text-[11px] text-[var(--nr-fg-muted)]/80">
                  {t(locale, group.labelKey)}
                </div>
                {group.items.map((conv) => {
                  const isActive = isChatRoute && activeConvId === conv.id;
                  const menuOpen = openConvMenuId === conv.id;
                  return (
                    <div
                      key={conv.id}
                      className={`group relative flex items-center rounded-lg transition-colors ${
                        isActive
                          ? 'bg-[var(--nr-surface-hover)] text-[var(--nr-fg)]'
                          : 'text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)]/70'
                      }`}
                    >
                      {renamingId === conv.id ? (
                        <form
                          className="w-full p-1"
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleRenameSubmit(conv.id);
                          }}
                        >
                          <input
                            autoFocus
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            onBlur={() => handleRenameSubmit(conv.id)}
                            aria-label="Rename conversation"
                            className="w-full rounded-md border border-[var(--nr-accent)] bg-[var(--nr-bg)] px-2 py-1 text-xs text-[var(--nr-fg)]"
                          />
                        </form>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              navigate(`/?c=${encodeURIComponent(conv.id)}`);
                            }}
                            className="flex-1 min-w-0 text-left px-2.5 py-2 text-[13px] truncate cursor-pointer min-h-[36px]"
                          >
                            {conv.title}
                          </button>
                          <button
                            type="button"
                            aria-label={`More options for ${conv.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenConvMenuId(menuOpen ? null : conv.id);
                            }}
                            className={`mr-1 p-1 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface)] cursor-pointer transition-opacity ${
                              menuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
                            }`}
                          >
                            <MoreHorizontal className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      {menuOpen && (
                        <div className="absolute right-1 top-9 z-40 w-40 rounded-lg nr-panel-elevated py-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(conv.id);
                              setRenameValue(conv.title);
                              setOpenConvMenuId(null);
                            }}
                            className="w-full flex items-center gap-2 px-3 py-1.5 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>{t(locale, 'sidebar.rename')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              toggleArchiveConversation(conv.id);
                              setOpenConvMenuId(null);
                            }}
                            className="w-full flex items-center gap-2 px-3 py-1.5 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer"
                          >
                            <Archive className="w-3.5 h-3.5" />
                            <span>{t(locale, conv.archived ? 'sidebar.unarchive' : 'sidebar.archive')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deleteConversation(conv.id);
                              setOpenConvMenuId(null);
                              if (activeConvId === conv.id) navigate('/');
                            }}
                            className="w-full flex items-center gap-2 px-3 py-1.5 text-[var(--nr-danger)] hover:bg-[var(--nr-danger-subtle)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t(locale, 'sidebar.delete')}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </nav>
      )}

      {/* User account menu (bottom) */}
      <div ref={accountRef} className="relative p-2.5 border-t border-[var(--nr-border)] shrink-0">
        <button
          type="button"
          onClick={() => setAccountMenuOpen((v) => !v)}
          aria-label="Open account menu"
          aria-expanded={accountMenuOpen}
          className={`w-full flex items-center gap-2.5 rounded-lg p-2 hover:bg-[var(--nr-surface-hover)] transition-colors cursor-pointer min-h-[44px] ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <Avatar src={user.avatarUrl} name={user.name} size="sm" />
          {!collapsed && (
            <div className="min-w-0 flex-1 text-left">
              <div className="text-[13px] font-medium text-[var(--nr-fg)] truncate">{user.name}</div>
              <div className="text-[11px] text-[var(--nr-fg-muted)] truncate">
                {activeOrgId === 'org-custom' && hasCreatedOrg
                  ? createdOrgName
                  : t(locale, 'sidebar.personalAccount')}
              </div>
            </div>
          )}
        </button>

        {accountMenuOpen && (
          <div className="absolute bottom-16 left-2.5 right-2.5 min-w-[228px] rounded-xl nr-panel-elevated py-1.5 text-xs z-50">
            <div className="px-3 py-2 border-b border-[var(--nr-border)]">
              <div className="font-medium text-[var(--nr-fg)] truncate">{user.name}</div>
              <div className="text-[11px] text-[var(--nr-fg-muted)] truncate">{user.email}</div>
            </div>

            {hasCreatedOrg && (
              <div className="py-1 border-b border-[var(--nr-border)]">
                <button
                  type="button"
                  onClick={() => {
                    handleSwitchWorkspace('personal');
                    setAccountMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
                >
                  <span>{t(locale, 'sidebar.personalAccount')}</span>
                  {activeOrgId === 'personal' && <Check className="w-3.5 h-3.5 text-[var(--nr-accent)]" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleSwitchWorkspace('org-custom');
                    setAccountMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{createdOrgName}</span>
                  </span>
                  {activeOrgId === 'org-custom' && <Check className="w-3.5 h-3.5 text-[var(--nr-accent)]" />}
                </button>
              </div>
            )}

            <div className="py-1">
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen(false);
                  navigate('/settings?tab=privacy');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>{t(locale, 'sidebar.privacy')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen(false);
                  navigate('/settings');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>{t(locale, 'nav.settings')}</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen(false);
                  setShortcutsOpen(true);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] hover:text-[var(--nr-fg)] cursor-pointer"
              >
                <Keyboard className="w-3.5 h-3.5" />
                <span>{t(locale, 'sidebar.shortcuts')}</span>
              </button>
            </div>

            <div className="pt-1 border-t border-[var(--nr-border)]">
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen(false);
                  clearAllPrivateCache(queryClient);
                  signOutDemo();
                  navigate('/login');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-[var(--nr-danger)] hover:bg-[var(--nr-danger-subtle)] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t(locale, 'sidebar.signOut')}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className={`${isChatRoute ? 'h-screen overflow-hidden' : 'min-h-screen'} flex bg-[var(--nr-bg)] text-[var(--nr-fg)] overflow-x-hidden`}>
      {/* Desktop Sidebar */}
      <aside className={`hidden lg:block shrink-0 transition-[width] duration-150 ${sidebarCollapsed ? 'w-[60px]' : 'w-[260px]'}`}>
        <div className="sticky top-0 h-screen">{renderSidebar(sidebarCollapsed)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/55" onClick={() => setMobileNavOpen(false)} aria-hidden="true" />
          <div className="relative w-[280px] max-w-[85vw] h-full z-10">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3 p-2 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] bg-[var(--nr-surface)] z-20 cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
            {renderSidebar(false)}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <OfflineBanner message={t(locale, 'offline.banner')} />

        {/* Minimal Main Header */}
        <header className="sticky top-0 z-30 h-14 flex items-center justify-between gap-4 px-4 sm:px-6 bg-[var(--nr-bg)]/90 backdrop-blur-md border-b border-[var(--nr-border)]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
            >
              <Menu className="w-5 h-5" />
            </button>

            <h1 className="text-[14px] font-medium text-[var(--nr-fg)] truncate max-w-[60vw] sm:max-w-md">
              {currentTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isChatRoute && activeJobsCount > 0 && (
              <button
                type="button"
                onClick={() => setWorkspacePanel(workspacePanel === 'tasks' ? 'none' : 'tasks')}
                aria-label="Open background tasks"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] whitespace-nowrap cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline tabular-nums">
                  {activeJobsCount} {t(locale, 'sidebar.tasks').toLowerCase()}
                </span>
              </button>
            )}

            {isChatRoute && workspacePanel !== 'none' && (
              <button
                type="button"
                onClick={() => setWorkspacePanel('none')}
                aria-label="Close contextual workspace"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--nr-fg-secondary)] hover:bg-[var(--nr-surface-hover)] whitespace-nowrap cursor-pointer"
              >
                <PanelRightClose className="w-4 h-4" />
                <span className="hidden sm:inline">{t(locale, 'action.close')}</span>
              </button>
            )}

            {isChatRoute && workspacePanel === 'none' && activeConvId && (
              <button
                type="button"
                onClick={() => setWorkspacePanel('zip-repair')}
                aria-label="Open workspace panel"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] whitespace-nowrap cursor-pointer"
              >
                <PanelRightOpen className="w-4 h-4" />
                <span className="hidden sm:inline">{t(locale, 'sidebar.workspacePanel')}</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main
          className={
            isChatRoute
              ? 'flex-1 min-h-0 flex flex-col'
              : 'flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1200px] w-full mx-auto'
          }
        >
          <AppErrorBoundary scope={currentTitle}>{children}</AppErrorBoundary>
        </main>
      </div>

      <CommandPalette />
      <ShortcutDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
