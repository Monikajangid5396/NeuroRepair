import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AppShell } from './components/layout/AppShell';
import {
  LoginPage,
  RegisterPage,
  ForgotPasswordPage,
  VerifyEmailPage,
  ResetPasswordPage,
} from './features/auth/AuthPages';
import { ChatHomePage } from './features/chat/ChatHomePage';
import { ProjectsPage } from './features/projects/ProjectsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { useUiStore } from './stores/uiStore';
import { isRtlLocale } from './lib/languageDetect';
import {
  NotFoundPage,
  ServiceUnavailablePage,
  SessionExpiredPage,
  UnauthorizedPage,
} from './components/feedback/StatusPages';

// Lazy-load specialized deep-link engineering routes so initial chat bundle stays light
const BugRepairListPage = lazy(() =>
  import('./features/bug-repair/BugRepairListPage').then((m) => ({ default: m.BugRepairListPage })),
);
const BugRepairDetailPage = lazy(() =>
  import('./features/bug-repair/BugRepairDetailPage').then((m) => ({ default: m.BugRepairDetailPage })),
);
const EngineeringPage = lazy(() =>
  import('./features/engineering/EngineeringPage').then((m) => ({ default: m.EngineeringPage })),
);
const MlLabPage = lazy(() =>
  import('./features/ml-lab/MlLabPage').then((m) => ({ default: m.MlLabPage })),
);
const ResearchPage = lazy(() =>
  import('./features/research/ResearchPage').then((m) => ({ default: m.ResearchPage })),
);
const RepositoriesPage = lazy(() =>
  import('./features/repositories/RepositoriesPage').then((m) => ({ default: m.RepositoriesPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function ThemeSync() {
  const theme = useUiStore((s) => s.theme);
  const locale = useUiStore((s) => s.locale);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = locale;
    root.dir = isRtlLocale(locale) ? 'rtl' : 'ltr';
    const apply = (isDark: boolean) => {
      root.classList.toggle('dark', isDark);
    };

    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      apply(mq.matches);
      const handler = (e: MediaQueryListEvent) => apply(e.matches);
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }

    apply(theme === 'dark');
  }, [theme, locale]);

  return null;
}

function RouteFallback() {
  return (
    <div className="py-12 flex items-center justify-center text-xs text-[var(--nr-fg-muted)]">
      Loading workspace...
    </div>
  );
}

export default function App() {
  const theme = useUiStore((s) => s.theme);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSync />
      <BrowserRouter>
        <Routes>
          {/* Standalone Auth Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Main Application Shell */}
          <Route
            path="/*"
            element={
              <AppShell>
                <Suspense fallback={<RouteFallback />}>
                  <Routes>
                    <Route path="/" element={<ChatHomePage />} />
                    <Route path="/chat" element={<ChatHomePage />} />
                    <Route path="/assistant" element={<ChatHomePage />} />
                    <Route path="/projects" element={<ProjectsPage />} />
                    <Route path="/settings" element={<SettingsPage />} />

                    {/* Lazy-loaded contextual deep-link workspaces */}
                    <Route path="/bug-repair" element={<BugRepairListPage />} />
                    <Route path="/bug-repair/:taskId" element={<BugRepairDetailPage />} />
                    <Route path="/engineering" element={<EngineeringPage />} />
                    <Route path="/repositories" element={<RepositoriesPage />} />
                    <Route path="/ml-lab" element={<MlLabPage />} />
                    <Route path="/research" element={<ResearchPage />} />
                    <Route path="/unauthorized" element={<UnauthorizedPage />} />
                    <Route path="/session-expired" element={<SessionExpiredPage />} />
                    <Route path="/unavailable" element={<ServiceUnavailablePage />} />

                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
              </AppShell>
            }
          />
        </Routes>
      </BrowserRouter>
      <Toaster
        position="bottom-right"
        theme={theme === 'system' ? 'system' : theme}
        richColors
        closeButton
      />
    </QueryClientProvider>
  );
}
