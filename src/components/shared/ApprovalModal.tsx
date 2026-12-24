import { useEffect, useState } from 'react';
import { ShieldAlert, RotateCcw, AlertTriangle } from 'lucide-react';
import type { ApprovalRequestContract } from '../../lib/api/contracts';
import { Button, Modal } from '../ui/Primitives';

interface ApprovalModalProps {
  open: boolean;
  request: ApprovalRequestContract | null;
  onClose: () => void;
  onApprove: (note: string) => void;
  onReject: (note: string) => void;
  onRequestChanges?: (note: string) => void;
}

/**
 * Reusable approval dialog for consequential actions (applying patches,
 * remote repo writes, PRs, code execution, training runs, deployments).
 * Always binds the decision to the exact immutable versionId.
 */
export function ApprovalModal({
  open,
  request,
  onClose,
  onApprove,
  onReject,
  onRequestChanges,
}: ApprovalModalProps) {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) setNote('');
  }, [open, request?.versionId]);

  if (!request) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={request.actionTitle}
      description="Please review the details below before confirming. Backend authorization is required for live actions."
      maxWidth="max-w-lg"
    >
      <div className="space-y-4 text-[13px]">
        <div className="rounded-lg border border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] p-3.5 space-y-2">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-[var(--nr-warning)] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-[var(--nr-fg-secondary)] leading-relaxed">{request.reason}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--nr-fg-muted)] pt-1">
            <span>
              Version: <strong className="font-mono text-[var(--nr-fg)]">{request.versionId}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              {request.reversible ? (
                <>
                  <RotateCcw className="w-3 h-3" /> Reversible
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3 h-3 text-[var(--nr-warning)]" /> Not easily reversible
                </>
              )}
            </span>
            {request.estimatedCost && (
              <>
                <span aria-hidden="true">·</span>
                <span>Estimated cost: {request.estimatedCost}</span>
              </>
            )}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-medium text-[var(--nr-fg)] mb-1.5">Affected resources</h3>
          <ul className="space-y-1 text-xs font-mono text-[var(--nr-fg-secondary)]">
            {request.affectedResources.map((res) => (
              <li key={res}>{res}</li>
            ))}
          </ul>
        </div>

        {request.sharedInformation && (
          <div>
            <h3 className="text-xs font-medium text-[var(--nr-fg)] mb-1">Information to be shared</h3>
            <p className="text-xs text-[var(--nr-fg-muted)]">{request.sharedInformation}</p>
          </div>
        )}

        <div>
          <h3 className="text-xs font-medium text-[var(--nr-fg)] mb-1.5">What happens next</h3>
          <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--nr-fg-secondary)]">
            {request.consequences.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div>
          <label htmlFor="approval-note" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
            Reviewer note (optional)
          </label>
          <textarea
            id="approval-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="Record why you approved, rejected, or asked for changes..."
            className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-xs text-[var(--nr-fg)]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--nr-border)]">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          {onRequestChanges && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onRequestChanges(note.trim());
                onClose();
              }}
            >
              Request changes
            </Button>
          )}
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              onReject(note.trim());
              onClose();
            }}
          >
            Reject
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              onApprove(note.trim());
              onClose();
            }}
          >
            Approve {request.versionId}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
