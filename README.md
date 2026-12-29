# NeuroRepair — Universal AI Assistant & Engineering Platform (Frontend)

NeuroRepair is a privacy-first, automatically multilingual (25+ world & Indian languages with RTL support) AI assistant frontend with 3-level progressive disclosure for general chat, media/live-photo/voice input, document intelligence, ZIP project repair, repository exploration, app building, AI/ML development, and research.

**Guiding Principle:** *Maximum intelligence. Minimum user complexity.*

## Quick Start

```bash
npm install
cp .env.example .env
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

> **Note:** On Windows PowerShell, use `Copy-Item .env.example .env`. By default, `VITE_USE_MOCK_API="true"` runs the frontend in mock development mode without requiring a separate backend server.

## Environment Variables

See [`.env.example`](.env.example) for available configuration options:

| Variable | Description | Default |
| --- | --- | --- |
| `VITE_USE_MOCK_API` | Enables isolated frontend mock adapter (`true` / `false`) | `"true"` |
| `VITE_API_BASE_URL` | FastAPI backend base URL when `VITE_USE_MOCK_API="false"` | `""` |
| `GEMINI_API_KEY` | Optional server-side Gemini key used by `server.ts` | `"MY_GEMINI_API_KEY"` |
| `APP_URL` | Optional hosted application URL | `"MY_APP_URL"` |

## Scripts

- `npm run dev` — Start local Vite + Express dev server on port `3000`
- `npm run build` — Production build (`dist/`)
- `npm run preview` — Preview the production build locally
- `npm run lint` — TypeScript type check (`tsc --noEmit`)
- `npx --yes tsx --test src/lib/languageDetect.test.ts src/utils/chatHelpers.test.ts src/utils/bugRepair.test.ts src/schemas/forms.test.ts src/lib/architecture.test.ts` — Run unit tests (`25/25` passing)

## Tech Stack

- **Framework & Language:** React 19, TypeScript, Vite 8
- **Styling:** Tailwind CSS v4
- **Routing & State:** React Router v7, Zustand, TanStack Query
- **Forms & Validation:** React Hook Form, Zod
- **UI & Visualization:** Lucide Icons, Sonner, Recharts, Monaco Editor, `react-markdown` + `remark-gfm`, `cmdk`

## Key Capabilities (Frontend Phase)

- **Clean conversational home** with smart auto-scroll + `Latest` button, Markdown rendering (safe external links, scrollable GFM tables), and Markdown (`.md`) conversation export.
- **Media & device input:** Attach Image, Video (with duration & playback), PDF (with lightbox preview), Live Photo camera capture (`LiveCameraModal`), Voice Note microphone recording (`VoiceInputModal`), code, datasets, and ZIP projects.
- **Automatic multilingual support (25+ languages):** Detects browser locale and message script/Hinglish/lexicon automatically, switches UI and reply language without English/Hindi-only toggles, supports RTL layout (`ar`, `ur`), and keeps an optional collapsed override in Settings.
- **Contextual right-side workspaces:** Document (page navigation, text zoom, Markdown export), ZIP Repair (honest neuro-symbolic backend status + verification disclaimer), Repository, App Builder, ML Workspace, Research, and Background Tasks (progress bar + Cancel/Retry states).
- **Status & fallback pages:** `404 Not Found`, `403 Unauthorized`, `401 Session Expired`, `503 Service Unavailable`, plus React `ErrorBoundary`.

## Project Structure

```text
src/
├── App.tsx                  # Router, ThemeSync (theme + html lang/dir), QueryClient
├── components/              # Shared chat, layout, feedback, camera/voice modals, UI primitives
├── constants/               # Repair status metadata
├── data/                    # Frontend seed/sample data
├── features/                # Chat, projects, settings, auth, workspaces, lazy-loaded deep-link pages
├── lib/                     # API contracts/client, i18n, language detection, RBAC, security helpers
├── mocks/                   # Isolated mock adapter (mockAdapter.ts)
├── schemas/                 # Zod validation schemas
├── services/                # API service layer
├── stores/                  # Zustand stores (UI preferences & workspace state)
├── types/                   # Shared domain TypeScript interfaces
└── utils/                   # Chat and bug-repair helper functions
```

## Documentation

- [`FRONTEND_ARCHITECTURE.md`](FRONTEND_ARCHITECTURE.md) — Progressive disclosure layout, folder structure, state split, and multilingual/media flows
- [`API_CONTRACTS.md`](API_CONTRACTS.md) — Provisional FastAPI `/api/v1/*` contracts, SSE stream schema, and approval rules
- [`BACKEND_INTEGRATION.md`](BACKEND_INTEGRATION.md) — Swapping mock mode to a real FastAPI backend
- [`SECURITY_AND_PRIVACY.md`](SECURITY_AND_PRIVACY.md) — Frontend UX safeguards vs. backend-required security controls
- [`FRONTEND_TEST_REPORT.md`](FRONTEND_TEST_REPORT.md) — Executed unit, build, lint, and browser verification results
- [`docs/ARCHITECTURE_AND_API.md`](docs/ARCHITECTURE_AND_API.md) — Earlier architecture notes retained for reference

## Mock Development Mode & Limitations

This phase delivers the **frontend only** via an isolated mock adapter (`src/mocks/mockAdapter.ts`). Real FastAPI backend, database persistence, authentication/MFA, OAuth integrations, speech-to-text transcription, PDF OCR/parsing, live ZIP sandbox execution, and real ML training jobs are not implemented here and must be provided by backend engineers. Do not submit real passwords, API keys, private keys, or confidential data during mock preview mode.

## Developer Documentation

- [Local Installation and Setup](docs/LOCAL_SETUP.md)
- [Development Validation Report](docs/VALIDATION.md)

NeuroRepair supports local-first AI processing, optional cloud AI,
repository intelligence, constrained patch generation and
execution-verified repair.
