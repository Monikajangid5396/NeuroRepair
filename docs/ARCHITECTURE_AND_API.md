# NeuroRepair Frontend Architecture & API Integration Guide

## Design Principle
**Maximum intelligence. Minimum user complexity.**

NeuroRepair uses a **3-level progressive disclosure** architecture:
- **Level 1 (Everyday interface):** Minimal sidebar (`New chat`, `Search`, `Projects`, date-grouped `Conversations`, `Account menu`), welcoming `"How can I help you today?"` home, large composer with unified attachment menu, and at most 4 optional suggestions.
- **Level 2 (Contextual right-side workspace):** Hidden by default; opens automatically or on request for `document`, `zip-repair`, `repository`, `app-builder`, `ml-workspace`, `research`, or `tasks`.
- **Level 3 (Advanced interface):** Expandable technical details, deep-link Monaco diff/editor views, hyperparameter drawers, session security, and optional organization workspace creation.

## Key Folder Structure
- `src/components/layout/` — `AppShell.tsx`, `CommandPalette.tsx`, `BrandMark.tsx`, `ShortcutDialog.tsx`
- `src/components/shared/` — `ApprovalModal.tsx` (immutable version-locked approvals)
- `src/components/chat/` — `MarkdownContent.tsx`
- `src/components/ui/` — Reusable accessible primitives (`Button`, `Modal`, `ConfirmDialog`, `Avatar`, `EmptyState`, `PageHeader`)
- `src/features/chat/` — `ChatHomePage.tsx` (minimal home + active streaming thread + composer)
- `src/features/workspaces/` — `ContextualWorkspacePanel.tsx` (7 contextual right-side views)
- `src/features/projects/` — Projects & Unified Artifacts manager
- `src/features/settings/` — General, separate UI/AI Language, Privacy & Data, Appearance, Security & Sessions, Optional Organization
- `src/features/auth/` — Personal-account-first Login, Register, Verify Email, Forgot Password, Reset Password
- `src/features/bug-repair/`, `engineering/`, `ml-lab/`, `research/`, `repositories/` — Lazy-loaded deep-link workspaces
- `src/lib/api/` — `contracts.ts` (provisional FastAPI `/api/v1/*` contracts) & `client.ts` (typed fetch wrapper with timeouts, AbortSignal, cookie credentials, CSRF hook, and error normalization)
- `src/lib/security/` — `sensitiveData.ts` (client-side UX warning scanner for passwords, OTPs, API keys, JWTs, private keys, plus `isSafeExternalUrl`)
- `src/lib/i18n.ts` — English (`en`) & Hindi (`hi`) dictionaries + separate `ResponseLanguage`
- `src/mocks/mockAdapter.ts` — Clearly separated fictional mock adapter for frontend-only development

## Provisional FastAPI Endpoint Contracts (`/api/v1/*`)
All endpoints are defined in `src/lib/api/contracts.ts` (`API_ENDPOINTS`) and are **not** implemented as a production backend in this frontend phase:
- `/api/v1/auth`, `/api/v1/users`, `/api/v1/conversations`, `/api/v1/messages`, `/api/v1/files`
- `/api/v1/projects`, `/api/v1/repositories`, `/api/v1/jobs`, `/api/v1/repairs`, `/api/v1/patches`
- `/api/v1/approvals`, `/api/v1/artifacts`, `/api/v1/datasets`, `/api/v1/experiments`, `/api/v1/models`
- `/api/v1/research`, `/api/v1/privacy`, `/api/v1/integrations`

## Switching from Mock Mode to Live FastAPI Backend
Set environment variables when your FastAPI backend is ready:
```env
VITE_USE_MOCK_API=false
VITE_API_BASE_URL=https://api.your-domain.com
```
`getApiConfig()` in `src/lib/api/client.ts` switches cleanly from `mock` to `live` mode.

## Adding a New Language
1. Extend `Locale` in `src/lib/i18n.ts`.
2. Add translations for all keys in `DICTIONARY`.
3. Add the language option in `SettingsPage.tsx` (and `AppShell.tsx` quick switch if desired).
4. Ensure appropriate script fonts are included in `index.html`.

## Adding a New Contextual Workspace
1. Add the new key to `WorkspacePanelKind` in `src/lib/api/contracts.ts`.
2. Add the panel metadata and lazy view component inside `src/features/workspaces/ContextualWorkspacePanel.tsx`.
3. Trigger it via `setWorkspacePanel(kind)` from `streamMockConversation` (or the backend SSE `workspace` event).

## Security Responsibilities Remaining on the Backend
- HttpOnly/Secure cookie authentication, CSRF validation, OAuth token storage, MFA
- Real RBAC authorization enforcement on every API route and artifact download
- Server-side file validation, malware scanning, size limits, and DLP/redaction
- Isolated sandbox execution for ZIP repair, automated tests, and generated apps
- Real data retention, export, and account deletion guarantees
- Never store credentials, auth tokens, or sensitive chat content in `localStorage`.
