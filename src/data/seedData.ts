import type {
  AppNotification,
  BugRepairTask,
  Conversation,
  DatasetItem,
  IntegrationItem,
  MlExperiment,
  Organization,
  ProjectItem,
  RepoFileNode,
  RepositoryItem,
  ResearchPaper,
  TaskHistoryEntry,
  UserProfile,
} from '../types/domain';
import { buildStagesUpTo } from '../constants/repairStatus';

export const DEFAULT_AVATAR_URL = '/src/assets/images/avatar_engineer_1797860284264.jpg';

export const SEED_ORGANIZATIONS: Organization[] = [
  { id: 'org-acme-rd', name: 'Acme Systems R&D', plan: 'Enterprise Evaluation', membersCount: 18 },
  { id: 'org-personal', name: 'Student Architecture Lab', plan: 'Academic Sandbox', membersCount: 3 },
];

export const SEED_USER: UserProfile = {
  id: 'usr-arjun',
  name: 'Arjun Verma',
  email: 'arjun.verma@acme-systems.dev',
  role: 'Platform Engineer',
  avatarUrl: DEFAULT_AVATAR_URL,
  organizationId: 'org-acme-rd',
};

export const SEED_REPOSITORIES: RepositoryItem[] = [
  {
    id: 'repo-auth-core',
    name: 'acme/auth-gateway',
    provider: 'github',
    connectionType: 'connected',
    defaultBranch: 'main',
    branches: ['main', 'release/2.4', 'fix/jwt-clock-skew'],
    language: 'TypeScript',
    filesCount: 284,
    status: 'synced',
    permissions: 'Read · Pull Requests (sample)',
    lastSyncedAt: '2026-12-21T04:10:00Z',
    url: 'https://github.com/acme/auth-gateway',
  },
  {
    id: 'repo-billing',
    name: 'acme/billing-ledger',
    provider: 'gitlab',
    connectionType: 'connected',
    defaultBranch: 'main',
    branches: ['main', 'develop', 'hotfix/idempotency'],
    language: 'Python',
    filesCount: 412,
    status: 'synced',
    permissions: 'Read-only (sample)',
    lastSyncedAt: '2026-12-20T22:45:00Z',
    url: 'https://gitlab.com/acme/billing-ledger',
  },
  {
    id: 'repo-ml-eval',
    name: 'research-eval-harness.zip',
    provider: 'zip_archive',
    connectionType: 'uploaded_archive',
    defaultBranch: 'archive-v1',
    branches: ['archive-v1'],
    language: 'Python',
    filesCount: 96,
    status: 'synced',
    permissions: 'Local Archive Snapshot',
    lastSyncedAt: '2026-12-19T16:30:00Z',
  },
];

export const SEED_PROJECTS: ProjectItem[] = [
  {
    id: 'proj-auth',
    name: 'Auth Gateway Reliability',
    description: 'Token verification, clock-skew tolerance, and session revocation hardening.',
    owner: 'Arjun Verma',
    repositoryName: 'acme/auth-gateway',
    status: 'active',
    activeTasks: 2,
    members: ['Arjun Verma', 'Meera Nair', 'Daniel Brooks'],
    updatedAt: '2026-12-21T04:30:00Z',
    dataSource: 'sample_record',
  },
  {
    id: 'proj-ledger',
    name: 'Idempotent Billing Ledger',
    description: 'Retry-safe webhook ingestion and double-entry reconciliation verification.',
    owner: 'Meera Nair',
    repositoryName: 'acme/billing-ledger',
    status: 'active',
    activeTasks: 1,
    members: ['Meera Nair', 'Karan Patel'],
    updatedAt: '2026-12-20T19:15:00Z',
    dataSource: 'sample_record',
  },
  {
    id: 'proj-eval',
    name: 'Fault Localization Benchmark',
    description: 'Evaluating AST-augmented graph retrievers on historical regression commits.',
    owner: 'Arjun Verma',
    repositoryName: 'research-eval-harness.zip',
    status: 'active',
    activeTasks: 0,
    members: ['Arjun Verma', 'Elena Ortiz'],
    updatedAt: '2026-12-18T11:20:00Z',
    dataSource: 'sample_record',
  },
];

