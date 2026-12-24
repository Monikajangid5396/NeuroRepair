# NeuroRepair — Frontend Architecture

## Guiding Principle
**Maximum intelligence. Minimum user complexity.**

NeuroRepair is built as a **frontend-only** React + TypeScript + Vite + Tailwind CSS v4 application designed around **3-level progressive disclosure**:

1. **Level 1 — Everyday interface (default)**
   - Minimal sidebar (`New chat`, `Search`, `Projects`, date-grouped `Conversations`, `Account menu`).
   - Clean home surface (`"How can I help you today?"`), single composer with unified attachment menu (Image, Video, PDF, Live Photo camera, other files), voice recording modal, and up to 4 optional starter suggestions.
   - Automatic multilingual UX across 25+ world & Indian languages with RTL layout support (`dir="rtl"` for Arabic/Urdu) and `dir="auto"` per message bubble.

2. **Level 2 — Contextual right-side workspace**
   - Hidden by default (`workspacePanel: 'none'`).
   - Opens automatically when relevant attachments or prompts are sent, or on explicit user request: `document`, `zip-repair`, `repository`, `app-builder`, `ml-workspace`, `research`, or `tasks`.

3. **Level 3 — Advanced & deep-link views (lazy-loaded)**
   - Code-split routes loaded on demand so the initial chat bundle stays light: `/bug-repair`, `/bug-repair/:taskId`, `/engineering`, `/repositories`, `/ml-lab`, `/research`.
   - Settings tabs (`General`, `Language`, `Privacy & Data`, `Appearance`, `Security & Sessions`, `Optional Organization`).
   - Expandable neuro-symbolic technical status inside ZIP repair (honestly displays `Not available (mock)` / `Awaiting backend` when backend data is absent).

## Directory Structure

```text
src/
├── App.tsx                         # Router, ThemeSync (theme + html lang/dir), QueryClient, status routes
├── components/
│   ├── chat/MarkdownContent.tsx    # react-markdown + remark-gfm, safe link renderer, scrollable tables
│   ├── feedback/
│   │   ├── ErrorBoundary.tsx       # React error boundary fallback
│   │   └── StatusPages.tsx         # 404, 403 Unauthorized, 401 Session Expired, 503 Unavailable
│   ├── layout/                     # AppShell, BrandMark, CommandPalette, QuickGuideModal, ShortcutDialog
│   ├── shared/
│   │   ├── ApprovalModal.tsx       # Version-locked human-in-the-loop approval confirmation
│   │   ├── LiveCameraModal.tsx     # Live viewfinder, front/back switch, capture/retake, file fallback
│   │   └── VoiceInputModal.tsx     # On-demand mic capture, pause/resume/stop, playback, honest STT notice
│   └── ui/Primitives.tsx           # Reusable accessible UI primitives
├── features/
│   ├── auth/AuthPages.tsx          # Login, Register, Verify Email, Forgot/Reset Password (mock preview)
│   ├── chat/ChatHomePage.tsx       # Home + streaming thread + media/voice/camera composer + MD export
│   ├── projects/ProjectsPage.tsx   # Projects and artifacts overview
│   ├── settings/SettingsPage.tsx   # Settings incl. collapsed 25-language optional override
│   ├── workspaces/                 # ContextualWorkspacePanel (7 contextual panels)
│   ├── bug-repair/                 # Lazy-loaded deep-link bug repair list & Monaco diff detail
│   ├── engineering/                # Lazy-loaded engineering workbench
│   ├── ml-lab/                     # Lazy-loaded dataset/experiment lab
│   ├── repositories/               # Lazy-loaded repository browser
│   └── research/                   # Lazy-loaded research papers & notes
├── lib/
│   ├── api/
│   │   ├── contracts.ts            # Provisional FastAPI /api/v1/* endpoint & payload types
│   │   └── client.ts               # Fetch client (cookie credentials, CSRF hook, timeouts, abort, errors)
│   ├── security/sensitiveData.ts   # Client-side secret warning/redaction + safe external URL validation
│   ├── languageDetect.ts           # 25-language catalog, script/diacritic/lexicon detection, RTL helper
│   ├── i18n.ts                     # UI dictionary (25 languages + legacy en/hi keys) & formatting
│   └── permissions.ts              # Optional org RBAC helper types (UI gating only; backend enforces!)
├── mocks/mockAdapter.ts            # Isolated fictional mock adapter (never claims real AI/execution)
├── schemas/forms.ts                # Zod schemas for auth/forms
├── stores/
│   ├── uiStore.ts                  # Non-sensitive UI preferences (theme, auto/manual locale, privacy prefs)
│   └── workspaceStore.ts           # Mock demo workspace records (strips ephemeral previewUrl blobs!)
└── utils/
    ├── chatHelpers.ts              # Validation, sanitization, dedupe, date grouping, MD export, duration
    └── bugRepair.ts                # Pure bug-repair helpers
```

