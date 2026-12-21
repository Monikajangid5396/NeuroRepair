import { useEffect } from 'react';
import { Command } from 'cmdk';
import { useNavigate } from 'react-router-dom';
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
  Sun,
  Moon,
  Plus,
  Search,
  Globe,
  Keyboard,
  Shield,
  FileCode2,
} from 'lucide-react';
import { useUiStore } from '../../stores/uiStore';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { ROLE_LABELS, type EnterpriseRole } from '../../lib/permissions';

const NAV_COMMANDS = [
  { label: 'Overview Dashboard', to: '/dashboard', icon: Home },
  { label: 'AI Assistant', to: '/assistant', icon: MessageSquare },
  { label: 'Engineering Workspace', to: '/engineering', icon: Code2 },
  { label: 'AI Bug Repair', to: '/bug-repair', icon: Wrench },
  { label: 'Projects', to: '/projects', icon: FolderKanban },
  { label: 'Repositories', to: '/repositories', icon: GitBranch },
  { label: 'AI/ML Lab', to: '/ml-lab', icon: FlaskConical },
  { label: 'Research Workspace', to: '/research', icon: BookOpen },
  { label: 'Task History', to: '/history', icon: History },
  { label: 'Integrations', to: '/integrations', icon: Plug },
  { label: 'Settings', to: '/settings', icon: Settings },
];

const RECENT_FILES = [
  'src/auth/tokenService.ts',
  'src/auth/sessionStore.ts',
  'src/routes/authRoutes.ts',
  'tests/tokenRotation.test.ts',
];

export function CommandPalette() {
  const navigate = useNavigate();
  const open = useUiStore((s) => s.commandPaletteOpen);
  const setOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const setShortcutsOpen = useUiStore((s) => s.setShortcutsOpen);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const locale = useUiStore((s) => s.locale);
  const setLocale = useUiStore((s) => s.setLocale);
  const setActiveRole = useUiStore((s) => s.setActiveRole);
  const bugRepairs = useWorkspaceStore((s) => s.bugRepairs);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!open);
      } else if (e.key === '?' && e.shiftKey && !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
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
    <Command.Dialog open={open} onOpenChange={setOpen} label="Global command palette">
      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--nr-border)]">
        <Search className="w-4 h-4 text-[var(--nr-fg-muted)] shrink-0" />
        <Command.Input
          placeholder="Search pages, repair tasks, files, or switch role..."
          className="w-full bg-transparent text-sm text-[var(--nr-fg)] placeholder:text-[var(--nr-fg-muted)] focus:outline-none"
        />
        <kbd className="text-[10px] font-mono text-[var(--nr-fg-muted)] px-1.5 py-0.5 rounded border border-[var(--nr-border-strong)]">
          Esc
        </kbd>
      </div>
      <Command.List className="max-h-[390px] overflow-y-auto p-2">
        <Command.Empty className="py-8 text-center text-xs text-[var(--nr-fg-muted)]">
          No matching commands or resources found.
        </Command.Empty>

        <Command.Group heading="Quick Actions" className="px-2 py-1.5 text-[11px] font-medium text-[var(--nr-fg-muted)]">
          <Command.Item
            onSelect={() => run(() => navigate('/bug-repair?new=1'))}
            className="flex items-center gap-2.5 px-2.5 py-2 mt-1 rounded-md text-[13px] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Start new bug repair</span>
          </Command.Item>
          <Command.Item
            onSelect={() => run(() => setTheme(theme === 'dark' ? 'light' : 'dark'))}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>Switch to {theme === 'dark' ? 'light' : 'dark'} theme</span>
          </Command.Item>
          <Command.Item
            onSelect={() => run(() => setLocale(locale === 'en' ? 'hi' : 'en'))}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Switch language to {locale === 'en' ? 'Hindi (हिन्दी)' : 'English'}</span>
          </Command.Item>
          <Command.Item
            onSelect={() => run(() => setShortcutsOpen(true))}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] cursor-pointer"
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>Keyboard shortcuts & changelog</span>
          </Command.Item>
        </Command.Group>

        <Command.Group heading="Navigation" className="px-2 py-1.5 mt-1 text-[11px] font-medium text-[var(--nr-fg-muted)]">
          {NAV_COMMANDS.map((item) => {
            const Icon = item.icon;
            return (
              <Command.Item
                key={item.to}
                onSelect={() => run(() => navigate(item.to))}
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] cursor-pointer"
              >
                <Icon className="w-3.5 h-3.5 opacity-70" />
                <span>{item.label}</span>
              </Command.Item>
            );
          })}
        </Command.Group>

        <Command.Group heading="Recent Files" className="px-2 py-1.5 mt-1 text-[11px] font-medium text-[var(--nr-fg-muted)]">
          {RECENT_FILES.map((file) => (
            <Command.Item
              key={file}
              onSelect={() => run(() => navigate(`/engineering?file=${encodeURIComponent(file)}`))}
              className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs font-mono cursor-pointer"
            >
              <FileCode2 className="w-3.5 h-3.5 opacity-70" />
              <span>{file}</span>
            </Command.Item>
          ))}
        </Command.Group>

        <Command.Group heading="Repair Tasks" className="px-2 py-1.5 mt-1 text-[11px] font-medium text-[var(--nr-fg-muted)]">
          {bugRepairs.slice(0, 5).map((task) => (
            <Command.Item
              key={task.id}
              onSelect={() => run(() => navigate(`/bug-repair/${task.id}`))}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-[13px] cursor-pointer"
            >
              <span className="truncate">{task.title}</span>
              <span className="text-[11px] font-mono text-[var(--nr-fg-muted)] shrink-0">{task.id}</span>
            </Command.Item>
          ))}
        </Command.Group>

        <Command.Group heading="Preview Role (UI only)" className="px-2 py-1.5 mt-1 text-[11px] font-medium text-[var(--nr-fg-muted)]">
          {(['org_admin', 'developer', 'reviewer', 'researcher', 'viewer'] as EnterpriseRole[]).map((role) => (
            <Command.Item
              key={role}
              onSelect={() => run(() => setActiveRole(role))}
              className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 opacity-70" />
              <span>Switch preview role: {ROLE_LABELS[role]}</span>
            </Command.Item>
          ))}
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}
