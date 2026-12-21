# NeuroRepair — Enterprise AI Software Engineering Platform

NeuroRepair is a modular AI software engineering and ML experimentation workspace built around three principles:

- **Understand before modifying**
- **Change as little as necessary**
- **Verify before accepting**

## Architecture Notes (Beginner-Friendly Guide)

This project runs on **React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Express (`server.ts`)** (adapted cleanly to the AI Studio full-stack container while keeping the exact modular feature-based structure):

1. **Client UI State (`src/stores/uiStore.ts` — Zustand)**:
   Stores synchronous browser preferences (collapsed sidebar, active theme `dark`/`light`/`system`, organization switcher, command palette state).
2. **Workspace Records (`src/stores/workspaceStore.ts` — Zustand + `localStorage`)**:
   Holds sample demo projects, repositories, bug repairs, conversations, ML experiments, and research papers so every workflow works interactively out of the box. Replace individual actions with FastAPI REST calls when connecting a production database.
3. **Server State (`TanStack Query`)**:
   Fetches live backend health (`/api/health`) and cleanly isolates asynchronous server data from local UI toggles.
4. **Server-Side AI Proxy (`server.ts` + `@google/genai`)**:
   All AI requests run exclusively on the Express backend using the Gemini Interactions API (`store: false`, `model: "gemini-helium"`):
   - `GET /api/health` — Checks server readiness and whether `GEMINI_API_KEY` is configured.
   - `POST /api/assistant/chat` — Streams Markdown responses over Server-Sent Events (SSE).
   - `POST /api/bug-repair/analyze` — Generates structured JSON fault localization, confirmed facts vs root-cause hypothesis, minimal patch, and verification checklist.
   - `POST /api/engineering/explain` — Explains the active file inside the Engineering Workspace.

## Enterprise Architecture Modules (Addendum)

- **`src/lib/permissions.ts`** — Centralized RBAC matrix across 7 roles (`Super Admin`, `Organization Admin`, `Team Admin`, `Developer`, `Researcher`, `Reviewer`, `Viewer`). Frontend checks are strictly UX aids (`UI preview only`); real authorization belongs on the backend.
- **`src/lib/i18n.ts`** — Live `EN` / `HI` locale dictionary and locale-aware number formatting.
- **`src/lib/queryKeys.ts`** — Organization-isolated TanStack Query key factory with cache clearing on org switch and logout.
- **`src/lib/realtime.ts`** — Reusable `RealtimeManager` with event deduplication, sequence ordering, and exponential backoff.
- **`src/components/feedback/ErrorBoundary.tsx`** — `AppErrorBoundary` and browser `OfflineBanner` resilience primitives.
- **Patch Versioning & Review Threads (`BugRepairDetailPage`)** — Deterministic revision IDs (`pv-...`), Split / Inline / Unified diff views, `.patch` download, line-level review comment threads with Resolve/Reopen, and version-locked approval confirmation.
- **Deep Links & Keyboard Shortcuts** — URL-synced filters/search on `/bug-repair`, `?file=` deep links on `/engineering`, `Cmd/Ctrl+K` command palette, and `Shift+?` shortcut reference modal.

### Requires a Production Backend (Not Simulated)

The following capabilities require a dedicated backend service (e.g., FastAPI + PostgreSQL + isolated runners) and are intentionally left honest rather than faked in the browser:
- Real HttpOnly cookie / SSO / MFA authentication and session revocation
- Server-enforced multi-tenant RBAC authorization
- Live S3/multipart document uploads and malware scanning
- Isolated container sandbox code execution & live pytest/jest runners
- External Sentry / OpenTelemetry telemetry ingestion

## Key Routes

- `/login`, `/register`, `/forgot-password` — Validated auth forms (local demo adapter clearly labeled)
- `/dashboard` — Obsidian executive overview, Recharts throughput chart (sample), workspace onboarding checklist, RBAC-gated actions, repair queue, and recent activity
- `/assistant` — Conversation sidebar, file attachments, real SSE streaming Gemini chat
- `/engineering` — Repository explorer, `?file=` deep linking, lazy Monaco Code & Diff Editor (RBAC read-only guard), read-only log output, live AI code explanation
- `/bug-repair` & `/bug-repair/:taskId` — URL-synced queue filters, 17-stage workflow timeline, dependency graph, fault localization, root cause analysis, Split/Inline/Unified diff review, patch revision IDs, review threads, human approval gate, and downloadable `.patch` / Markdown report
- `/projects`, `/repositories`, `/ml-lab` (Recharts visualizations), `/research`, `/history`, `/integrations`, `/settings`

## Commands

- `npm run dev` — Starts Express + Vite dev server on port 3000 (`tsx server.ts`)
- `npm run build` — Production Vite build into `dist/`
- `npm run lint` — TypeScript type check (`tsc --noEmit`)
- `npx --yes tsx --test src/utils/bugRepair.test.ts src/schemas/forms.test.ts src/lib/architecture.test.ts` — Runs unit tests