export const SEED_BUG_REPAIRS: BugRepairTask[] = [
  {
    id: 'NR-1042',
    title: 'JWT refresh fails with null userId when token rotates concurrently',
    repositoryId: 'repo-auth-core',
    repositoryName: 'acme/auth-gateway',
    branch: 'fix/jwt-clock-skew',
    description:
      'When two parallel browser tabs trigger POST /auth/refresh simultaneously, the second request encounters a stale revocation row and returns TypeError: Cannot read properties of null (reading "userId").',
    errorMessage: "TypeError: Cannot read properties of null (reading 'userId') at verifyRefreshToken",
    stackTrace: `TypeError: Cannot read properties of null (reading 'userId')
    at verifyRefreshToken (src/auth/tokenService.ts:64:28)
    at async refreshHandler (src/routes/authRoutes.ts:38:19)
    at async Layer.handle [as handle_request] (node_modules/express/lib/router/layer.js:95:5)`,
    relatedFile: 'src/auth/tokenService.ts',
    expectedBehavior: 'Concurrent refresh requests should return HTTP 401 with structured error code REFRESH_TOKEN_ROTATED or safely resolve inside a short grace window.',
    actualBehavior: 'Unhandled TypeError triggers HTTP 500 and leaves clients retrying indefinitely.',
    reproductionSteps: '1. Sign in across two browser tabs.\n2. Expire the access token.\n3. Trigger API calls from both tabs simultaneously.',
    failingTest: 'tests/auth/tokenRotation.test.ts > rejects superseded refresh token without 500',
    attachments: [{ name: 'refresh-race-trace.log', sizeBytes: 18420, type: 'text/plain' }],
    status: 'NEEDS_REVIEW',
    dataSource: 'sample_record',
    createdAt: '2026-12-21T02:15:00Z',
    updatedAt: '2026-12-21T04:12:00Z',
    owner: 'Arjun Verma',
    stages: buildStagesUpTo(16, 17),
    analysis: {
      languages: [
        { name: 'TypeScript', sharePercent: 86 },
        { name: 'SQL', sharePercent: 9 },
        { name: 'JSON', sharePercent: 5 },
      ],
      totalFiles: 284,
      parsedFiles: 284,
      commitsAnalyzed: 42,
      suspiciousFiles: ['src/auth/tokenService.ts', 'src/routes/authRoutes.ts', 'src/auth/sessionStore.ts'],
      nodes: [
        { id: 'routes', label: 'authRoutes.ts', group: 'core', x: 110, y: 110 },
        { id: 'token', label: 'tokenService.ts', group: 'service', x: 300, y: 65 },
        { id: 'store', label: 'sessionStore.ts', group: 'service', x: 300, y: 175 },
        { id: 'crypto', label: 'jwtVerify.ts', group: 'util', x: 495, y: 65 },
        { id: 'tests', label: 'tokenRotation.test.ts', group: 'test', x: 495, y: 175 },
      ],
      edges: [
        { from: 'routes', to: 'token' },
        { from: 'routes', to: 'store' },
        { from: 'token', to: 'crypto' },
        { from: 'token', to: 'store' },
        { from: 'tests', to: 'token' },
      ],
    },
    faultLocations: [
      {
        filePath: 'src/auth/tokenService.ts',
        functionName: 'verifyRefreshToken',
        lineRange: '60-68',
        rank: 1,
        evidence: 'Dereferences session.userId directly after sessionStore.findActiveByHash() returns null on rotated tokens.',
        relatedSymbol: 'session.userId',
        relatedTests: ['tests/auth/tokenRotation.test.ts'],
        recentCommit: 'a82f11c — tighten refresh rotation check',
      },
      {
        filePath: 'src/routes/authRoutes.ts',
        functionName: 'refreshHandler',
        lineRange: '34-46',
        rank: 2,
        evidence: 'Catches only TokenExpiredError; lets null dereference propagate to global 500 handler.',
        relatedSymbol: 'refreshHandler',
        relatedTests: ['tests/auth/routes.test.ts'],
        recentCommit: 'a82f11c — tighten refresh rotation check',
      },
    ],
    rootCause: {
      detectedIssue: 'Missing null guard after atomic token revocation lookup in verifyRefreshToken.',
      hypothesis:
        'When commit a82f11c switched findActiveByHash() to filter revoked=false, a concurrent second tab receives null instead of a typed error. Because the caller does not check for !session, reading session.userId throws TypeError.',
      confirmedFacts: [
        'Stack trace line 64 points to reading userId on null inside verifyRefreshToken.',
        'Failing test expects HTTP 401 rather than HTTP 500 for superseded tokens.',
      ],
      affectedComponents: ['src/auth/tokenService.ts', 'src/routes/authRoutes.ts', 'Browser session refresh client'],
      potentialSideEffects: [
        'Ensure callers distinguish REFRESH_TOKEN_ROTATED (401) from transient DB connectivity errors (503).',
      ],
      limitations: [
        'Sample workspace record — connect a live backend sandbox to execute against the real Postgres session table.',
        'Passing mocked unit tests does not guarantee race-free behavior under multi-region replication lag.',
      ],
    },
    repairPlan: [
      'Guard against null session return from findActiveByHash in verifyRefreshToken.',
      'Throw an explicit AuthError("REFRESH_TOKEN_ROTATED", 401) instead of dereferencing null.',
      'Add a regression assertion covering concurrent double-refresh calls.',
    ],
    patch: {
      filePath: 'src/auth/tokenService.ts',
      language: 'typescript',
      explanation:
        'Add a minimal null/revocation guard before reading session.userId and return a typed 401 domain error so refreshHandler responds deterministically.',
      originalCode: `export async function verifyRefreshToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const session = await sessionStore.findActiveByHash(tokenHash);

  const user = await userRepository.findById(session.userId);
  if (!user || user.disabled) {
    throw new AuthError('ACCOUNT_DISABLED', 403);
  }

  return rotateSessionToken(session, user);
}`,
      modifiedCode: `export async function verifyRefreshToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const session = await sessionStore.findActiveByHash(tokenHash);

  if (!session) {
    throw new AuthError('REFRESH_TOKEN_ROTATED', 401);
  }

  const user = await userRepository.findById(session.userId);
  if (!user || user.disabled) {
    throw new AuthError('ACCOUNT_DISABLED', 403);
  }

  return rotateSessionToken(session, user);
}`,
      optimizationNote:
        'Removed an initial draft that wrapped the entire handler in a generic try/catch block, keeping the error explicit and close to its source.',
      removedUnnecessaryChanges: 'Dropped 14 lines of unrelated logger formatting and redundant DB re-query.',
      originalChangedLines: 18,
      optimizedChangedLines: 4,
      filesModified: 1,
      behavioralPreservation: 'Valid non-rotated sessions follow the exact same code path.',
    },
    sandbox: {
      environment: 'Isolated Node 22 Container (sample)',
      runtime: 'Node.js 22.14.0 · TypeScript 5.8',
      buildCommand: 'npm run build',
      testCommand: 'npx vitest run tests/auth/tokenRotation.test.ts',
      status: 'passed',
      timeoutSec: 60,
      resourceSummary: 'Peak memory 184 MB · CPU 0.42s',
      logs: [
        '[preview] Pulling repo snapshot acme/auth-gateway@fix/jwt-clock-skew',
        '[preview] Applying patch to src/auth/tokenService.ts (+4/-0 lines)',
        '[preview] Running tsc --noEmit ... OK (0 errors)',
        '[preview] Running tokenRotation.test.ts ... 6 passed, 0 failed',
      ],
      note: 'Simulated execution log from sample workspace data. Connect a backend runner for isolated container execution.',
    },
    verification: [
      { id: 'v1', category: 'Syntax Validation', status: 'passed', summary: 'No syntax issues in modified file.', durationMs: 120 },
      { id: 'v2', category: 'Compilation', status: 'passed', summary: 'TypeScript strict check passed.', command: 'tsc --noEmit', durationMs: 1480 },
      { id: 'v3', category: 'Unit Tests', status: 'passed', summary: '6/6 token rotation unit tests passed.', command: 'vitest run tokenRotation', durationMs: 840 },
      { id: 'v4', category: 'Integration Tests', status: 'inconclusive', summary: 'Requires live Postgres replica lag fixture.', durationMs: 0 },
      { id: 'v5', category: 'Regression Tests', status: 'passed', summary: 'Existing login/logout suites green.', durationMs: 2210 },
      { id: 'v6', category: 'Generated Tests', status: 'passed', summary: 'Added concurrent double-refresh guard case.', durationMs: 410 },
      { id: 'v7', category: 'Static Analysis', status: 'passed', summary: '0 new ESLint warnings introduced.', durationMs: 630 },
      { id: 'v8', category: 'Security Checks', status: 'not_available', summary: 'SAST scanner not linked in sample environment.' },
    ],
  },
  {
    id: 'NR-1039',
    title: 'Decimal rounding drift in multi-currency invoice split',
    repositoryId: 'repo-billing',
    repositoryName: 'acme/billing-ledger',
    branch: 'hotfix/idempotency',
    description:
      'Splitting an invoice of $100.00 across 3 equal seats drops $0.01 instead of assigning remainder cents to the final ledger entry.',
    errorMessage: 'AssertionError: Ledger imbalance detected: expected sum 100.00, got 99.99',
    stackTrace: `AssertionError: Ledger imbalance detected: expected sum 100.00, got 99.99
    at assert_balanced (ledger/reconcile.py:88:12)
    at split_invoice (ledger/allocator.py:42:5)`,
    relatedFile: 'ledger/allocator.py',
    expectedBehavior: 'Sum of allocated cents must strictly equal original invoice total cents.',
    actualBehavior: 'Truncation leaves 1 cent unallocated on non-divisible splits.',
    reproductionSteps: 'Call split_invoice(Decimal("100.00"), 3).',
    attachments: [],
    status: 'APPROVED',
    dataSource: 'sample_record',
    createdAt: '2026-12-20T10:00:00Z',
    updatedAt: '2026-12-20T14:22:00Z',
    owner: 'Meera Nair',
    stages: buildStagesUpTo(17, null),
    analysis: {
      languages: [
        { name: 'Python', sharePercent: 94 },
        { name: 'SQL', sharePercent: 6 },
      ],
      totalFiles: 412,
      parsedFiles: 412,
      commitsAnalyzed: 65,
      suspiciousFiles: ['ledger/allocator.py', 'ledger/reconcile.py'],
      nodes: [
        { id: 'alloc', label: 'allocator.py', group: 'core', x: 140, y: 110 },
        { id: 'rec', label: 'reconcile.py', group: 'service', x: 340, y: 110 },
        { id: 'test', label: 'test_allocator.py', group: 'test', x: 520, y: 110 },
      ],
      edges: [
        { from: 'alloc', to: 'rec' },
        { from: 'test', to: 'alloc' },
      ],
    },
    faultLocations: [
      {
        filePath: 'ledger/allocator.py',
        functionName: 'split_invoice',
        lineRange: '34-44',
        rank: 1,
        evidence: 'Uses independent round(total / count, 2) per share without distributing remainder cents.',
        relatedSymbol: 'split_invoice',
        recentCommit: 'c3910e2 — add multi-seat allocator',
      },
    ],
    rootCause: {
      detectedIssue: 'Independent rounding breaks double-entry sum invariant.',
      hypothesis: 'Integer floor division in cents plus assigning remainder to the trailing line item preserves the invariant.',
      confirmedFacts: ['Reported sum for 100.00 / 3 is 99.99, violating assert_balanced.'],
      affectedComponents: ['ledger/allocator.py'],
      potentialSideEffects: ['Last line item may be 1 cent higher than preceding items.'],
      limitations: ['Verify tax-jurisdiction rounding policies separately.'],
    },
    repairPlan: ['Convert Decimal amount to integer minor units.', 'Use divmod(total_cents, count) and distribute remainder cents cleanly.'],
    patch: {
      filePath: 'ledger/allocator.py',
      language: 'python',
      explanation: 'Perform integer cent allocation with divmod to preserve zero-drift double-entry totals.',
      originalCode: `from decimal import Decimal

def split_invoice(total: Decimal, seats: int) -> list[Decimal]:
    share = (total / seats).quantize(Decimal("0.01"))
    return [share for _ in range(seats)]`,
      modifiedCode: `from decimal import Decimal

def split_invoice(total: Decimal, seats: int) -> list[Decimal]:
    total_cents = int((total * 100).to_integral_exact())
    base_cents, remainder = divmod(total_cents, seats)
    allocations = [base_cents] * seats
    for i in range(remainder):
        allocations[i] += 1
    return [Decimal(c) / 100 for c in allocations]`,
      optimizationNote: 'Avoided floating-point arithmetic completely; kept function signature unchanged.',
      removedUnnecessaryChanges: 'No schema or API contract changes needed.',
      originalChangedLines: 10,
      optimizedChangedLines: 7,
      filesModified: 1,
      behavioralPreservation: 'Evenly divisible totals produce identical outputs.',
    },
    sandbox: {
      environment: 'Isolated Python 3.12 Container (sample)',
      runtime: 'Python 3.12.4 · pytest 8.3',
      buildCommand: 'python -m compileall ledger/',
      testCommand: 'pytest tests/test_allocator.py',
      status: 'passed',
      timeoutSec: 45,
      resourceSummary: 'Peak memory 92 MB · CPU 0.19s',
      logs: ['[preview] Running pytest tests/test_allocator.py', '[preview] 14 passed in 0.21s'],
      note: 'Sample workspace execution log.',
    },
    verification: [
      { id: 'b1', category: 'Syntax Validation', status: 'passed', summary: 'Python AST parsed cleanly.' },
      { id: 'b2', category: 'Compilation', status: 'passed', summary: 'compileall succeeded.' },
      { id: 'b3', category: 'Unit Tests', status: 'passed', summary: '14/14 allocator tests passed.' },
      { id: 'b4', category: 'Integration Tests', status: 'passed', summary: 'Reconciliation fixture passed.' },
      { id: 'b5', category: 'Regression Tests', status: 'passed', summary: 'Existing invoice cases unchanged.' },
      { id: 'b6', category: 'Generated Tests', status: 'passed', summary: 'Added odd-cent property checks.' },
      { id: 'b7', category: 'Static Analysis', status: 'passed', summary: 'mypy clean.' },
      { id: 'b8', category: 'Security Checks', status: 'skipped', summary: 'Not triggered for pure arithmetic diff.' },
    ],
    approval: {
      decision: 'APPROVED',
      reviewer: 'Meera Nair',
      note: 'Verified remainder allocation matches accounting spec.',
      decidedAt: '2026-12-20T14:22:00Z',
    },
  },
  {
    id: 'NR-1035',
    title: 'Memory spike during large AST batch ingestion',
    repositoryId: 'repo-auth-core',
    repositoryName: 'acme/auth-gateway',
    branch: 'main',
    description: 'Worker process exceeded 2GB heap limit when parsing repositories with generated protobuf files.',
    errorMessage: 'FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory',
    stackTrace: 'at parseBatch (src/indexer/astWorker.ts:112:14)',
    relatedFile: 'src/indexer/astWorker.ts',
    expectedBehavior: 'Ingestion skips oversized generated files and streams chunks with bounded memory.',
    actualBehavior: 'All file ASTs are held in memory simultaneously before indexing.',
    reproductionSteps: 'Run indexer on a monorepo containing >50MB of generated files.',
    attachments: [],
    status: 'LOCALIZING',
    dataSource: 'sample_record',
    createdAt: '2026-12-21T00:40:00Z',
    updatedAt: '2026-12-21T03:05:00Z',
    owner: 'Daniel Brooks',
    stages: buildStagesUpTo(7, 8),
    analysis: {
      languages: [{ name: 'TypeScript', sharePercent: 100 }],
      totalFiles: 284,
      parsedFiles: 210,
      commitsAnalyzed: 19,
      suspiciousFiles: ['src/indexer/astWorker.ts'],
      nodes: [
        { id: 'w', label: 'astWorker.ts', group: 'core', x: 180, y: 110 },
        { id: 'fs', label: 'fileLoader.ts', group: 'util', x: 400, y: 110 },
      ],
      edges: [{ from: 'w', to: 'fs' }],
    },
    faultLocations: [
      {
        filePath: 'src/indexer/astWorker.ts',
        functionName: 'parseBatch',
        lineRange: '104-126',
        rank: 1,
        evidence: 'Accumulates parsed syntax trees inside an unbounded array before flushing.',
        relatedSymbol: 'parsedTrees.push',
      },
    ],
    rootCause: {
      detectedIssue: 'Unbounded in-memory AST accumulation.',
      hypothesis: 'Flushing per file batch with a byte threshold will cap peak RSS.',
      confirmedFacts: ['OOM occurs inside parseBatch during large repo scans.'],
      affectedComponents: ['src/indexer/astWorker.ts'],
      potentialSideEffects: ['Slightly more I/O commits during ingestion.'],
      limitations: ['Heap profile awaiting full flamegraph capture.'],
    },
    repairPlan: ['Add max-file-size guard for generated artifacts.', 'Flush serialized symbol summaries after each chunk.'],
    patch: {
      filePath: 'src/indexer/astWorker.ts',
      language: 'typescript',
      explanation: 'Pending localization completion before generating final diff.',
      originalCode: `export async function parseBatch(paths: string[]) {
  const results = [];
  for (const filePath of paths) {
    results.push(await parseFile(filePath));
  }
  return flushIndex(results);
}`,
      modifiedCode: `export async function parseBatch(paths: string[], maxBytes = 1_000_000) {
  for (const filePath of paths) {
    const size = await getFileSize(filePath);
    if (size > maxBytes) continue;
    const summary = await parseFile(filePath);
    await flushIndex([summary]);
  }
}`,
      optimizationNote: 'Draft proposal queued for AST review.',
      removedUnnecessaryChanges: 'None yet.',
      filesModified: 1,
    },
    sandbox: {
      environment: 'Pending sandbox allocation',
      runtime: 'Node.js 22',
      buildCommand: 'npm run build',
      testCommand: 'npm test',
      status: 'not_executed',
      timeoutSec: 60,
      resourceSummary: 'Not executed yet',
      logs: ['Waiting for fault localization stage to finish.'],
      note: 'Execution has not started.',
    },
    verification: [
      { id: 'm1', category: 'Syntax Validation', status: 'not_available', summary: 'Pending patch finalization.' },
      { id: 'm2', category: 'Unit Tests', status: 'not_available', summary: 'Pending execution stage.' },
    ],
  },
];

