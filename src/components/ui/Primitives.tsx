import React, { useEffect, useState } from 'react';
import { X, AlertTriangle, CheckCircle2, Info, XCircle, Lock } from 'lucide-react';
import type { RepairTaskStatus } from '../../types/domain';
import { REPAIR_STATUS_META } from '../../constants/repairStatus';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-1.5 font-medium rounded-[7px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer';
  const sizes = {
    sm: 'text-xs px-3 py-1.5 min-h-[30px]',
    md: 'text-[13px] px-3.5 py-1.5 min-h-[34px]',
    lg: 'text-sm px-4 py-2 min-h-[40px]',
  };
  const variants = {
    primary: 'bg-[var(--nr-primary-bg)] hover:bg-[var(--nr-primary-hover)] text-[var(--nr-primary-fg)]',
    secondary:
      'bg-[var(--nr-surface)] hover:bg-[var(--nr-surface-hover)] text-[var(--nr-fg)] border border-[var(--nr-border-strong)]',
    ghost: 'bg-transparent hover:bg-[var(--nr-surface-hover)] text-[var(--nr-fg-secondary)] hover:text-[var(--nr-fg)]',
    danger: 'bg-red-600 hover:bg-red-700 text-white',
  };

  return <button type={type} className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props} />;
}

/**
 * Clean unboxed status indicator — always pairs tone with icon and text label.
 */
export function RepairStatusText({ status }: { status: RepairTaskStatus }) {
  const meta = REPAIR_STATUS_META[status];
  const Icon =
    meta.tone === 'success'
      ? CheckCircle2
      : meta.tone === 'danger'
        ? XCircle
        : meta.tone === 'warning'
          ? AlertTriangle
          : Info;

  const toneClass =
    meta.tone === 'success'
      ? 'text-[var(--nr-success)]'
      : meta.tone === 'danger'
        ? 'text-[var(--nr-danger)]'
        : meta.tone === 'warning'
          ? 'text-[var(--nr-warning)]'
          : meta.tone === 'info'
            ? 'text-[var(--nr-info)]'
            : 'text-[var(--nr-fg-muted)]';

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${toneClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

export function MetricStat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="px-4 py-3.5 bg-[var(--nr-surface)] border-r border-[var(--nr-border)] last:border-r-0">
      <div className="text-[11px] font-medium text-[var(--nr-fg-muted)]">{label}</div>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <span className="text-xl font-semibold tracking-tight text-[var(--nr-fg)] tabular-nums font-display">
          {value}
        </span>
      </div>
      {hint && <div className="mt-0.5 text-[11px] text-[var(--nr-fg-muted)] truncate">{hint}</div>}
    </div>
  );
}

export function PermissionNotice({
  actionLabel,
  requiredRole,
}: {
  actionLabel: string;
  requiredRole: string;
}) {
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-[10px] border border-[var(--nr-border-strong)] bg-[var(--nr-bg-subtle)] px-3.5 py-2.5 text-xs text-[var(--nr-fg-secondary)]"
    >
      <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--nr-fg-muted)]" aria-hidden="true" />
      <span>
        <strong>{actionLabel}</strong> is disabled for your current role preview. Requires{' '}
        <span className="font-medium text-[var(--nr-fg)]">{requiredRole}</span> permission. Backend authorization is
        always enforced server-side.
      </span>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 border border-dashed border-[var(--nr-border-strong)] rounded-[10px] bg-[var(--nr-surface)]">
      <div className="w-10 h-10 rounded-lg bg-[var(--nr-bg-subtle)] flex items-center justify-center text-[var(--nr-fg-muted)] mb-3 border border-[var(--nr-border)]">
        <Icon className="w-4 h-4" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-[var(--nr-fg)]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[var(--nr-fg-muted)] leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Avatar({
  src,
  name,
  size = 'md',
}: {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);
  const dims = size === 'sm' ? 'w-7 h-7 text-[11px]' : size === 'lg' ? 'w-12 h-12 text-base' : 'w-8 h-8 text-xs';
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (!src || failed) {
    return (
      <div
        className={`${dims} rounded-full bg-[var(--nr-bg-subtle)] text-[var(--nr-fg)] font-semibold flex items-center justify-center shrink-0 border border-[var(--nr-border-strong)]`}
        aria-label={name}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${dims} rounded-full object-cover shrink-0 border border-[var(--nr-border-strong)]`}
    />
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nr-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`w-full ${maxWidth} max-h-[90vh] flex flex-col rounded-[12px] nr-panel-elevated overflow-hidden`}>
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[var(--nr-border)]">
          <div>
            <h2 id="nr-modal-title" className="text-sm font-semibold text-[var(--nr-fg)]">
              {title}
            </h2>
            {description && <p className="mt-1 text-xs text-[var(--nr-fg-muted)]">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  noteInput,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (note: string) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  noteInput?: { label: string; placeholder: string };
}) {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) setNote('');
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-[13px] text-[var(--nr-fg-secondary)] leading-relaxed">{description}</p>
      {noteInput && (
        <div className="mt-4">
          <label htmlFor="confirm-note" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1.5">
            {noteInput.label}
          </label>
          <textarea
            id="confirm-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={noteInput.placeholder}
            rows={3}
            className="w-full rounded-[7px] border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-xs text-[var(--nr-fg)] placeholder:text-[var(--nr-fg-muted)]"
          />
        </div>
      )}
      <div className="mt-5 flex items-center justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant={destructive ? 'danger' : 'primary'}
          onClick={() => {
            onConfirm(note.trim());
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--nr-border)]">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--nr-fg)]">{title}</h1>
        {description && <p className="mt-1 text-[13px] text-[var(--nr-fg-muted)] max-w-2xl leading-relaxed">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
