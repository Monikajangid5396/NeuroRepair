import type { NumericClaimCheck } from './reasoning';

export type ThemeMode = 'dark' | 'light' | 'system';

export type RepairTaskStatus =
  | 'QUEUED'
  | 'VALIDATING'
  | 'INGESTING'
  | 'ANALYZING'
  | 'LOCALIZING'
  | 'PLANNING'
  | 'GENERATING_PATCH'
  | 'OPTIMIZING_PATCH'
  | 'EXECUTING'
  | 'TESTING'
  | 'VERIFYING'
  | 'NEEDS_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export type StageState = 'pending' | 'active' | 'completed' | 'failed' | 'skipped';

export interface RepairStageRecord {
  id: number;
  key: string;
  label: string;
  state: StageState;
  startedAt?: string;
  completedAt?: string;
  durationSec?: number;
  logs: string[];
  error?: string;
  retries: number;
}

export interface FaultLocationCandidate {
  filePath: string;
  functionName: string;
  lineRange: string;
  rank: number;
  evidence: string;
  relatedSymbol: string;
  scoreLabel?: string; // Populated only when backed by an explicit backend metric
  relatedTests?: string[];
  recentCommit?: string;
}

export interface RootCauseAnalysis {
  detectedIssue: string;
  hypothesis: string;
  confirmedFacts: string[];
  affectedComponents: string[];
  potentialSideEffects: string[];
  limitations: string[];
}

export interface PatchProposal {
  filePath: string;
  language: string;
  explanation: string;
  originalCode: string;
  modifiedCode: string;
  optimizationNote: string;
  removedUnnecessaryChanges: string;
  originalChangedLines?: number;
  optimizedChangedLines?: number;
  filesModified: number;
  behavioralPreservation?: string;
}

export type VerificationStatus = 'passed' | 'failed' | 'skipped' | 'not_available' | 'inconclusive';

export interface VerificationCheck {
  id: string;
  category:
    | 'Syntax Validation'
    | 'Compilation'
    | 'Unit Tests'
    | 'Integration Tests'
    | 'Regression Tests'
    | 'Generated Tests'
    | 'Static Analysis'
    | 'Security Checks';
  status: VerificationStatus;
  summary: string;
  command?: string;
  durationMs?: number;
}

export interface RepoAnalysisSnapshot {
  languages: Array<{ name: string; sharePercent: number }>;
  totalFiles: number;
  parsedFiles: number;
  commitsAnalyzed: number;
  suspiciousFiles: string[];
  nodes: Array<{ id: string; label: string; group: 'core' | 'service' | 'util' | 'test'; x: number; y: number }>;
  edges: Array<{ from: string; to: string }>;
}

export interface SandboxExecutionInfo {
  environment: string;
  runtime: string;
  buildCommand: string;
  testCommand: string;
  status: 'idle' | 'passed' | 'failed' | 'not_executed';
  timeoutSec: number;
  resourceSummary: string;
  logs: string[];
  note: string;
}

export interface BugRepairTask {
  id: string;
  title: string;
  repositoryId: string;
  repositoryName: string;
  branch: string;
  description: string;
  errorMessage: string;
  stackTrace: string;
  relatedFile?: string;
  expectedBehavior: string;
  actualBehavior: string;
  reproductionSteps: string;
  failingTest?: string;
  attachments: Array<{ name: string; sizeBytes: number; type: string }>;
  status: RepairTaskStatus;
  dataSource: 'live_ai' | 'sample_record';
  createdAt: string;
  updatedAt: string;
  owner: string;
  stages: RepairStageRecord[];
  analysis: RepoAnalysisSnapshot;
  faultLocations: FaultLocationCandidate[];
  rootCause: RootCauseAnalysis;
  repairPlan: string[];
  patch: PatchProposal;
  sandbox: SandboxExecutionInfo;
  verification: VerificationCheck[];
  approval?: {
    decision: 'APPROVED' | 'REJECTED' | 'NEEDS_REVIEW';
    reviewer: string;
    note: string;
    decidedAt: string;
  };
}

export interface Organization {
  id: string;
  name: string;
  plan: string;
  membersCount: number;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl: string;
  organizationId: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  owner: string;
  repositoryName: string;
  status: 'active' | 'archived';
  activeTasks: number;
  members: string[];
  updatedAt: string;
  dataSource: 'sample_record' | 'user_created';
}

export interface RepositoryItem {
  id: string;
  name: string;
  provider: 'github' | 'gitlab' | 'zip_archive';
  connectionType: 'connected' | 'uploaded_archive';
  defaultBranch: string;
  branches: string[];
  language: string;
  filesCount: number;
  status: 'synced' | 'pending_auth' | 'disconnected';
  permissions: string;
  lastSyncedAt: string;
  url?: string;
}

export interface ChatAttachment {
  name: string;
  sizeBytes: number;
  contentPreview: string;
  category?: 'document' | 'archive' | 'dataset' | 'code' | 'image' | 'video' | 'audio' | 'other';
  mimeType?: string;
  previewUrl?: string;
  isLivePhoto?: boolean;
  durationSec?: number;
}

export type ChatMode = 'general' | 'repository';

export interface ChatMessage {
  numericClaimChecks?: NumericClaimCheck[];
  replyToMessageId?: string;
  repositoryEvidenceCited?: boolean;
  chatMode?: ChatMode;
  repositoryId?: string;
  repositoryName?: string;
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  feedback?: 'up' | 'down' | null;
  attachments?: ChatAttachment[];
  error?: string;
  model?: string;
}

export interface Conversation {
  id: string;
  title: string;
  archived: boolean;
  updatedAt: string;
  category: 'Engineering' | 'Research' | 'General' | 'Debugging';
  messages: ChatMessage[];
}

export interface RepoFileNode {
  path: string;
  name: string;
  type: 'file' | 'folder';
  language?: string;
  content?: string;
  originalContent?: string;
  children?: RepoFileNode[];
}

export interface MlExperiment {
  id: string;
  name: string;
  modelName: string;
  datasetName: string;
  status: 'completed' | 'queued' | 'draft';
  epochs: number;
  learningRate: number;
  batchSize: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  rocAuc: number;
  lossCurve: Array<{ epoch: number; trainLoss: number; valLoss: number }>;
  confusionMatrix: { tp: number; fp: number; fn: number; tn: number };
  createdAt: string;
  dataSource: 'sample_record' | 'user_draft';
}

export interface DatasetItem {
  id: string;
  name: string;
  rows: number;
  columns: number;
  sizeMb: number;
  missingRate: string;
  targetColumn: string;
  updatedAt: string;
}

export interface ResearchPaper {
  id: string;
  title: string;
  authors: string;
  year: number;
  venue: string;
  status: 'annotated' | 'unread' | 'in_review';
  abstract: string;
  sourceExcerpts: string[];
  aiSuggestions: string[];
  notes: string;
  citations: string[];
  linkedExperimentId?: string;
}

export interface IntegrationItem {
  id: string;
  name: string;
  category: 'Source Control' | 'Issue Tracking' | 'Communication' | 'Cloud Storage' | 'LLM Providers';
  description: string;
  status: 'not_connected' | 'available_server' | 'requires_oauth';
  setupSummary: string;
}

export interface TaskHistoryEntry {
  id: string;
  title: string;
  type: 'Bug Repair' | 'Repository Analysis' | 'AI Conversation' | 'ML Experiment' | 'Document Analysis';
  status: string;
  createdAt: string;
  completedAt?: string;
  durationLabel: string;
  owner: string;
  route: string;
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
}
