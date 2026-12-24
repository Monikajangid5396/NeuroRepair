# NeuroRepair — Security & Privacy Notes

> **Important:** This repository is a **frontend-only** preview phase. Client-side checks improve UX and reduce accidental mistakes, but **never replace server-side security enforcement**.

## What Is Implemented on the Frontend (UX Safeguards Only)
- **No secrets or auth tokens in `localStorage`:** `uiStore` stores only non-sensitive UI preferences (theme, language mode, privacy toggles). `workspaceStore` strips ephemeral `blob:` `previewUrl` links via `partialize` before writing mock preview records.
- **Sensitive text warning (`src/lib/security/sensitiveData.ts`):** Scans composer drafts for common secret patterns (API keys, OTP/PIN-like codes, etc.), warns the user before sending, and provides a one-click **Redact** helper.
- **Safe Markdown rendering (`src/components/chat/MarkdownContent.tsx`):** Uses `react-markdown` + `remark-gfm` (no `dangerouslySetInnerHTML`), blocks `javascript:` and `data:` links via `isSafeExternalUrl()`, and adds `target="_blank" rel="noopener noreferrer"` to external links.
- **Attachment safety checks (`src/utils/chatHelpers.ts`):** Validates extension allow-list, rejects empty (`0`-byte) files, enforces separate size limits for general files, videos, and ZIP archives, deduplicates `(name, size)` attachments, and sanitizes download filenames via `sanitizeFilename()`.
- **On-demand device permissions:** `LiveCameraModal` and `VoiceInputModal` request camera/microphone access **only** after an explicit user click and stop all media tracks on close or unmount.
- **Version-locked approvals (`ApprovalModal` & `isApprovalVersionCurrent`):** Prevents approving stale patch versions in the UI and displays honest verification disclaimers (*passing checks never guarantees a patch is bug-free*).
- **Opt-in privacy defaults:** `shareForModelImprovement` and `allowExternalAiProviders` default to `false` in `DEFAULT_PRIVACY_PREFS`.
- **Error normalization (`src/lib/api/client.ts`):** Maps HTTP errors into plain-language messages without exposing raw stack traces.
- **Honest mock labeling:** Mock responses, neuro-symbolic status (`Not available (mock)` / `Awaiting backend`), PDF previews, and voice transcription notices clearly disclose when backend capabilities are disconnected.

## What MUST Be Enforced by the Backend / Infrastructure
Frontend code cannot guarantee any of the following — backend and DevOps teams must implement them before production launch:

1. **Authentication & Sessions:** Password hashing (Argon2/bcrypt), HttpOnly/Secure/SameSite session cookies, MFA, session revocation, account lockout, and CSRF token verification.
2. **Authorization & RBAC:** Server-side ownership and role checks on every `/api/v1/*` route, project, conversation, artifact download, and approval decision.
3. **Upload Security:** File magic-byte verification (never trust extensions/MIME alone), antivirus/malware scanning, zip-bomb & path-traversal defenses during extraction, and server-enforced size quotas.
4. **DLP & Secret Handling:** Server-side secret detection/redaction, encrypted secrets storage, and zero secret logging.
5. **Isolated Execution Sandbox:** Strict container/microVM isolation (no host access, restricted egress, CPU/RAM/time limits) for running uploaded repositories, tests, patches, or ML code.
6. **HTTP Security Headers:** Strict `Content-Security-Policy` (CSP), `X-Content-Type-Options: nosniff`, `X-Frame-Options` / `frame-ancestors`, `Strict-Transport-Security` (HSTS), `Referrer-Policy`, and strict CORS allow-lists.
7. **Rate Limiting & Abuse Protection:** Per-user/IP rate limits on auth, streaming inference, uploads, and audio transcription (`429` responses handled by `normalizeApiError`).
8. **True Privacy & Deletion:** Server-enforced retention windows, temporary-chat non-persistence, real data export, complete deletion across DB/object storage/backups, and audit logging without leaking sensitive message content.
9. **Approval Integrity:** Server-side re-validation of `versionId`, user identity, and approval timestamp before performing consequential actions.
