/**
 * Provisional REST & SSE integration contracts for the future Python FastAPI backend.
 * None of these endpoints are implemented as a production backend in this frontend-only phase.
 * Switch between Mock Mode and Real API Mode via VITE_USE_MOCK_API and VITE_API_BASE_URL.
 */

export const API_ENDPOINTS = {
  auth: '/api/v1/auth',
  users: '/api/v1/users',
  conversations: '/api/v1/conversations',
  messages: '/api/v1/messages',
  files: '/api/v1/files',
  projects: '/api/v1/projects',
  repositories: '/api/v1/repositories',
  jobs: '/api/v1/jobs',
  repairs: '/api/v1/repairs',
  patches: '/api/v1/patches',
  approvals: '/api/v1/approvals',
  artifacts: '/api/v1/artifacts',
  datasets: '/api/v1/datasets',
  experiments: '/api/v1/experiments',
  models: '/api/v1/models',
  research: '/api/v1/research',
  privacy: '/api/v1/privacy',
  integrations: '/api/v1/integrations',
} as const;

export type ApiMode = 'mock' | 'live';

export type WorkspacePanelKind =
  | 'none'
  | 'document'
  | 'zip-repair'
  | 'repository'
  | 'app-builder'
  | 'ml-workspace'
  | 'research'
  | 'tasks';

export type BackgroundJobState =
  | 'pending'
  | 'queued'
  | 'running'
  | 'waiting_for_input'
  | 'waiting_for_approval'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'partially_completed';

export interface BackgroundJob {
  id: string;
  title: string;
  kind:
    | 'document_processing'
    | 'repository_indexing'
    | 'zip_analysis'
    | 'bug_repair'
    | 'test_execution'
    | 'app_generation'
    | 'model_training'
    | 'research_retrieval'
    | 'artifact_generation';
  state: BackgroundJobState;
  stageLabel: string;
  createdAt: string;
  updatedAt: string;
  canCancel: boolean;
  canRetry: boolean;
  errorMessage?: string;
}

export interface UploadLimitsContract {
  maxFileSizeBytes: number;
  maxZipSizeBytes: number;
  maxVideoSizeBytes?: number;
  maxAttachmentsPerMessage: number;
  allowedExtensions: string[];
  source: 'mock_config' | 'backend';
}

export interface ApprovalRequestContract {
  id: string;
  actionTitle: string;
  actionType:
    | 'apply_patch'
    | 'modify_remote_repo'
    | 'create_pr'
    | 'execute_code'
    | 'start_training'
    | 'deploy_app'
    | 'connect_external'
    | 'share_external_data'
    | 'delete_resource'
    | 'paid_cloud_resource';
  reason: string;
  affectedResources: string[];
  sharedInformation?: string;
  consequences: string[];
  estimatedCost?: string;
  reversible: boolean;
  versionId: string;
  status: 'pending' | 'approved' | 'rejected' | 'changes_requested';
  createdAt: string;
  decidedAt?: string;
  decisionNote?: string;
}

export interface ArtifactContract {
  id: string;
  name: string;
  type:
    | 'repaired_zip'
    | 'generated_app_zip'
    | 'report'
    | 'document'
    | 'code_patch'
    | 'trained_model'
    | 'chart'
    | 'experiment_result';
  version: string;
  status: 'ready' | 'processing' | 'failed';
  createdAt: string;
  sizeLabel: string;
  projectId?: string;
  downloadUrl?: string;
  isMock: boolean;
}

export interface PrivacyPreferencesContract {
  dataProcessingMode: 'standard' | 'strict_minimal';
  retentionDays: 0 | 30 | 90 | 365;
  memoryEnabled: boolean;
  shareForModelImprovement: boolean; // MUST default to false (opt-in only)
  allowExternalAiProviders: boolean; // MUST default to false (explicit consent)
  temporaryConversationDefault: boolean;
}

export interface ActiveSessionContract {
  id: string;
  device: string;
  locationLabel: string;
  lastActiveAt: string;
  current: boolean;
}

export interface NormalizedApiError {
  status: number;
  code: string;
  userMessage: string;
  technicalDetail?: string;
  requestId?: string;
  retryable: boolean;
}

export interface StreamEventContract {
  type: 'status' | 'delta' | 'workspace' | 'done' | 'error';
  text?: string;
  statusText?: string;
  workspaceKind?: WorkspacePanelKind;
  error?: NormalizedApiError;
}
