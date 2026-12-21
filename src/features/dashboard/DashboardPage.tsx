import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Plus,
  MessageSquare,
  Code2,
  ArrowRight,
  CheckCircle2,
  Circle,
  X,
  Wrench,
} from 'lucide-react';
import { Button, MetricStat, RepairStatusText, EmptyState, PermissionNotice } from '../../components/ui/Primitives';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { useUiStore } from '../../stores/uiStore';
import { SEED_ORGANIZATIONS } from '../../data/seedData';
import { computeStageProgress, isActiveStatus } from '../../utils/bugRepair';
import { fetchServerHealth } from '../../services/api';
import { queryKeys } from '../../lib/queryKeys';
import { hasPermission, requiredRoleLabel, ROLE_LABELS } from '../../lib/permissions';
import { formatLocaleNumber, t } from '../../lib/i18n';

const SAMPLE_THROUGHPUT = [
  { day: 'Mon', analyzed: 6, approved: 4 },
  { day: 'Tue', analyzed: 9, approved: 6 },
  { day: 'Wed', analyzed: 7, approved: 5 },
  { day: 'Thu', analyzed: 12, approved: 8 },
  { day: 'Fri', analyzed: 10, approved: 7 },
  { day: 'Sat', analyzed: 5, approved: 4 },
  { day: 'Sun', analyzed: 8, approved: 6 },
];