## State Management Split
- **Zustand (`uiStore.ts`):** Non-sensitive UI preferences persisted in `localStorage` (`neurorepair-ui-prefs-v3`). Includes `theme`, `locale`, `languageMode` (`'auto' | 'manual'`), `responseLanguage`, `privacyPrefs` (opt-in defaults `false`), and optional organization toggle.
- **Zustand (`workspaceStore.ts`):** Mock preview records (`neurorepair-workspace-v1`). Uses `partialize` to strip ephemeral `blob:` `previewUrl` fields before persistence so dead object URLs are never saved.
- **TanStack Query (`QueryClient`):** Configured in `src/App.tsx` (`refetchOnWindowFocus: false`, `retry: 1`) for upcoming live FastAPI server state.
- **Ephemeral React state:** Draft messages, active camera/microphone streams, temporary chat threads (`temporaryChat`), streaming `AbortController`, and lightbox previews.

## Automatic Multilingual Flow
1. Initial `locale` resolves via `detectBrowserLocale()` reading `navigator.languages`.
2. On every message send, when `languageMode === 'auto'`, `detectMessageLanguage()` inspects Unicode scripts (Devanagari, Arabic/Urdu, Bengali, Tamil, Telugu, Kannada, Malayalam, Gujarati, Gurmukhi, Cyrillic, Greek, Hebrew, Thai, Hangul, Kana, Han), unique Latin diacritics, and Hinglish/Latin lexicons.
3. `ThemeSync` in `src/App.tsx` syncs `document.documentElement.lang` and `document.documentElement.dir` (`rtl` for `ar`/`ur`, `ltr` otherwise).
4. Each message bubble sets `dir="auto"` for clean bidirectional rendering in mixed-language threads.
5. No binary English/Hindi-only toggles exist in the header, account menu, or command palette. Users can optionally override language inside a collapsed `<details>` block in `Settings → Language`.

## Media, PDF, Live Photo & Voice Input
- **Attachments:** Image, Video, PDF, Live Photo (camera), Audio, CSV/datasets, code files, and project ZIPs.
- **Validation (`chatHelpers.ts`):** Rejects unsupported extensions, empty (`0`-byte) files, oversized files (separate video/ZIP caps), and duplicate `(name, size)` attachments. Honors `audio/*` MIME types so `audio/webm` recordings render with inline `<audio controls>`.
- **Live Camera (`LiveCameraModal.tsx`):** Requests camera only on click, supports front/back switching, capture/retake/attach, stops media tracks on close/unmount, and offers a device file/camera fallback when permission is denied or unavailable.
- **Voice Input (`VoiceInputModal.tsx`):** Requests microphone only on click, supports Start/Pause/Resume/Stop/Discard/Attach, previews recorded audio, cleans up streams, and honestly informs users that speech-to-text transcription requires a backend service.
- **Export:** Active conversations export cleanly as Markdown (`.md`) using `formatConversationMarkdown()` and `sanitizeFilename()`.
