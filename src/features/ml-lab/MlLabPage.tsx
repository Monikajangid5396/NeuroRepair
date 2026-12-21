import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Legend,
} from 'recharts';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { useUiStore } from '../../stores/uiStore';
import { hasPermission, requiredRoleLabel } from '../../lib/permissions';
import { Button, MetricStat, Modal, PageHeader, PermissionNotice } from '../../components/ui/Primitives';
import { experimentSchema, type ExperimentFormValues } from '../../schemas/forms';
import type { MlExperiment } from '../../types/domain';

export function MlLabPage() {
  const experiments = useWorkspaceStore((s) => s.experiments);
  const datasets = useWorkspaceStore((s) => s.datasets);
  const addExperiment = useWorkspaceStore((s) => s.addExperiment);
  const activeRole = useUiStore((s) => s.activeRole);
  const canCreateExperiment = hasPermission(activeRole, 'ml:create_experiment');

  const [selectedId, setSelectedId] = useState<string>(experiments[0]?.id ?? '');
  const [createOpen, setCreateOpen] = useState(false);

  const selected = experiments.find((e) => e.id === selectedId) ?? experiments[0];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ExperimentFormValues>({
    resolver: zodResolver(experimentSchema) as any,
    defaultValues: {
      name: '',
      modelName: 'XGBoost Ranker',
      datasetName: datasets[0]?.name ?? '',
      epochs: 15,
      learningRate: 0.02,
      batchSize: 64,
    },
  });

  const onCreate = (values: ExperimentFormValues) => {
    const draft: MlExperiment = {
      id: `exp-${Math.floor(200 + Math.random() * 700)}`,
      name: values.name,
      modelName: values.modelName,
      datasetName: values.datasetName,
      status: 'draft',
      epochs: values.epochs,
      learningRate: values.learningRate,
      batchSize: values.batchSize,
      accuracy: 0,
      precision: 0,
      recall: 0,
      f1Score: 0,
      rocAuc: 0,
      lossCurve: [],
      confusionMatrix: { tp: 0, fp: 0, fn: 0, tn: 0 },
      createdAt: new Date().toISOString(),
      dataSource: 'user_draft',
    };
    addExperiment(draft);
    setSelectedId(draft.id);
    toast.success(`Saved experiment draft "${values.name}". Connect a training backend to execute.`);
    reset();
    setCreateOpen(false);
  };

  const comparisonData = experiments
    .filter((e) => e.status === 'completed')
    .map((e) => ({
      name: e.name.split('—')[0].trim(),
      Accuracy: Math.round(e.accuracy * 100),
      Precision: Math.round(e.precision * 100),
      Recall: Math.round(e.recall * 100),
      F1: Math.round(e.f1Score * 100),
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI/ML Lab"
        description="Inspect datasets, compare fault-localization ranking experiments, and draft training configurations. Metrics shown for completed runs are clearly labeled sample records."
        actions={
          <Button
            variant="primary"
            disabled={!canCreateExperiment}
            title={!canCreateExperiment ? `Requires ${requiredRoleLabel('ml:create_experiment')}` : undefined}
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="w-4 h-4" />
            New experiment draft
          </Button>
        }
      />

      {!canCreateExperiment && (
        <PermissionNotice
          actionLabel="drafting ML experiments"
          requiredRole={requiredRoleLabel('ml:create_experiment')}
        />
      )}

      {/* Experiment Selector Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {experiments.map((exp) => (
          <button
            key={exp.id}
            type="button"
            onClick={() => setSelectedId(exp.id)}
            className={`px-3.5 py-2 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer ${
              selected?.id === exp.id
                ? 'border-[var(--nr-accent)] bg-[var(--nr-accent-subtle)] text-[var(--nr-accent)]'
                : 'border-[var(--nr-border)] bg-[var(--nr-surface)] text-[var(--nr-fg-secondary)] hover:border-[var(--nr-border-strong)]'
            }`}
          >
            {exp.name}
            <span className="ml-2 opacity-70 capitalize">({exp.status})</span>
          </button>
        ))}
      </div>

      {selected && (
        <>
          <div className="nr-panel rounded-xl overflow-hidden">
            <div className="grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-[var(--nr-border)]">
              <MetricStat
                label="Accuracy"
                value={selected.status === 'completed' ? `${(selected.accuracy * 100).toFixed(1)}%` : '—'}
                hint={selected.dataSource === 'sample_record' ? 'Sample run' : 'Not trained'}
              />
              <MetricStat
                label="Precision"
                value={selected.status === 'completed' ? `${(selected.precision * 100).toFixed(1)}%` : '—'}
              />
              <MetricStat
                label="Recall"
                value={selected.status === 'completed' ? `${(selected.recall * 100).toFixed(1)}%` : '—'}
              />
              <MetricStat
                label="F1 Score"
                value={selected.status === 'completed' ? `${(selected.f1Score * 100).toFixed(1)}%` : '—'}
              />
              <MetricStat
                label="ROC AUC"
                value={selected.status === 'completed' ? selected.rocAuc.toFixed(2) : '—'}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Loss Curve */}
            <div className="nr-panel xl:col-span-2 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-[var(--nr-fg)] mb-4">
                Training vs validation loss
              </h2>
              {selected.lossCurve.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={selected.lossCurve}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--nr-border)" />
                      <XAxis dataKey="epoch" tick={{ fontSize: 11, fill: 'var(--nr-fg-muted)' }} />
                      <YAxis tick={{ fontSize: 11, fill: 'var(--nr-fg-muted)' }} />
                      <Tooltip
                        contentStyle={{
                          background: 'var(--nr-surface-elevated)',
                          borderColor: 'var(--nr-border-strong)',
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Line type="monotone" dataKey="trainLoss" name="Train loss" stroke="#2563eb" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="valLoss" name="Validation loss" stroke="#d97706" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-xs text-[var(--nr-fg-muted)] border border-dashed border-[var(--nr-border)] rounded-lg">
                  Draft configuration saved. Connect a backend training cluster to generate loss curves.
                </div>
              )}
            </div>

            {/* Confusion Matrix */}
            <div className="nr-panel rounded-xl p-5 flex flex-col">
              <h2 className="text-sm font-semibold text-[var(--nr-fg)] mb-4">Confusion matrix</h2>
              {selected.status === 'completed' ? (
                <div className="grid grid-cols-2 gap-2.5 flex-1">
                  <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 p-4 flex flex-col justify-center items-center">
                    <span className="text-xs text-[var(--nr-fg-muted)]">True Positive</span>
                    <span className="text-2xl font-semibold tabular-nums mt-1">{selected.confusionMatrix.tp}</span>
                  </div>
                  <div className="rounded-lg bg-amber-500/15 border border-amber-500/30 p-4 flex flex-col justify-center items-center">
                    <span className="text-xs text-[var(--nr-fg-muted)]">False Positive</span>
                    <span className="text-2xl font-semibold tabular-nums mt-1">{selected.confusionMatrix.fp}</span>
                  </div>
                  <div className="rounded-lg bg-red-500/15 border border-red-500/30 p-4 flex flex-col justify-center items-center">
                    <span className="text-xs text-[var(--nr-fg-muted)]">False Negative</span>
                    <span className="text-2xl font-semibold tabular-nums mt-1">{selected.confusionMatrix.fn}</span>
                  </div>
                  <div className="rounded-lg bg-blue-500/15 border border-blue-500/30 p-4 flex flex-col justify-center items-center">
                    <span className="text-xs text-[var(--nr-fg-muted)]">True Negative</span>
                    <span className="text-2xl font-semibold tabular-nums mt-1">{selected.confusionMatrix.tn}</span>
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center text-xs text-[var(--nr-fg-muted)] border border-dashed border-[var(--nr-border)] rounded-lg">
                  Pending evaluation run
                </div>
              )}
            </div>
          </div>

          {/* Comparison Bar Chart */}
          <div className="nr-panel rounded-xl p-5">
            <h2 className="text-sm font-semibold text-[var(--nr-fg)] mb-4">
              Completed experiment comparison (%)
            </h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--nr-border)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--nr-fg-muted)' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--nr-fg-muted)' }} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--nr-surface-elevated)',
                      borderColor: 'var(--nr-border-strong)',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Accuracy" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Precision" fill="#0284c7" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Recall" fill="#16a34a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="F1" fill="#d97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      {/* Datasets Table */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--nr-fg)]">Datasets</h2>
        <div className="nr-panel rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] text-xs font-medium text-[var(--nr-fg-muted)]">
                <th className="py-2.5 px-4">Name</th>
                <th className="py-2.5 px-4 text-right">Rows</th>
                <th className="py-2.5 px-4 text-right">Columns</th>
                <th className="py-2.5 px-4 text-right">Size</th>
                <th className="py-2.5 px-4">Target</th>
                <th className="py-2.5 px-4 text-right">Missing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--nr-border)] text-xs">
              {datasets.map((ds) => (
                <tr key={ds.id}>
                  <td className="py-3 px-4 font-mono font-medium text-[var(--nr-fg)]">{ds.name}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{ds.rows.toLocaleString()}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{ds.columns}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{ds.sizeMb} MB</td>
                  <td className="py-3 px-4 font-mono text-[var(--nr-fg-secondary)]">{ds.targetColumn}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{ds.missingRate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Draft new ML experiment">
        <form onSubmit={handleSubmit(onCreate)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="exp-name" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
              Experiment name
            </label>
            <input
              id="exp-name"
              {...register('name')}
              placeholder="e.g., CodeBERT Embedding Reranker v2"
              className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
            />
            {errors.name && <p className="mt-1 text-xs text-[var(--nr-danger)]">{errors.name.message}</p>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="exp-model" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
                Model architecture
              </label>
              <input
                id="exp-model"
                {...register('modelName')}
                className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
              />
            </div>
            <div>
              <label htmlFor="exp-ds" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
                Dataset
              </label>
              <select
                id="exp-ds"
                {...register('datasetName')}
                className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm text-[var(--nr-fg)]"
              >
                {datasets.map((ds) => (
                  <option key={ds.id} value={ds.name}>
                    {ds.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="exp-epochs" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
                Epochs
              </label>
              <input
                id="exp-epochs"
                type="number"
                {...register('epochs')}
                className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm tabular-nums text-[var(--nr-fg)]"
              />
            </div>
            <div>
              <label htmlFor="exp-lr" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
                Learning rate
              </label>
              <input
                id="exp-lr"
                type="number"
                step="0.001"
                {...register('learningRate')}
                className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm tabular-nums text-[var(--nr-fg)]"
              />
            </div>
            <div>
              <label htmlFor="exp-bs" className="block text-xs font-medium text-[var(--nr-fg-secondary)] mb-1">
                Batch size
              </label>
              <input
                id="exp-bs"
                type="number"
                {...register('batchSize')}
                className="w-full rounded-lg border border-[var(--nr-border-strong)] bg-[var(--nr-bg)] px-3 py-2 text-sm tabular-nums text-[var(--nr-fg)]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save draft
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