export const SEED_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-arch-1',
    title: 'Separating Zustand UI state from TanStack Query',
    archived: false,
    updatedAt: '2026-12-21T03:45:00Z',
    category: 'Engineering',
    messages: [
      {
        id: 'msg-1',
        role: 'user',
        content: 'Why should we separate Zustand client state from TanStack Query server state in an enterprise React app?',
        createdAt: '2026-12-21T03:40:00Z',
      },
      {
        id: 'msg-2',
        role: 'assistant',
        content:
          'Great architectural question. Think of state in two buckets:\n\n1. **Client UI state (Zustand)**: Synchronous, owned strictly by the browser (sidebar collapsed, active theme, selected editor tab). It never goes stale on a remote server.\n2. **Server state (TanStack Query)**: Asynchronous, shared, and potentially stale (projects, repositories, repair tasks). TanStack Query handles caching, deduplication, retries, background refetching, and invalidation automatically.\n\n```ts\n// Client UI state — stays minimal\nconst sidebarOpen = useUiStore((s) => s.sidebarOpen);\n\n// Server state — cached & invalidated per resource key\nconst { data: health } = useQuery({\n  queryKey: ["server-health"],\n  queryFn: fetchServerHealth,\n});\n```\n\nKeeping them separate prevents duplicate sources of truth and makes migrating from sample data to a live FastAPI backend straightforward.',
        createdAt: '2026-12-21T03:41:00Z',
        model: 'sample-note',
      },
    ],
  },
  {
    id: 'conv-debug-1',
    title: 'How AST fault localization narrows down bugs',
    archived: false,
    updatedAt: '2026-12-20T18:10:00Z',
    category: 'Debugging',
    messages: [
      {
        id: 'msg-3',
        role: 'user',
        content: 'Briefly explain how NeuroRepair combines stack traces and AST dependency graphs.',
        createdAt: '2026-12-20T18:08:00Z',
      },
      {
        id: 'msg-4',
        role: 'assistant',
        content:
          'Stack traces tell you **where execution crashed**, not always **where the bad state originated**.\n\nCombining them with an AST call graph lets an analysis pipeline:\n- Parse functions, imports, and exported symbols cleanly (instead of fragile regex search).\n- Trace callers and callees 1–2 hops from the crash frame.\n- Correlate those symbols with recent Git commits and failing tests.\n\nAlways verify candidate rankings against concrete evidence lines before editing any code.',
        createdAt: '2026-12-20T18:09:00Z',
        model: 'sample-note',
      },
    ],
  },
];

