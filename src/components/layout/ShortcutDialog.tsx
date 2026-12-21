import { Modal } from '../ui/Primitives';

const SHORTCUTS = [
  { keys: '⌘ / Ctrl + K', action: 'Open global command palette' },
  { keys: 'Shift + ?', action: 'Open keyboard shortcuts reference' },
  { keys: 'Enter', action: 'Send AI assistant prompt' },
  { keys: 'Shift + Enter', action: 'Insert newline in composer' },
  { keys: 'Esc', action: 'Close active dialog or menu' },
];

export function ShortcutDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Keyboard shortcuts & release info"
      description="NeuroRepair Enterprise Frontend · v1.0.0-preview"
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <div className="divide-y divide-[var(--nr-border)] border border-[var(--nr-border)] rounded-[8px]">
          {SHORTCUTS.map((item) => (
            <div key={item.keys} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
              <span className="text-[var(--nr-fg-secondary)]">{item.action}</span>
              <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[var(--nr-bg-subtle)] border border-[var(--nr-border-strong)] text-[var(--nr-fg)]">
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t border-[var(--nr-border)] space-y-1.5 text-xs text-[var(--nr-fg-muted)]">
          <div className="font-medium text-[var(--nr-fg-secondary)]">Changelog highlights</div>
          <ul className="list-disc pl-4 space-y-1">
            <li>Added RBAC permission preview across 7 enterprise roles.</li>
            <li>Added Side-by-side, Inline, and Unified diff modes with patch versioning.</li>
            <li>Added line-level code review comments and thread resolution.</li>
            <li>Added English / Hindi internationalization switching.</li>
          </ul>
        </div>
      </div>
    </Modal>
  );
}