export function DashboardPage() {
  const navigate = useNavigate();
  const user = useWorkspaceStore((s) => s.user);
  const projects = useWorkspaceStore((s) => s.projects);
  const repositories = useWorkspaceStore((s) => s.repositories);
  const bugRepairs = useWorkspaceStore((s) => s.bugRepairs);
  const conversations = useWorkspaceStore((s) => s.conversations);
  const history = useWorkspaceStore((s) => s.history);

  const activeOrgId = useUiStore((s) => s.activeOrganizationId);
  const activeRole = useUiStore((s) => s.activeRole);
  const locale = useUiStore((s) => s.locale);
  const onboardingDismissed = useUiStore((s) => s.onboardingDismissed);
  const setOnboardingDismissed = useUiStore((s) => s.setOnboardingDismissed);

  const activeOrg = SEED_ORGANIZATIONS.find((o) => o.id === activeOrgId) ?? SEED_ORGANIZATIONS[0];
  const canCreateRepair = hasPermission(activeRole, 'repair:create');

  const { data: health } = useQuery({
    queryKey: queryKeys.serverHealth(),
    queryFn: ({ signal }) => fetchServerHealth(signal),
    staleTime: 60_000,
    retry: 1,
  });

  const activeRepairCount = bugRepairs.filter((tk) => isActiveStatus(tk.status)).length;
  const completedRepairCount = bugRepairs.filter((tk) => tk.status === 'COMPLETED' || tk.status === 'APPROVED').length;
  const pendingReviewCount = bugRepairs.filter((tk) => tk.status === 'NEEDS_REVIEW').length;

  const pendingTask = bugRepairs.find((tk) => tk.status === 'NEEDS_REVIEW');

  const quickActions = [
    {
      icon: MessageSquare,
      title: t(locale, 'dashboard.cardAssistantTitle'),
      desc: t(locale, 'dashboard.cardAssistantDesc'),
      cta: locale === 'hi' ? 'चैट खोलें' : 'Open chat',
      to: '/assistant',
    },
    {
      icon: Code2,
      title: t(locale, 'dashboard.cardEditorTitle'),
      desc: t(locale, 'dashboard.cardEditorDesc'),
      cta: locale === 'hi' ? 'कोड देखें' : 'Open editor',
      to: '/engineering',
    },
    {
      icon: Wrench,
      title: t(locale, 'dashboard.cardRepairTitle'),
      desc: t(locale, 'dashboard.cardRepairDesc'),
      cta: pendingTask ? `${pendingTask.id}` : locale === 'hi' ? 'बग देखें' : 'View queue',
      to: pendingTask ? `/bug-repair/${pendingTask.id}` : '/bug-repair',
    },
  ];

  const onboardingSteps = [
    {
      label: locale === 'hi' ? 'रिपॉज़िटरी जोड़ें' : 'Connect or register a repository',
      done: repositories.length > 0,
      to: '/repositories?new=1',
    },
    {
      label: locale === 'hi' ? 'AI सहायक से सवाल पूछें' : 'Ask the AI assistant a question',
      done: conversations.some((c) => c.messages.length > 0),
      to: '/assistant',
    },
    {
      label: locale === 'hi' ? 'बग फ़िक्स का diff देखें' : 'Compare a fix in the diff viewer',
      done: bugRepairs.some((b) => b.status === 'NEEDS_REVIEW' || b.status === 'APPROVED'),
      to: '/bug-repair/NR-1042',
    },
    {
      label: locale === 'hi' ? 'मंज़ूरी या अस्वीकृति दर्ज करें' : 'Approve or reject a suggested fix',
      done: bugRepairs.some((b) => Boolean(b.approval)),
      to: '/bug-repair/NR-1042',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Friendly Executive Header */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[var(--nr-border)]">
        <div>
          <div className="text-xs text-[var(--nr-fg-muted)] flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-[var(--nr-fg-secondary)]">{activeOrg.name}</span>
            <span aria-hidden="true">·</span>
            <span>{ROLE_LABELS[activeRole]}</span>
            {health?.geminiConfigured && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--nr-success)]">
                  {locale === 'hi' ? 'लाइव AI तैयार' : 'Live AI ready'}
                </span>
              </>
            )}
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--nr-fg)]">
            {locale === 'hi'
              ? `नमस्ते, ${user.name.split(' ')[0]}`
              : `Welcome back, ${user.name.split(' ')[0]}`}
          </h1>
          <p className="mt-1 text-[13px] text-[var(--nr-fg-muted)]">{t(locale, 'dashboard.subtitle')}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="secondary" onClick={() => navigate('/assistant')}>
            <MessageSquare className="w-3.5 h-3.5" />
            {t(locale, 'action.openAssistant')}
          </Button>
          <Button
            variant="primary"
            disabled={!canCreateRepair}
            title={!canCreateRepair ? `Requires ${requiredRoleLabel('repair:create')}` : undefined}
            onClick={() => navigate('/bug-repair?new=1')}
          >
            <Plus className="w-3.5 h-3.5" />
            {t(locale, 'action.startRepair')}
          </Button>
        </div>
      </section>

      {!canCreateRepair && (
        <PermissionNotice
          actionLabel="Creating bug repairs"
          requiredRole={requiredRoleLabel('repair:create')}
        />
      )}

      {/* Start Here — 3 Simple Action Cards */}
      <section aria-label="Quick start actions" className="space-y-2.5">
        <div className="text-xs font-medium text-[var(--nr-fg-muted)]">
          {t(locale, 'dashboard.startHere')}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {quickActions.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to + card.title}
                to={card.to}
                className="group rounded-[10px] nr-panel p-4 hover:border-[var(--nr-border-strong)] hover:bg-[var(--nr-surface-hover)] transition-colors flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[var(--nr-fg)]">
                      <Icon className="w-4 h-4 text-[var(--nr-fg-muted)] group-hover:text-[var(--nr-fg)] transition-colors" />
                      {card.title}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--nr-fg-muted)] group-hover:translate-x-0.5 transition-transform" />
                  </div>
                  <p className="text-xs text-[var(--nr-fg-muted)] leading-relaxed">{card.desc}</p>
                </div>
                <span className="text-[11px] font-medium text-[var(--nr-fg-secondary)] group-hover:text-[var(--nr-fg)]">
                  {card.cta} →
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Compact Metric Strip */}
      <section aria-label="Workspace overview" className="rounded-[10px] nr-panel overflow-hidden">
        <div className="grid grid-cols-2 md:grid-cols-5 divide-y md:divide-y-0 divide-[var(--nr-border)] [&>*:last-child]:col-span-2 md:[&>*:last-child]:col-span-1 [&>*:last-child]:border-r-0">
          <MetricStat
            label={t(locale, 'dashboard.metricProjects')}
            value={formatLocaleNumber(locale, projects.length)}
            hint={t(locale, 'dashboard.metricProjectsHint')}
          />
          <MetricStat
            label={t(locale, 'dashboard.metricRepos')}
            value={formatLocaleNumber(locale, repositories.length)}
            hint={t(locale, 'dashboard.metricReposHint')}
          />
          <MetricStat
            label={t(locale, 'dashboard.metricActive')}
            value={formatLocaleNumber(locale, activeRepairCount)}
            hint={t(locale, 'dashboard.metricActiveHint')}
          />
          <MetricStat
            label={t(locale, 'dashboard.metricApproved')}
            value={formatLocaleNumber(locale, completedRepairCount)}
            hint={t(locale, 'dashboard.metricApprovedHint')}
          />
          <MetricStat
            label={t(locale, 'dashboard.metricReview')}
            value={formatLocaleNumber(locale, pendingReviewCount)}
            hint={t(locale, 'dashboard.metricReviewHint')}
          />
        </div>
      </section>

      {/* Insights Row: Weekly Chart + Pending Review / Checklist */}
      <div className={`grid grid-cols-1 gap-5 ${onboardingDismissed && !pendingTask ? '' : 'xl:grid-cols-3'}`}>
        <section className={`rounded-[10px] nr-panel p-5 ${onboardingDismissed && !pendingTask ? '' : 'xl:col-span-2'}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[13px] font-semibold text-[var(--nr-fg)]">
                {t(locale, 'dashboard.velocityTitle')}
              </h2>
              <p className="text-[11px] text-[var(--nr-fg-muted)]">{t(locale, 'dashboard.velocitySub')}</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[var(--nr-fg-muted)] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-blue-500" />
                {locale === 'hi' ? 'विश्लेषित' : 'Analyzed'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-emerald-500" />
                {locale === 'hi' ? 'स्वीकृत' : 'Approved'}
              </span>
            </div>
          </div>

          <div className="h-[196px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={SAMPLE_THROUGHPUT} margin={{ top: 4, right: 6, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="nrAnalyzedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="nrApprovedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--nr-border)" vertical={false} />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: 'var(--nr-fg-muted)' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: 'var(--nr-fg-muted)' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--nr-surface-elevated)',
                    borderColor: 'var(--nr-border-strong)',
                    borderRadius: 8,
                    fontSize: 12,
                    color: 'var(--nr-fg)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="analyzed"
                  name={locale === 'hi' ? 'विश्लेषित' : 'Analyzed'}
                  stroke="#3b82f6"
                  strokeWidth={1.75}
                  fill="url(#nrAnalyzedGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="approved"
                  name={locale === 'hi' ? 'स्वीकृत' : 'Approved'}
                  stroke="#22c55e"
                  strokeWidth={1.75}
                  fill="url(#nrApprovedGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {pendingTask ? (
          <section className="rounded-[10px] nr-panel p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[13px] font-semibold text-[var(--nr-fg)]">
                  {t(locale, 'dashboard.pendingTitle')}
                </h2>
                <span className="text-[11px] font-mono text-[var(--nr-fg-muted)]">{pendingTask.id}</span>
              </div>
              <p className="text-xs text-[var(--nr-fg-muted)] leading-relaxed">
                {t(locale, 'dashboard.pendingSub')}
              </p>
              <div className="rounded-[8px] border border-[var(--nr-border)] bg-[var(--nr-bg)] p-3 space-y-1.5">
                <div className="text-xs font-medium text-[var(--nr-fg)] leading-snug">
                  {pendingTask.title}
                </div>
                <div className="text-[11px] text-[var(--nr-fg-muted)] font-mono truncate">
                  {pendingTask.patch.filePath}
                </div>
                <div className="pt-1">
                  <RepairStatusText status={pendingTask.status} />
                </div>
              </div>
            </div>
            <Button
              variant="primary"
              className="w-full"
              onClick={() => navigate(`/bug-repair/${pendingTask.id}`)}
            >
              {t(locale, 'dashboard.reviewNow')}
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </section>
        ) : (
          !onboardingDismissed && (
            <section className="rounded-[10px] nr-panel p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-[13px] font-semibold text-[var(--nr-fg)]">
                    {t(locale, 'dashboard.onboardingTitle')}
                  </h2>
                  <p className="text-[11px] text-[var(--nr-fg-muted)] mt-0.5 tabular-nums">
                    {onboardingSteps.filter((s) => s.done).length} / {onboardingSteps.length} completed
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOnboardingDismissed(true)}
                  aria-label="Dismiss checklist"
                  className="p-1 rounded-md text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 flex-1">
                {onboardingSteps.map((step) => (
                  <Link
                    key={step.label}
                    to={step.to}
                    className="flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-[7px] hover:bg-[var(--nr-surface-hover)] transition-colors text-xs"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {step.done ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--nr-success)] shrink-0" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-[var(--nr-fg-muted)] shrink-0" />
                      )}
                      <span className={`truncate ${step.done ? 'text-[var(--nr-fg-muted)] line-through' : 'text-[var(--nr-fg)]'}`}>
                        {step.label}
                      </span>
                    </span>
                    <ArrowRight className="w-3 h-3 text-[var(--nr-fg-muted)] shrink-0" />
                  </Link>
                ))}
              </div>
            </section>
          )
        )}
      </div>

      {/* Main Data Grid: Repair Queue + Activity Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <section className="xl:col-span-2 flex flex-col">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-[13px] font-semibold text-[var(--nr-fg)]">{t(locale, 'dashboard.queueTitle')}</h2>
            <Link
              to="/bug-repair"
              className="inline-flex items-center gap-1 text-xs text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]"
            >
              {locale === 'hi' ? 'सभी देखें' : 'View all'}
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {bugRepairs.length === 0 ? (
            <EmptyState
              icon={Wrench}
              title="No repair tasks yet"
              description="Submit a bug report to find the cause, compare code changes, and review minimal fixes."
            />
          ) : (
            <div className="rounded-[10px] nr-panel overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--nr-border)] text-[11px] font-medium text-[var(--nr-fg-muted)] bg-[var(--nr-bg-subtle)]">
                    <th className="py-2 px-4">{locale === 'hi' ? 'बग' : 'Bug'}</th>
                    <th className="py-2 px-3">{locale === 'hi' ? 'स्थिति' : 'Status'}</th>
                    <th className="py-2 px-3">{locale === 'hi' ? 'प्रगति' : 'Progress'}</th>
                    <th className="py-2 px-4 text-right">{locale === 'hi' ? 'कार्रवाई' : 'Next step'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--nr-border)] text-[13px]">
                  {bugRepairs.slice(0, 6).map((task) => {
                    const progress = computeStageProgress(task.stages);
                    const needsReview = task.status === 'NEEDS_REVIEW';
                    return (
                      <tr key={task.id} className="hover:bg-[var(--nr-surface-hover)] transition-colors">
                        <td className="py-2.5 px-4 max-w-[290px]">
                          <Link
                            to={`/bug-repair/${task.id}`}
                            className="font-medium text-[var(--nr-fg)] hover:text-[var(--nr-accent)] block truncate"
                          >
                            {task.title}
                          </Link>
                          <div className="mt-0.5 text-[11px] text-[var(--nr-fg-muted)] flex flex-wrap items-center gap-1.5">
                            <span className="font-mono">{task.id}</span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{task.repositoryName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatDistanceToNow(new Date(task.updatedAt), { addSuffix: true })}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <RepairStatusText status={task.status} />
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1 rounded-full bg-[var(--nr-bg-subtle)] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[var(--nr-fg)]"
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                            <span className="text-[11px] text-[var(--nr-fg-muted)] tabular-nums">{progress}%</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <Link
                            to={`/bug-repair/${task.id}`}
                            className={`text-xs font-medium whitespace-nowrap ${
                              needsReview
                                ? 'text-[var(--nr-fg)] underline underline-offset-4'
                                : 'text-[var(--nr-fg-secondary)] hover:text-[var(--nr-fg)]'
                            }`}
                          >
                            {needsReview
                              ? locale === 'hi'
                                ? 'फ़िक्स देखें'
                                : 'Review fix'
                              : locale === 'hi'
                                ? 'खोलें'
                                : 'Open'}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="flex flex-col">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-[13px] font-semibold text-[var(--nr-fg)]">{t(locale, 'dashboard.activityTitle')}</h2>
            <Link to="/history" className="text-xs text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)]">
              {locale === 'hi' ? 'इतिहास' : 'History'}
            </Link>
          </div>
          <div className="rounded-[10px] nr-panel divide-y divide-[var(--nr-border)]">
            {history.slice(0, 5).map((item) => (
              <Link
                key={`${item.id}-${item.createdAt}`}
                to={item.route}
                className="block px-4 py-2.5 hover:bg-[var(--nr-surface-hover)] transition-colors"
              >
                <div className="text-[13px] font-medium text-[var(--nr-fg)] truncate">{item.title}</div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--nr-fg-muted)]">
                  <span>{item.type}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.status}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