export const SEED_FILE_TREE: RepoFileNode[] = [
  {
    path: 'src',
    name: 'src',
    type: 'folder',
    children: [
      {
        path: 'src/auth',
        name: 'auth',
        type: 'folder',
        children: [
          {
            path: 'src/auth/tokenService.ts',
            name: 'tokenService.ts',
            type: 'file',
            language: 'typescript',
            originalContent: `import { hashToken } from './cryptoUtils';
import { sessionStore } from './sessionStore';
import { userRepository } from '../users/userRepository';
import { AuthError } from './errors';

/**
 * Verifies an incoming refresh token and rotates the session.
 * Note: concurrent tabs can hit findActiveByHash after rotation.
 */
export async function verifyRefreshToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const session = await sessionStore.findActiveByHash(tokenHash);

  const user = await userRepository.findById(session.userId);
  if (!user || user.disabled) {
    throw new AuthError('ACCOUNT_DISABLED', 403);
  }

  return rotateSessionToken(session, user);
}

export async function rotateSessionToken(
  session: { id: string; userId: string },
  user: { id: string; email: string }
) {
  await sessionStore.revoke(session.id);
  return sessionStore.issueNext({ userId: user.id, email: user.email });
}`,
            content: `import { hashToken } from './cryptoUtils';
import { sessionStore } from './sessionStore';
import { userRepository } from '../users/userRepository';
import { AuthError } from './errors';

/**
 * Verifies an incoming refresh token and rotates the session.
 * Guard added to return 401 REFRESH_TOKEN_ROTATED instead of 500 TypeError.
 */
export async function verifyRefreshToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const session = await sessionStore.findActiveByHash(tokenHash);

  if (!session) {
    throw new AuthError('REFRESH_TOKEN_ROTATED', 401);
  }

  const user = await userRepository.findById(session.userId);
  if (!user || user.disabled) {
    throw new AuthError('ACCOUNT_DISABLED', 403);
  }

  return rotateSessionToken(session, user);
}

export async function rotateSessionToken(
  session: { id: string; userId: string },
  user: { id: string; email: string }
) {
  await sessionStore.revoke(session.id);
  return sessionStore.issueNext({ userId: user.id, email: user.email });
}`,
          },
          {
            path: 'src/auth/sessionStore.ts',
            name: 'sessionStore.ts',
            type: 'file',
            language: 'typescript',
            content: `export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  revoked: boolean;
}

const activeSessions = new Map<string, SessionRecord>();

export const sessionStore = {
  async findActiveByHash(tokenHash: string): Promise<SessionRecord | null> {
    const record = activeSessions.get(tokenHash);
    if (!record || record.revoked) return null;
    return record;
  },
  async revoke(id: string): Promise<void> {
    for (const entry of activeSessions.values()) {
      if (entry.id === id) entry.revoked = true;
    }
  },
  async issueNext(input: { userId: string; email: string }) {
    return { tokenId: crypto.randomUUID(), userId: input.userId, issuedAt: Date.now() };
  },
};`,
          },
        ],
      },
      {
        path: 'src/routes',
        name: 'routes',
        type: 'folder',
        children: [
          {
            path: 'src/routes/authRoutes.ts',
            name: 'authRoutes.ts',
            type: 'file',
            language: 'typescript',
            content: `import { verifyRefreshToken } from '../auth/tokenService';
import { AuthError } from '../auth/errors';

export async function refreshHandler(req: { body?: { refreshToken?: string } }) {
  const rawToken = req.body?.refreshToken;
  if (!rawToken) {
    return { status: 400, body: { error: 'MISSING_REFRESH_TOKEN' } };
  }

  try {
    const next = await verifyRefreshToken(rawToken);
    return { status: 200, body: next };
  } catch (err) {
    if (err instanceof AuthError) {
      return { status: err.statusCode, body: { error: err.code } };
    }
    return { status: 500, body: { error: 'INTERNAL_AUTH_ERROR' } };
  }
}`,
          },
        ],
      },
    ],
  },
  {
    path: 'tests',
    name: 'tests',
    type: 'folder',
    children: [
      {
        path: 'tests/tokenRotation.test.ts',
        name: 'tokenRotation.test.ts',
        type: 'file',
        language: 'typescript',
        content: `import { describe, it, expect } from 'vitest';
import { verifyRefreshToken } from '../src/auth/tokenService';

describe('verifyRefreshToken', () => {
  it('rejects superseded refresh token with 401 instead of 500', async () => {
    await expect(verifyRefreshToken('rotated-token-hash')).rejects.toMatchObject({
      code: 'REFRESH_TOKEN_ROTATED',
      statusCode: 401,
    });
  });
});`,
      },
    ],
  },
  {
    path: 'package.json',
    name: 'package.json',
    type: 'file',
    language: 'json',
    content: `{
  "name": "acme-auth-gateway",
  "version": "2.4.0",
  "private": true,
  "scripts": {
    "build": "tsc",
    "test": "vitest run"
  }
}`,
  },
];

