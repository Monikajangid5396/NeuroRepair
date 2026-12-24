# NeuroRepair — Backend Integration Guide

This guide explains how backend and AI/ML engineers connect the real Python FastAPI backend to this frontend without rewriting UI components.

## 1. Environment Configuration
Copy `.env.example` and configure your environment:

```env
VITE_USE_MOCK_API="false"
VITE_API_BASE_URL="https://api.your-domain.com"
```

- When `VITE_USE_MOCK_API` is `"true"` (default) or `VITE_API_BASE_URL` is empty, `getApiConfig()` in `src/lib/api/client.ts` returns `mode: 'mock'`.
- **Never put API keys, DB URLs, or secrets in `VITE_*` variables.** Vite bundles them into client JavaScript.

## 2. Where Mock Mode Lives
All simulated responses live in `src/mocks/mockAdapter.ts`:
- `MOCK_UPLOAD_LIMITS` — replace with a `GET /api/v1/files/limits` (or `/api/v1/files`) response.
- `streamMockConversation()` — replace with an SSE / `fetch` streaming call to `POST /api/v1/messages` emitting `StreamEventContract` events (`status`, `delta`, `workspace`, `done`, `error`).
- Seed records in `src/data/seedData.ts` — replace store hydration with TanStack Query calls against `/api/v1/conversations`, `/api/v1/projects`, `/api/v1/repositories`, `/api/v1/repairs`, `/api/v1/datasets`, `/api/v1/experiments`, and `/api/v1/research`.

## 3. Recommended Swap-In Order
1. **Auth & Sessions (`/api/v1/auth`, `/api/v1/users`):**
   - Implement HttpOnly/Secure/SameSite cookie login, refresh, logout, and CSRF token issuance.
   - Return `401` on expired sessions so the frontend can route users to `/session-expired` (`SessionExpiredPage`).
   - Return `403` on unauthorized actions so the frontend displays `/unauthorized` (`UnauthorizedPage`).
2. **Conversations, Streaming & Multilingual Replies (`/api/v1/conversations`, `/api/v1/messages`):**
   - Persist threads server-side and honor temporary chat (`ephemeral` flag — do not persist).
   - Stream responses matching `StreamEventContract`.
   - Accept the user's detected or overridden `responseLanguage` (BCP-47 / ISO code across the 25+ supported languages).
3. **File, Media & Voice Uploads (`/api/v1/files`, `/api/v1/audio/transcribe`):**
   - Return real server-configured upload limits (`UploadLimitsContract`).
   - Validate MIME magic bytes, strip metadata if needed, scan archives for zip bombs/path traversal, and scan for malware.
   - Return real page counts, OCR/caption text, and source citations so `ContextualWorkspacePanel` (`document`) shows real PDF pages instead of mock sample content.
   - Connect `VoiceInputModal`'s attached audio file to `POST /api/v1/audio/transcribe`.
4. **Isolated Sandbox Repair & Neuro-Symbolic Status (`/api/v1/repairs`, `/api/v1/patches`, `/api/v1/approvals`):**
   - Execute all untrusted code/tests inside isolated containers with resource and network limits.
   - Populate the expandable **Technical details & neuro-symbolic status** fields (AST, dependency graph, git history, context pruning/token counts, calibrated confidence) only with **measured** backend values — keep `"Not available"` when a stage did not run.
   - Re-validate `ApprovalRequestContract.versionId` server-side before applying any patch or modifying a remote repository.
5. **Background Jobs & Artifacts (`/api/v1/jobs`, `/api/v1/artifacts`):**
   - Wire Cancel/Retry buttons in the `tasks` panel to `POST /api/v1/jobs/:id/cancel` and `POST /api/v1/jobs/:id/retry`.
   - Return short-lived signed download URLs (with `Content-Disposition: attachment`) for real artifacts.
6. **Privacy & Account Lifecycle (`/api/v1/privacy`):**
   - Enforce retention schedules, opt-in training flag (`shareForModelImprovement === false` by default), full data export, and account deletion.

## 4. CORS & Cookies Checklist (FastAPI)
- Configure exact allowed origins (no `*` when `allow_credentials=True`).
- Set `Set-Cookie: HttpOnly; Secure; SameSite=Lax` (or `SameSite=None; Secure` only if cross-site preview iframe requires it, paired with strict CSRF protection).
- Return `X-Request-Id` header so `apiRequest()` attaches it to `NormalizedApiError.requestId` for support debugging.
- Return `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and a strict `Content-Security-Policy` header from the reverse proxy / hosting layer.
