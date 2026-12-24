import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AppNotification,
  BugRepairTask,
  ChatMessage,
  Conversation,
  DatasetItem,
  IntegrationItem,
  MlExperiment,
  ProjectItem,
  RepositoryItem,
  ResearchPaper,
  TaskHistoryEntry,
  UserProfile,
} from '../types/domain';
import {
  SEED_BUG_REPAIRS,
  SEED_CONVERSATIONS,
  SEED_DATASETS,
  SEED_EXPERIMENTS,
  SEED_HISTORY,
  SEED_INTEGRATIONS,
  SEED_NOTIFICATIONS,
  SEED_PAPERS,
  SEED_PROJECTS,
  SEED_REPOSITORIES,
  SEED_USER,
} from '../data/seedData';

interface WorkspaceState {
  user: UserProfile;
  authMode: 'demo_local' | 'unauthenticated';
  projects: ProjectItem[];
  repositories: RepositoryItem[];
  bugRepairs: BugRepairTask[];
  conversations: Conversation[];
  experiments: MlExperiment[];
  datasets: DatasetItem[];
  papers: ResearchPaper[];
  integrations: IntegrationItem[];
  history: TaskHistoryEntry[];
  notifications: AppNotification[];
  aiModelPreference: string;

  // Auth actions (clearly labeled local demo session)
  updateUserProfile: (patch: Partial<Pick<UserProfile, 'name' | 'email' | 'role'>>) => void;
  setDemoSignedIn: (email?: string, name?: string) => void;
  signOutDemo: () => void;

  // Projects
  addProject: (project: ProjectItem) => void;
  updateProject: (id: string, patch: Partial<ProjectItem>) => void;
  deleteProject: (id: string) => void;

  // Repositories
  addRepository: (repo: RepositoryItem) => void;
  disconnectRepository: (id: string) => void;

  // Bug repairs
  addBugRepair: (task: BugRepairTask) => void;
  updateBugRepair: (id: string, patch: Partial<BugRepairTask>) => void;
  decideRepairApproval: (
    id: string,
    decision: 'APPROVED' | 'REJECTED' | 'NEEDS_REVIEW',
    note: string,
  ) => void;

  // Conversations
  createConversation: (title?: string, category?: Conversation['category']) => string;
  renameConversation: (id: string, title: string) => void;
  deleteConversation: (id: string) => void;
  toggleArchiveConversation: (id: string) => void;
  appendMessage: (conversationId: string, message: ChatMessage) => void;
  updateMessage: (conversationId: string, messageId: string, patch: Partial<ChatMessage>) => void;

  // ML Lab
  addExperiment: (exp: MlExperiment) => void;
  addDataset: (ds: DatasetItem) => void;

  // Research
  addPaper: (paper: ResearchPaper) => void;
  updatePaperNotes: (id: string, notes: string) => void;

  // Notifications & Preferences
  markAllNotificationsRead: () => void;
  setAiModelPreference: (model: string) => void;
  resetSampleData: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      user: SEED_USER,
      authMode: 'demo_local',
      projects: SEED_PROJECTS,
      repositories: SEED_REPOSITORIES,
      bugRepairs: SEED_BUG_REPAIRS,
      conversations: SEED_CONVERSATIONS,
      experiments: SEED_EXPERIMENTS,
      datasets: SEED_DATASETS,
      papers: SEED_PAPERS,
      integrations: SEED_INTEGRATIONS,
      history: SEED_HISTORY,
      notifications: SEED_NOTIFICATIONS,
      aiModelPreference: 'gemini-helium',

      updateUserProfile: (patch) => set((s) => ({ user: { ...s.user, ...patch } })),
      setDemoSignedIn: (email, name) =>
        set((s) => ({
          authMode: 'demo_local',
          user: {
            ...s.user,
            email: email || s.user.email,
            name: name || s.user.name,
          },
        })),
      signOutDemo: () => set({ authMode: 'unauthenticated' }),