export const SEED_DATASETS: DatasetItem[] = [
  {
    id: 'ds-bugbench',
    name: 'bugbench-ts-v1.parquet',
    rows: 1240,
    columns: 14,
    sizeMb: 42.6,
    missingRate: '0.4%',
    targetColumn: 'fault_file_label',
    updatedAt: '2026-12-19',
  },
  {
    id: 'ds-ast-graph',
    name: 'ast-callgraph-pairs.jsonl',
    rows: 8420,
    columns: 9,
    sizeMb: 118.2,
    missingRate: '0.0%',
    targetColumn: 'is_root_cause',
    updatedAt: '2026-12-17',
  },
];

export const SEED_EXPERIMENTS: MlExperiment[] = [
  {
    id: 'exp-101',
    name: 'GraphCodeRanker — AST + Git Recency',
    modelName: 'XGBoost Ranker',
    datasetName: 'bugbench-ts-v1.parquet',
    status: 'completed',
    epochs: 10,
    learningRate: 0.03,
    batchSize: 64,
    accuracy: 0.87,
    precision: 0.84,
    recall: 0.89,
    f1Score: 0.86,
    rocAuc: 0.92,
    lossCurve: [
      { epoch: 1, trainLoss: 0.68, valLoss: 0.71 },
      { epoch: 2, trainLoss: 0.56, valLoss: 0.59 },
      { epoch: 3, trainLoss: 0.47, valLoss: 0.51 },
      { epoch: 4, trainLoss: 0.41, valLoss: 0.46 },
      { epoch: 5, trainLoss: 0.36, valLoss: 0.42 },
      { epoch: 6, trainLoss: 0.31, valLoss: 0.39 },
      { epoch: 7, trainLoss: 0.28, valLoss: 0.37 },
      { epoch: 8, trainLoss: 0.25, valLoss: 0.35 },
      { epoch: 9, trainLoss: 0.23, valLoss: 0.35 },
      { epoch: 10, trainLoss: 0.21, valLoss: 0.34 },
    ],
    confusionMatrix: { tp: 214, fp: 41, fn: 26, tn: 309 },
    createdAt: '2026-12-19T14:20:00Z',
    dataSource: 'sample_record',
  },
  {
    id: 'exp-102',
    name: 'Baseline BM25 + Stack Trace Filter',
    modelName: 'Linear Logistic Baseline',
    datasetName: 'bugbench-ts-v1.parquet',
    status: 'completed',
    epochs: 10,
    learningRate: 0.05,
    batchSize: 128,
    accuracy: 0.74,
    precision: 0.71,
    recall: 0.76,
    f1Score: 0.73,
    rocAuc: 0.81,
    lossCurve: [
      { epoch: 1, trainLoss: 0.78, valLoss: 0.80 },
      { epoch: 2, trainLoss: 0.69, valLoss: 0.72 },
      { epoch: 3, trainLoss: 0.63, valLoss: 0.66 },
      { epoch: 4, trainLoss: 0.58, valLoss: 0.62 },
      { epoch: 5, trainLoss: 0.54, valLoss: 0.59 },
      { epoch: 6, trainLoss: 0.51, valLoss: 0.57 },
      { epoch: 7, trainLoss: 0.49, valLoss: 0.56 },
      { epoch: 8, trainLoss: 0.47, valLoss: 0.55 },
      { epoch: 9, trainLoss: 0.46, valLoss: 0.55 },
      { epoch: 10, trainLoss: 0.45, valLoss: 0.54 },
    ],
    confusionMatrix: { tp: 182, fp: 74, fn: 58, tn: 276 },
    createdAt: '2026-12-17T09:15:00Z',
    dataSource: 'sample_record',
  },
];

