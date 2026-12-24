# NeuroRepair — Provisional API Contracts (`/api/v1/*`)

> **Status:** Provisional frontend integration contracts. **None of these endpoints are implemented as a production backend in this repository.** All live calls are expected to be served by the separate Python FastAPI backend.

Source of truth in code: `src/lib/api/contracts.ts` and `src/lib/api/client.ts`.

## Transport Conventions
- **Base URL:** `VITE_API_BASE_URL` (no trailing slash). Empty in mock mode (`VITE_USE_MOCK_API=true`).
- **Authentication:** `credentials: 'include'` (HttpOnly, Secure, SameSite cookies). The frontend **never** stores auth tokens in `localStorage`.
- **CSRF:** Mutating requests accept `csrfToken` in `apiRequest()` and send `X-CSRF-Token`.
- **Idempotency:** Retried mutating actions pass `Idempotency-Key`.
- **Cancellation & Timeouts:** Every request supports `AbortSignal` and defaults to a 20s timeout (`DEFAULT_TIMEOUT_MS`).
- **Error Shape (`NormalizedApiError`):**
  ```json
  {
    "status": 503,
    "code": "SERVICE_UNAVAILABLE",
    "userMessage": "The AI service is temporarily unavailable. Please try again.",
    "technicalDetail": "optional server detail (never raw secrets/stack traces)",
    "requestId": "req_...",
    "retryable": true
  }
  ```
  HTTP `401`, `403`, `404`, `429`, `408` (timeout), `0` (network), and `5xx` are normalized by `normalizeApiError()` in `src/lib/api/client.ts`.

## Endpoint Groups (`API_ENDPOINTS`)

| Group | Base Path | Responsibility |
| --- | --- | --- |
| Auth | `/api/v1/auth` | Cookie login, logout, register, verify email, password reset, MFA, session list/revoke |
| Users | `/api/v1/users` | Current profile, UI/language preferences, optional org memberships |
| Conversations | `/api/v1/conversations` | Create, list, rename, archive, delete, export conversations |
| Messages | `/api/v1/messages` | Send message, stream SSE reply, edit/regenerate, thumbs feedback |
| Files | `/api/v1/files` | Server upload limits (`UploadLimitsContract`), signed upload/scan, PDF/image/video metadata |
| Projects | `/api/v1/projects` | User project containers and linked artifacts/conversations |
| Repositories | `/api/v1/repositories` | Connect/disconnect repo, browse tree, read file, indexing status |
| Jobs | `/api/v1/jobs` | Background task status (`BackgroundJob`), cancel, retry |
| Repairs | `/api/v1/repairs` | ZIP/repo bug repair runs, verification status, neuro-symbolic telemetry |
| Patches | `/api/v1/patches` | Patch versions, unified/split diffs, apply/revert requests |
| Approvals | `/api/v1/approvals` | Version-locked human approval decisions (`ApprovalRequestContract`) |
| Artifacts | `/api/v1/artifacts` | Generated reports, repaired ZIPs, generated app ZIPs, charts (`ArtifactContract`) |
| Datasets | `/api/v1/datasets` | CSV/XLSX/Parquet upload metadata, profiling, column schemas |
| Experiments | `/api/v1/experiments` | ML experiment runs, metrics, configs |
| Models | `/api/v1/models` | Trained model registry and download/export metadata |
| Research | `/api/v1/research` | Paper library, notes, real source-grounded citations |
| Privacy | `/api/v1/privacy` | Retention, memory toggle, opt-in training consent (`PrivacyPreferencesContract`), data export/delete |
| Integrations | `/api/v1/integrations` | Optional external connectors (GitHub, Drive, etc.) via backend OAuth |

## Planned Audio & Media Endpoints (not yet in `API_ENDPOINTS`)
- `POST /api/v1/audio/transcribe` — Multipart audio upload from `VoiceInputModal` returning `{ text: string, language?: string, durationSec?: number }`. Must enforce max duration/size and rate limits server-side.
- `POST /api/v1/files` media analysis metadata — Return extracted image captions/OCR, video frame summaries, PDF page count & text chunks with real page citations.

## Streaming Contract (`StreamEventContract` over SSE)
Each server-sent event payload matches:
```ts
type StreamEventContract = {
  type: 'status' | 'delta' | 'workspace' | 'done' | 'error';
  text?: string;                    // streamed token/markdown chunk (for 'delta')
  statusText?: string;              // plain-language progress text (for 'status')
  workspaceKind?: WorkspacePanelKind; // optional right-side panel trigger (for 'workspace')
  error?: NormalizedApiError;       // plain-language normalized error (for 'error')
};
```
`WorkspacePanelKind` values: `'none' | 'document' | 'zip-repair' | 'repository' | 'app-builder' | 'ml-workspace' | 'research' | 'tasks'`.

## Version-Locked Approvals (`ApprovalRequestContract`)
Consequential actions (`apply_patch`, `modify_remote_repo`, `create_pr`, `execute_code`, `start_training`, `deploy_app`, `connect_external`, `share_external_data`, `delete_resource`, `paid_cloud_resource`) require a matching `versionId`.
- The frontend checks `isApprovalVersionCurrent(approvedVersion, currentVersion)`.
- **The backend must re-verify `versionId`, user role, and approval freshness before executing any action.**

## Privacy Defaults (`PrivacyPreferencesContract`)
- `shareForModelImprovement`: **must default to `false`** (explicit opt-in).
- `allowExternalAiProviders`: **must default to `false`** (explicit consent).
- `memoryEnabled`: defaults to `false`.
- `retentionDays`: `0 | 30 | 90 | 365` (frontend default `30`).

## Background Job States (`BackgroundJobState`)
`'pending' | 'queued' | 'running' | 'waiting_for_input' | 'waiting_for_approval' | 'completed' | 'failed' | 'cancelled' | 'partially_completed'`.
