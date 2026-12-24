import { useEffect } from 'react';
import { Command } from 'cmdk';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquare,
  FolderKanban,
  Settings,
  Shield,
  Sun,
  Moon,
  Plus,
  Search,
  Globe,
  Keyboard,
  FileText,
  Wrench,
  GitBranch,
  Layers,
  FlaskConical,
  BookOpen,
} from 'lucide-react';
import { useUiStore } from '../../stores/uiStore';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { t } from '../../lib/i18n';

export function CommandPalette() {
  const navigate = useNavigate();
  const open = useUiStore((s) => s.commandPaletteOpen);
  const setOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const setShortcutsOpen = useUiStore((s) => s.setShortcutsOpen);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const locale = useUiStore((s) => s.locale);
  const setLanguageMode = useUiStore((s) => s.setLanguageMode);
  const setWorkspacePanel = useUiStore((s) => s.setWorkspacePanel);
  const conversations = useWorkspaceStore((s) => s.conversations);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!open);
      } else if (
        e.key === '?' &&
        e.shiftKey &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
      ) {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen, setShortcutsOpen]);

  const run = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <Command.Dialog open={open} onOpenChange={setOpen} label="Search conversations and actions">
      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--nr-border)]">
        <Search className="w-4 h-4 text-[var(--nr-fg-muted)] shrink-0" />
        <Command.Input
          placeholder={locale === 'hi' ? 'बातचीत, प्रोजेक्ट या कार्य खोजें...' : 'Search conversations, projects, or actions...'}
          className="w-full bg-transparent text-sm text-[var(--nr-fg)] placeholder:text-[var(--nr-fg-muted)] focus:outline-none"
        />
        <kbd className="text-[10px] font-mono text-[var(--nr-fg-muted)] px-1.5 py-0.5 rounded border border-[var(--nr-border-strong)]">
          Esc
        </kbd>
      </div>
      <Command.List className="max-h-[380px] overflow-y-auto p-2">
        <Command.Empty className="py-8 text-center text-xs text-[var(--nr-fg-muted)]">
          {locale === 'hi' ? 'कोई परिणाम नहीं मिला।' : 'No matching items found.'}
        </Command.Empty>

        <Command.Group heading="Quick actions" className="px-2 py-1.5 text-[11px] font-medium text-[var(--nr-fg-muted)]">
          <Command.Item
            onSelect={() =>
              run(() => {
                setWorkspacePanel('none');
                navigate('/');
              })
            }
            className="flex items-center gap-2.5 px-2.5 py-2 mt-1 rounded-md text-[13px] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t(locale, 'sidebar.newChat')}</span>
          </Command.Item>
          <Command.Item
            onSelect={() => run(() => navigate('/projects'))}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] cursor-pointer"
          >
            <FolderKanban className="w-3.5 h-3.5" />
            <span>{t(locale, 'sidebar.projects')}</span>
          </Command.Item>
          <Command.Item
            onSelect={() => run(() => navigate('/settings?tab=privacy'))}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] cursor-pointer"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>{t(locale, 'sidebar.privacy')}</span>
          </Command.Item>
          <Command.Item
            onSelect={() => run(() => navigate('/settings'))}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{t(locale, 'nav.settings')}</span>
          </Command.Item>
          <Command.Item
            onSelect={() => run(() => setTheme(theme === 'dark' ? 'light' : 'dark'))}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>Switch to {theme === 'dark' ? 'light' : 'dark'} theme</span>
          </Command.Item>
          <Command.Item
            onSelect={() => run(() => setLanguageMode('auto'))}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Auto-detect language (follows your messages)</span>
          </Command.Item>
          <Command.Item
            onSelect={() => run(() => setShortcutsOpen(true))}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] cursor-pointer"
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>{t(locale, 'sidebar.shortcuts')}</span>
          </Command.Item>
        </Command.Group>

        <Command.Group heading="Open contextual workspace" className="px-2 py-1.5 mt-1 text-[11px] font-medium text-[var(--nr-fg-muted)]">
          {(
            [
              ['zip-repair', t(locale, 'ws.zipRepair'), Wrench],
              ['document', t(locale, 'ws.document'), FileText],
              ['repository', t(locale, 'ws.repository'), GitBranch],
              ['app-builder', t(locale, 'ws.appBuilder'), Layers],
              ['ml-workspace', t(locale, 'ws.mlWorkspace'), FlaskConical],
              ['research', t(locale, 'ws.research'), BookOpen],
            ] as const
          ).map(([kind, label, Icon]) => (
            <Command.Item
              key={kind}
              onSelect={() =>
                run(() => {
                  setWorkspacePanel(kind);
                  navigate('/');
                })
              }
              className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] cursor-pointer"
            >
              <Icon className="w-3.5 h-3.5 opacity-75" />
              <span>{label}</span>
            </Command.Item>
          ))}
        </Command.Group>

        {conversations.length > 0 && (
          <Command.Group heading="Conversations" className="px-2 py-1.5 mt-1 text-[11px] font-medium text-[var(--nr-fg-muted)]">
            {conversations
              .filter((c) => !c.archived)
              .slice(0, 6)
              .map((conv) => (
                <Command.Item
                  key={conv.id}
                  onSelect={() => run(() => navigate(`/?c=${encodeURIComponent(conv.id)}`))}
                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 opacity-70 shrink-0" />
                  <span className="truncate">{conv.title}</span>
                </Command.Item>
              ))}
          </Command.Group>
        )}
      </Command.List>
    </Command.Dialog>
  );
}