export const SEED_PAPERS: ResearchPaper[] = [
  {
    id: 'paper-1',
    title: 'Minimal Patch Synthesis via Dependency-Scoped Context Windows',
    authors: 'L. Chen, R. Subramanian, K. Okafor',
    year: 2025,
    venue: 'ICSE Workshop on Reliable APR',
    status: 'annotated',
    abstract:
      'Investigates whether restricting repair context to 2-hop AST call neighborhoods lowers unintended edits while preserving test-suite pass rates on TypeScript repositories.',
    sourceExcerpts: [
      'Scoping context to direct callers, callees, and modified git hunks reduced unrelated diff lines by 38% across 240 curated defects.',
      'Test-suite pass rate alone overestimates semantic correctness on under-specified concurrency bugs.',
    ],
    aiSuggestions: [
      'Consider evaluating this 2-hop heuristic against your acme/auth-gateway concurrent rotation trace.',
      'Add regression assertions specifically targeting HTTP status codes rather than only exception type.',
    ],
    notes: 'Useful baseline framing for our Fault Localization Benchmark project.',
    citations: ['Chen et al. (2025). ICSE Workshop on Reliable APR.', 'Zeller (2024). Why Programs Fail, 3rd Ed.'],
    linkedExperimentId: 'exp-101',
  },
  {
    id: 'paper-2',
    title: 'Human-in-the-Loop Verification for Autonomous Code Repairs',
    authors: 'S. Patel, M. Lindqvist',
    year: 2026,
    venue: 'ACM Transactions on Software Engineering',
    status: 'in_review',
    abstract:
      'Studies how separating confirmed execution facts from model hypotheses improves reviewer calibration and reduces rubber-stamping during pull request approvals.',
    sourceExcerpts: [
      'Reviewers rejected 2.4x more flawed patches when the UI explicitly listed verification limitations alongside passing unit test counts.',
    ],
    aiSuggestions: [
      'Surface skipped/inconclusive integration checks directly above the Approve button in NeuroRepair.',
    ],
    notes: 'Directly inspires our Root Cause Analysis and Approval screen layout.',
    citations: ['Patel & Lindqvist (2026). ACM TOSEM.'],
  },
];

