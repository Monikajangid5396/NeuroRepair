import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AppShell } from './components/layout/AppShell';
import { LoginPage, RegisterPage, ForgotPasswordPage } from './features/auth/AuthPages';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { AssistantPage } from './features/assistant/AssistantPage';
import { EngineeringPage } from './features/engineering/EngineeringPage';
import { BugRepairListPage } from './features/bug-repair/BugRepairListPage';
import { BugRepairDetailPage } from './features/bug-repair/BugRepairDetailPage';
import { ProjectsPage } from './features/projects/ProjectsPage';
import { RepositoriesPage } from './features/repositories/RepositoriesPage';
import { MlLabPage } from './features/ml-lab/MlLabPage';
import { ResearchPage } from './features/research/ResearchPage';
import { HistoryPage } from './features/history/HistoryPage';
import { IntegrationsPage } from './features/integrations/IntegrationsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { useUiStore } from './stores/uiStore';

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

  useEffect(() => {
    const root = document.documentElement;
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
  }, [theme]);

  return null;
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
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          {/* Main Application Shell Routes */}
          <Route
            path="/*"
            element={
              <AppShell>
                <Routes>
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/assistant" element={<AssistantPage />} />
                  <Route path="/engineering" element={<EngineeringPage />} />
                  <Route path="/bug-repair" element={<BugRepairListPage />} />
                  <Route path="/bug-repair/:taskId" element={<BugRepairDetailPage />} />
                  <Route path="/projects" element={<ProjectsPage />} />
                  <Route path="/repositories" element={<RepositoriesPage />} />
                  <Route path="/ml-lab" element={<MlLabPage />} />
                  <Route path="/research" element={<ResearchPage />} />
                  <Route path="/history" element={<HistoryPage />} />
                  <Route path="/integrations" element={<IntegrationsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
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