      addProject: (project) =>
        set((s) => ({
          projects: [project, ...s.projects],
          history: [
            {
              id: project.id,
              title: `Created project: ${project.name}`,
              type: 'Repository Analysis',
              status: 'Active',
              createdAt: project.updatedAt,
              durationLabel: '—',
              owner: project.owner,
              route: '/projects',
            },
            ...s.history,
          ],
        })),
      updateProject: (id, patch) =>
        set((s) => ({
          projects: s.projects.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p)),
        })),
      deleteProject: (id) =>
        set((s) => ({
          projects: s.projects.filter((p) => p.id !== id),
        })),

      addRepository: (repo) =>
        set((s) => ({
          repositories: [repo, ...s.repositories],
        })),
      disconnectRepository: (id) =>
        set((s) => ({
          repositories: s.repositories.map((r) => (r.id === id ? { ...r, status: 'disconnected' } : r)),
        })),

      addBugRepair: (task) =>
        set((s) => ({
          bugRepairs: [task, ...s.bugRepairs],
          history: [
            {
              id: task.id,
              title: task.title,
              type: 'Bug Repair',
              status: task.status === 'NEEDS_REVIEW' ? 'Needs review' : task.status,
              createdAt: task.createdAt,
              durationLabel: task.dataSource === 'live_ai' ? 'Live AI' : '—',
              owner: task.owner,
              route: `/bug-repair/${task.id}`,
            },
            ...s.history,
          ],
          notifications: [
            {
              id: `notif-${Date.now()}`,
              title: 'New bug repair created',
              detail: `${task.id} (${task.repositoryName}) is ready for inspection.`,
              time: 'Just now',
              read: false,
            },
            ...s.notifications,
          ],
        })),
      updateBugRepair: (id, patch) =>
        set((s) => ({
          bugRepairs: s.bugRepairs.map((t) =>
            t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t,
          ),
        })),
      decideRepairApproval: (id, decision, note) => {
        const now = new Date().toISOString();
        const reviewer = get().user.name;
        set((s) => ({
          bugRepairs: s.bugRepairs.map((t) =>
            t.id === id
              ? {
                  ...t,
                  status: decision,
                  updatedAt: now,
                  stages: t.stages.map((st) =>
                    st.id === 17
                      ? {
                          ...st,
                          state: decision === 'REJECTED' ? 'failed' : decision === 'APPROVED' ? 'completed' : 'active',
                          completedAt: now,
                          logs: [...st.logs, `Decision: ${decision} by ${reviewer}. ${note}`],
                        }
                      : st,
                  ),
                  approval: { decision, reviewer, note, decidedAt: now },
                }
              : t,
          ),
          history: s.history.map((h) =>
            h.id === id
              ? { ...h, status: decision === 'APPROVED' ? 'Approved' : decision === 'REJECTED' ? 'Rejected' : 'Needs review', completedAt: now }
              : h,
          ),
          notifications: [
            {
              id: `notif-${Date.now()}`,
              title: `Repair ${decision.toLowerCase()}`,
              detail: `${id} marked ${decision} by ${reviewer}.`,
              time: 'Just now',
              read: false,
            },
            ...s.notifications,
          ],
        }));
      },

      createConversation: (title = 'New conversation', category = 'Engineering') => {
        const id = `conv-${Date.now()}`;
        const conv: Conversation = {
          id,
          title,
          archived: false,
          updatedAt: new Date().toISOString(),
          category,
          messages: [],
        };
        set((s) => ({ conversations: [conv, ...s.conversations] }));
        return id;
      },
      renameConversation: (id, title) =>
        set((s) => ({
          conversations: s.conversations.map((c) => (c.id === id ? { ...c, title, updatedAt: new Date().toISOString() } : c)),
        })),
      deleteConversation: (id) =>
        set((s) => ({ conversations: s.conversations.filter((c) => c.id !== id) })),
      toggleArchiveConversation: (id) =>
        set((s) => ({
          conversations: s.conversations.map((c) => (c.id === id ? { ...c, archived: !c.archived } : c)),
        })),
      appendMessage: (conversationId, message) =>
        set((s) => ({
          conversations: s.conversations.map((c) => {
            if (c.id !== conversationId) return c;
            const shouldAutoTitle = c.messages.length === 0 && message.role === 'user';
            const nextTitle = shouldAutoTitle
              ? message.content.trim().slice(0, 48) + (message.content.length > 48 ? '...' : '')
              : c.title;
            return {
              ...c,
              title: nextTitle,
              updatedAt: new Date().toISOString(),
              messages: [...c.messages, message],
            };
          }),
        })),
      updateMessage: (conversationId, messageId, patch) =>
        set((s) => ({
          conversations: s.conversations.map((c) => {
            if (c.id !== conversationId) return c;
            return {
              ...c,
              updatedAt: new Date().toISOString(),
              messages: c.messages.map((m) => (m.id === messageId ? { ...m, ...patch } : m)),
            };
          }),
        })),

      addExperiment: (exp) =>
        set((s) => ({
          experiments: [exp, ...s.experiments],
          history: [
            {
              id: exp.id,
              title: exp.name,
              type: 'ML Experiment',
              status: exp.status === 'draft' ? 'Draft' : exp.status,
              createdAt: exp.createdAt,
              durationLabel: '—',
              owner: s.user.name,
              route: '/ml-lab',
            },
            ...s.history,
          ],
        })),
      addDataset: (ds) => set((s) => ({ datasets: [ds, ...s.datasets] })),

      addPaper: (paper) =>
        set((s) => ({
          papers: [paper, ...s.papers],
          history: [
            {
              id: paper.id,
              title: paper.title,
              type: 'Document Analysis',
              status: 'Unread',
              createdAt: new Date().toISOString(),
              durationLabel: '—',
              owner: s.user.name,
              route: '/research',
            },
            ...s.history,
          ],
        })),
      updatePaperNotes: (id, notes) =>
        set((s) => ({
          papers: s.papers.map((p) => (p.id === id ? { ...p, notes, status: 'annotated' } : p)),
        })),

      markAllNotificationsRead: () =>
        set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
      setAiModelPreference: (aiModelPreference) => set({ aiModelPreference }),
      resetSampleData: () =>
        set({
          projects: SEED_PROJECTS,
          repositories: SEED_REPOSITORIES,
          bugRepairs: SEED_BUG_REPAIRS,
          conversations: SEED_CONVERSATIONS,
          experiments: SEED_EXPERIMENTS,
          datasets: SEED_DATASETS,
          papers: SEED_PAPERS,
          integrations: SEED_INTEGRATIONS,
          history: SEED_HISTORY,
          notifications: SEED_NOTIFICATIONS,
        }),
    }),
    {
      name: 'neurorepair-workspace-v1',
      partialize: (state) => ({
        ...state,
        conversations: state.conversations.map((conv) => ({
          ...conv,
          messages: conv.messages.map((msg) =>
            msg.attachments?.some((att) => att.previewUrl)
              ? {
                  ...msg,
                  attachments: msg.attachments.map(({ previewUrl: _omit, ...rest }) => rest),
                }
              : msg,
          ),
        })),
      }),
    },
  ),
);
