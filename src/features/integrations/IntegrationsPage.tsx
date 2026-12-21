import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plug, CheckCircle2, AlertCircle } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { Button, Modal, PageHeader } from '../../components/ui/Primitives';
import { fetchServerHealth } from '../../services/api';
import type { IntegrationItem } from '../../types/domain';

export function IntegrationsPage() {
  const integrations = useWorkspaceStore((s) => s.integrations);
  const [selected, setSelected] = useState<IntegrationItem | null>(null);

  const { data: health } = useQuery({
    queryKey: ['server-health'],
    queryFn: ({ signal }) => fetchServerHealth(signal),
    staleTime: 60_000,
    retry: 1,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrations"
        description="External services are reported as connected only when verified by the backend. No secrets are stored in frontend code."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {integrations.map((item) => {
          const isGeminiLive = item.id === 'int-gemini' && health?.geminiConfigured;
          return (
            <div
              key={item.id}
              className="flex flex-col rounded-xl border border-[var(--nr-border)] bg-[var(--nr-surface)] p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="p-2 rounded-lg bg-[var(--nr-bg-subtle)] text-[var(--nr-fg-secondary)]">
                  <Plug className="w-4 h-4" />
                </div>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium ${
                    isGeminiLive
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-[var(--nr-fg-muted)]'
                  }`}
                >
                  {isGeminiLive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                  {isGeminiLive
                    ? 'Active on server'
                    : item.status === 'requires_oauth'
                      ? 'OAuth required'
                      : 'Not connected'}
                </span>
              </div>

              <h2 className="mt-4 text-base font-semibold text-[var(--nr-fg)]">{item.name}</h2>
              <p className="mt-1 text-xs text-[var(--nr-fg-muted)]">{item.category}</p>
              <p className="mt-2.5 text-xs text-[var(--nr-fg-secondary)] leading-relaxed flex-1">
                {item.description}
              </p>

              <div className="mt-4 pt-3 border-t border-[var(--nr-border)]">
                <Button variant="secondary" size="sm" className="w-full" onClick={() => setSelected(item)}>
                  View setup details
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.name || 'Integration details'}
      >
        {selected && (
          <div className="space-y-3 text-sm text-[var(--nr-fg-secondary)]">
            <p>{selected.description}</p>
            <div className="rounded-lg border border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] p-3 text-xs leading-relaxed">
              {selected.setupSummary}
            </div>
            <div className="flex justify-end pt-2">
              <Button variant="primary" size="sm" onClick={() => setSelected(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