export const SEED_INTEGRATIONS: IntegrationItem[] = [
  {
    id: 'int-gemini',
    name: 'Gemini AI Service',
    category: 'LLM Providers',
    description: 'Server-side AI assistant streaming, bug repair analysis, and code explanation via Express proxy.',
    status: 'available_server',
    setupSummary: 'Configured via server-side environment secret (GEMINI_API_KEY). Checked live from /api/health.',
  },
  {
    id: 'int-github',
    name: 'GitHub',
    category: 'Source Control',
    description: 'Authorize repositories, read branches, inspect commits, and open approved repair PRs.',
    status: 'requires_oauth',
    setupSummary: 'Requires backend GitHub App OAuth credentials (no personal tokens stored in the browser).',
  },
  {
    id: 'int-gitlab',
    name: 'GitLab',
    category: 'Source Control',
    description: 'Sync enterprise GitLab groups, merge request checks, and repository archives.',
    status: 'requires_oauth',
    setupSummary: 'Requires backend GitLab OAuth application configuration.',
  },
  {
    id: 'int-jira',
    name: 'Jira',
    category: 'Issue Tracking',
    description: 'Import bug tickets directly into the NeuroRepair submission form and link final reports.',
    status: 'not_connected',
    setupSummary: 'Pending FastAPI webhook & OAuth adapter.',
  },
  {
    id: 'int-slack',
    name: 'Slack',
    category: 'Communication',
    description: 'Notify engineering channels when a repair patch reaches Needs Review.',
    status: 'not_connected',
    setupSummary: 'Pending Slack bot webhook configuration on the backend.',
  },
  {
    id: 'int-s3',
    name: 'Object Storage (S3 / GCS)',
    category: 'Cloud Storage',
    description: 'Store uploaded repository archives, datasets, and downloadable PDF/Markdown reports.',
    status: 'not_connected',
    setupSummary: 'Pending signed-URL backend service.',
  },
];

export const SEED_HISTORY: TaskHistoryEntry[] = [
  {
    id: 'NR-1042',
    title: 'JWT refresh fails with null userId when token rotates concurrently',
    type: 'Bug Repair',
    status: 'Needs review',
    createdAt: '2026-12-21T02:15:00Z',
    durationLabel: '1m 14s',
    owner: 'Arjun Verma',
    route: '/bug-repair/NR-1042',
  },
  {
    id: 'NR-1039',
    title: 'Decimal rounding drift in multi-currency invoice split',
    type: 'Bug Repair',
    status: 'Approved',
    createdAt: '2026-12-20T10:00:00Z',
    completedAt: '2026-12-20T14:22:00Z',
    durationLabel: '54s',
    owner: 'Meera Nair',
    route: '/bug-repair/NR-1039',
  },
  {
    id: 'exp-101',
    title: 'GraphCodeRanker — AST + Git Recency',
    type: 'ML Experiment',
    status: 'Completed',
    createdAt: '2026-12-19T14:20:00Z',
    completedAt: '2026-12-19T14:24:00Z',
    durationLabel: '4m 12s',
    owner: 'Arjun Verma',
    route: '/ml-lab',
  },
  {
    id: 'paper-1',
    title: 'Minimal Patch Synthesis via Dependency-Scoped Context Windows',
    type: 'Document Analysis',
    status: 'Annotated',
    createdAt: '2026-12-18T11:00:00Z',
    durationLabel: '—',
    owner: 'Arjun Verma',
    route: '/research',
  },
  {
    id: 'conv-arch-1',
    title: 'Separating Zustand UI state from TanStack Query',
    type: 'AI Conversation',
    status: 'Saved',
    createdAt: '2026-12-21T03:40:00Z',
    durationLabel: '—',
    owner: 'Arjun Verma',
    route: '/assistant',
  },
];

export const SEED_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-1',
    title: 'Patch ready for review',
    detail: 'NR-1042 on acme/auth-gateway is awaiting human approval.',
    time: '1h ago',
    read: false,
  },
  {
    id: 'notif-2',
    title: 'Sample workspace active',
    detail: 'Demo projects and repair records are loaded locally. Live AI calls use the server Gemini proxy.',
    time: '2h ago',
    read: false,
  },
];
