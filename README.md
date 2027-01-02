# NeuroRepair — Universal AI Assistant & Engineering Platform (Frontend)


<!-- NEUROREPAIR_CURRENT_STATUS_START -->

## Current Implementation Status

NeuroRepair is a research-oriented AI software maintenance
platform combining neuro-symbolic context pruning,
evidence-grounded bug localization, constrained patch
generation and execution-verified repair.

### Features

- Local Qwen assistant with conversation memory.
- Optional consent-based Groq integration.
- Python AST, symbol and dependency analysis.
- Evidence-grounded repository chat.
- Symbolic arithmetic defect analysis.
- Isolated multi-project registry.
- Python file, folder and ZIP archive imports.
- Imported project bug localization.
- Imported project minimal patch generation.
- Independent numeric behavioral verification.
- Human-reviewed requirement extraction from bug reports.
- Failure-guided adaptive neural patch refinement.
- Ollama JSON-schema-constrained refinement responses.
- Restricted symbolic output-bound patch synthesis.
- Bounded hybrid neural-symbolic repair with attempt tracking.
- Hardened trusted demo Docker execution verification.
- Human review and verified patch export.

### Architecture

React frontend -> Node.js proxy -> FastAPI backend ->
Python AI engine -> Repository indexing -> Context pruning ->
Bug localization -> Qwen inference -> Patch validation ->
Human review.

### Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Local proxy | Node.js, Express |
| Backend | Python, FastAPI |
| Repository intelligence | Python AST, SQLite indexing |
| Local AI | Ollama, Qwen 2.5 7B Instruct |
| Optional cloud AI | Groq |
| Trusted execution verification | Docker, Python tests |
| Version control | Git, GitHub |

### Project Structure

- ai-engine/ : Repository intelligence and AI repair engine.
- backend/ : FastAPI services.
- src/ : React frontend.
- scripts/ : Startup and repository import utilities.
- docs/ : Installation and validation documentation.
- server.ts : Local frontend and API proxy.

### Installation

Requirements: Python 3.12, Node.js 24, Git and Ollama.
Docker is required for trusted execution verification.

    git clone https://github.com/Monikajangid5396/NeuroRepair.git
    cd NeuroRepair
    git switch feature/team-integration
    python3.12 -m venv .venv
    source .venv/bin/activate
    python -m pip install -r backend/requirements.txt -r ai-engine/requirements.txt
    npm ci
    ollama pull qwen2.5:7b-instruct-q4_K_M

Ensure Ollama is running, then start the application:

    export NEUROREPAIR_ENABLE_CLOUD=0
    python scripts/run_local_demo.py

Frontend: http://localhost:3000

See [Local Setup](docs/LOCAL_SETUP.md).

### Imported Project Repair

1. Import Python files, a folder or ZIP archive.
2. Select the registered project.
3. Describe the bug and expected behavior.
4. Open Repair bug and select Locate bug.
5. Review ranked functions and cited evidence.
6. Generate and review the proposed patch.

### Test Results

| Component | Passed |
|---|---:|
| AI engine | 676 |
| Backend | 94 |
| Frontend | 148 |
| Repository import | 7 |
| Total | 925 |

TypeScript and production build passed.

Live Qwen testing successfully localized and proposed
a correct percentage-discount patch for an imported project.

See [Validation](docs/VALIDATION.md).

### Execution Verification Security

- Network-disabled Docker containers.
- Non-root execution with dropped Linux capabilities.
- Read-only filesystem and bounded temporary storage.
- CPU, memory, process and execution-time limits.
- Separate baseline and patched snapshots.
- Discovered and executed test identity consistency checks.
- Strict duplicate and malformed result rejection.
- Bounded execution output.
- Protection against accidental test-file modification.

Live trusted-demo verification passed: the baseline had
one error across five tests, and the patched baseline
test suite passed all five tests.

These safeguards do not guarantee authentic test results
from malicious uploaded code. Imported project execution
remains disabled.

### Independent Behavioral Verification

Imported projects support restricted AST-based behavioral
analysis of simple numeric functions.

- Server-issued proposal identifiers.
- Exact project and proposal binding.
- Original source SHA256 revalidation.
- Independent user-defined input and expected output cases.
- Baseline and patched expression comparison.
- No eval, exec or imported Python module execution.
- No automatic patch application or repair approval.

Live inventory project experiment:

| Input | Expected | Original | Patched |
|---|---:|---:|---:|
| 200, 20 | 160 | 180 | 160 |
| 500, 10 | 450 | 490 | 450 |
| 250, 100 | 0 | 150 | 0 |
| 800, 0 | 800 | 800 | 800 |

The original function passed one of four supplied cases.
The proposed function passed all four cases.

This result is restricted behavioral evidence, not full
Python semantics or Docker-based execution verification.
The supported subset excludes imports, arbitrary calls,
external dependencies and general-purpose source execution.

### Security and Limitations

- Imported projects remain isolated. Storage is temporary by default, with optional private local persistence.
- Source filenames are filtered for known sensitive names.
- Filename filtering does not guarantee secret-free source.
- No automatic cloud transfer or patch application.
- Imported project Docker execution verification is pending.
- Trusted demo execution is available separately.
- Some frontend features remain previews.
- Research benchmark evaluations are pending.
- Not a production-ready multi-user deployment.

### Branches

- main: Stable checkpoint.
- feature/team-integration: Latest development implementation.

### Neuro-Symbolic Reasoning Consistency

NeuroRepair combines local model inference with bounded,
evidence-grounded numeric reasoning.

Implemented capabilities:

- Independent audit of explicit numeric model claims.
- Supported, contradicted and inconclusive claim statuses.
- Exact cited-source resolution and complete-function checks.
- Restricted AST interpretation of supported numeric questions.
- Direct symbolic answers without model inference.
- Bounded long-query retrieval compaction.
- Explicit numeric contradiction warnings in the frontend.
- Preservation of existing source snapshots.

#### Live reasoning experiment

A local Qwen 2.5 7B response incorrectly claimed that the
original discount(500,10) function returns 450.
The symbolic validator independently calculated 490 and
reported the claim as contradicted.

The subsequent direct symbolic reasoning experiment passed
all four supplied numeric cases without invoking the model.

| Input | Original result | API latency |
|---|---:|---:|
| 200, 20 | 180 | 46.3 ms |
| 500, 10 | 490 | 37.7 ms |
| 250, 100 | 150 | 37.8 ms |
| 800, 0 | 800 | 38.5 ms |

Mean observed request latency: 40.075 ms.

These measurements cover one synthetic Python fixture and
four local requests. They are not general performance or
accuracy benchmarks.

#### Current limitations

- Numeric questions must match supported explicit formats.
- Only restricted numeric AST semantics are interpreted.
- General natural-language reasoning is not fully verified.
- Model-generated claims may be missing or inconclusive.
- Long-query acceptance does not guarantee answer correctness.
- Separate numeric audit metadata is not included in Markdown
  conversation exports.
- Imported Python source is not executed.
- Numeric checks do not constitute execution verification,
  business-rule validation or automatic patch approval.


### Adaptive Neuro-Symbolic Repair

Imported Python projects support a bounded hybrid repair
workflow for restricted numeric functions.

1. Extract explicit expected outputs from the bug report.
2. Require human review of independent behavioral cases.
3. Validate and check the initial AI candidate.
4. Generate failure feedback from actual baseline and
   candidate results.
5. Request structured local Qwen refinement.
6. Use restricted symbolic fallback when eligible.
7. Independently recheck the resulting candidate.
8. Display patch origin, behavioral results and budgets.

The hybrid controller permits at most three distinct
checked candidates, including the initial candidate,
one neural refinement request and one symbolic synthesis
request.

Original source identity and reviewed test cases remain
fixed throughout repair. Duplicate candidates are rejected.

#### Live hybrid validation

Local Qwen 2.5 7B repeated a previously failed candidate.
The controller rejected that duplicate and invoked the
symbolic output-bound repair engine.

| Arguments | Expected | Original | Initial AI | Symbolic |
|---|---:|---:|---:|---:|
| 200, 20 | 160 | 180 | 160 | 160 |
| 500, 10 | 450 | 490 | 450 | 450 |
| 250, 120 | 0 | 130 | -50 | 0 |
| 800, -10 | 800 | 810 | 880 | 800 |

The live controlled experiment checked two distinct
candidates, used one neural request and one symbolic
request, and passed all four reviewed cases.

Observed neural inference time: 11.384 seconds.
Observed symbolic synthesis time: 0.001549 seconds.
Observed complete adaptive loop: 11.389 seconds.

The separate symbolic feasibility experiment passed seven
additional held-out examples. Browser acceptance also
passed all four reviewed cases with a fresh imported project.

#### Limitations

- Symbolic synthesis supports a restricted numeric
  output-bound template, not arbitrary Python repairs.
- Supplied examples do not establish general correctness.
- Held-out examples belong to one synthetic repair problem.
- These timings are not general comparative benchmarks.
- Repository chat may abstain when evidence is insufficient.
- Imported source is never executed or automatically modified.
- Behavioral success is not Docker execution verification
  or patch approval.
- Research-scale benchmark evaluation remains pending.
- Vite configuration and bundle-size warnings remain.


<!-- NEUROREPAIR_CURRENT_STATUS_END -->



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

## Persistent Local Project Storage

NeuroRepair supports two project storage modes:

| Storage mode | Behaviour |
|---|---|
| Temporary (default) | Registered projects are removed when the registry closes |
| Persistent (opt-in) | Imported projects are restored after server restart |

Enable persistent project storage:

    python scripts/run_local_demo.py --persist-projects

Persistent source records are stored under:

    ~/.local/share/neurorepair/projects/

Implemented safeguards:

- Stable repository identifiers across restarts.
- Exact source-byte preservation and SHA-256 integrity checks.
- Private directory and file permissions.
- Bounded project and source storage.
- Exclusive registry writer locking.
- Atomic record replacement.
- Validation of stored records before restoration.
- No automatic fallback when persistent storage fails.
- Authenticated local storage-status API.
- Frontend storage mode indicator.
- Additional confirmation before persistent chat attachment import.
- Imported source execution remains disabled.

Live server restart, project restoration, source integrity,
restored-project analysis and local API authorization were verified.

Limitations: persistent source is not encrypted and the registry
remains limited to four projects. SHA-256 checks are not a substitute
for authenticated storage against same-user modifications.
Crash and sudden power-loss recovery are not fully validated.
Project renaming and deletion are implemented. Proposal persistence remains pending.
Manual browser confirmation interaction testing is not recorded
as completed.

## Local Project Lifecycle Management

Registered projects can be managed through the Repositories page.

Implemented operations:

- View registered source inventory.
- Open repository-specific AI chat.
- Rename projects without changing repository identifiers.
- Preserve source bytes and fingerprints during renaming.
- Remove registered projects with explicit confirmation.
- Remove persistent project records.
- Reject unknown project identifiers and unauthorized actions.
- Preserve unrelated projects and original uploaded files.

Project names and deletion state survive server restart in
persistent storage mode.

Deletion removes the registered project and its persistent record.
Temporary working snapshots remain until registry shutdown so
existing analysis operations are not interrupted. Their capacity
is reclaimed after server restart.

Deletion does not remove existing conversations or provide
cryptographic secure erasure.

Live rename persistence, direct API deletion, post-restart absence
and preservation of the original test ZIP were verified.
The inline browser confirmation was implemented and compiled;
the final registry check alone does not establish every browser
interaction.

## Direct Chat-to-Repair Workflow

Successful evidence-grounded imported repository chat
responses now provide an Investigate and repair action.

- Explicit assistant-to-user message linkage.
- Validated source citation metadata.
- Repair context bound to the original repository ID.
- Original question prefilled in the bug localization form.
- Reuses constrained patch generation and numeric behavioral checks.
- Rejects missing, ambiguous and cross-project message linkage.
- General chat and cloud responses cannot initiate this workflow.
- Uncited, failed and legacy responses without validated metadata
  cannot initiate message-specific repair.
- Expired project IDs never fall back to another repository.
- No automatic source modification or patch application.

### Live acceptance

Two imported projects containing the same filename, shared.py,
were analyzed independently.

The inventory project targeted discount(), while the calculator
project targeted divide().

The inventory repair reproduced three failing numeric cases.
The proposed percentage-discount patch passed all four supplied
behavioral cases.

Behavioral checks use restricted AST interpretation, not arbitrary
Python execution or Docker-based execution verification.

LLM diagnoses may still contain incorrect reasoning. Behavioral
checks validate supplied examples, not general program correctness.

## Intelligent Project Identity Management

NeuroRepair calculates deterministic SHA-256 project fingerprints
from sorted relative file paths, file sizes and source hashes.

### Implemented capabilities

- Exact duplicate detection using project name and source fingerprint.
- Concurrent duplicate registration protection.
- Duplicate detection before capacity rejection.
- Distinct identities for same-name projects with different source.
- Independent identities for identical code under different names.
- Fingerprint reconstruction after persistent storage restoration.
- Existing repository IDs and legacy duplicate records preserved.
- Structured duplicate-project API responses.
- Validated metadata forwarding through the backend proxy.
- Explicit existing-project selection interface.
- Distinguishable labels for same-name source snapshots.

### Live validation

Two projects with the same name and the same filename, shared.py,
were imported. One contained addition and the other multiplication.

Duplicate registration returned HTTP 409 with the respective
existing repository ID. Project inventory remained unchanged.

Both source SHA-256 fingerprints matched their original files.
Repository analysis correctly distinguished addition from
multiplication.

Browser display of distinct repository identifiers was observed.
The reuse interface is implemented and client-tested.

### Team responsibilities

Person 1: AI engine, project fingerprinting, persistent identity,
source integrity and registry security tests.

Person 2: API integration, frontend project selection, duplicate
metadata validation and client regression testing.

Imported projects remain local and analysis-only. Duplicate handling
does not execute source code, overwrite existing projects or
automatically merge historical records.

## Numeric Repair Benchmark V2

Optional scope-aware generation, symbolic normalization
and normalized adaptive refinement are implemented.

Benchmark: 30 synthetic tasks, 240 numeric examples,
five configurations and 150 strategy evaluations.

Model: qwen2.5:7b-instruct-q4_K_M

| Strategy | Held-out repairs | Success rate | Model requests |
|---|---:|---:|---:|
| general | 14/24 | 58.33% | 29 |
| scope_aware | 10/24 | 41.67% | 26 |
| normalized | 15/24 | 62.50% | 26 |
| adaptive_neural | 16/24 | 66.67% | 30 |
| full_neuro_symbolic | 16/24 | 66.67% | 29 |

Normalization recovered five additional repairs using
paired responses without additional model requests.

Full neuro-symbolic repair achieved 16/24 held-out
successes, equal to adaptive neural repair.

Limitations: one search-query infrastructure failure,
two full-hybrid visible-only repairs, synthetic data,
restricted AST verification and resumed execution.

No arbitrary source execution or automatic patch application.
These results do not establish real-world repair accuracy.
Optional normalization is not yet enabled in the existing UI.

## AI/ML Research and Experimental Evaluation

NeuroRepair incorporates a resource-efficient neuro-symbolic
AI engine designed for repository-level bug localization,
evidence-grounded diagnosis, constrained patch generation,
and bounded behavioral verification.

### AI/ML capabilities

- AST-based source analysis and function localization.
- Robust, bounded repository source admission.
- Lexical and symbolic reciprocal rank fusion.
- Hierarchical file-to-function localization.
- Static test-guided evidence extraction.
- Verified source context construction.
- Constrained local LLM reranking.
- Symbolic numeric expression normalization.
- Failure-guided adaptive patch refinement.
- Candidate identity and source integrity validation.
- Restricted numeric behavioral verification.

Experimental localization configurations are available in
the research engine and benchmark harness.

### AI/ML technology stack

| Component | Technology |
|---|---|
| AI engine | Python 3.12 |
| Local language model | Qwen 2.5 7B Instruct Q4_K_M |
| Model serving | Ollama |
| Symbolic analysis | Python AST |
| Ranking | Lexical retrieval and reciprocal rank fusion |
| API layer | FastAPI |
| Testing | unittest and pytest |
| Experimental isolation | Docker |
| Validated GPU | NVIDIA RTX 4060 8 GB |

### Research evaluation

| Metric | Result |
|---|---:|
| AI engine regression tests passed | 797 |
| Backend regression tests passed | 94 |
| Synthetic repair benchmark tasks | 42 |
| Numeric test examples | 312 |
| Real-world BugsInPy tasks | 50 |
| Python projects evaluated | 10 |
| Independent holdout tasks | 30 |
| Real-world strategy evaluations | 550 |
| Real-world LLM model requests | 85 |

### Independent holdout localization results

| Configuration | File Top-1 | File Top-5 | File MRR@10 | Function MRR@10 |
|---|---:|---:|---:|---:|
| Original NeuroRepair | 16.67% | 20.00% | 0.1778 | 0.0000 |
| Lexical baseline | 70.00% | 96.67% | 0.8115 | N/A |
| Robust NeuroRepair | 50.00% | 76.67% | 0.6111 | 0.0111 |
| Hybrid RRF | 70.00% | 96.67% | 0.8278 | N/A |
| Test-Guided Lexical | 73.33% | 96.67% | 0.8444 | N/A |
| Test-Guided Robust | 66.67% | 73.33% | 0.6889 | 0.1040 |
| Proposed Test-Guided Hybrid | 73.33% | 93.33% | 0.8389 | 0.1023 |
| LLM File Reranking | 60.00% | 93.33% | 0.7400 | N/A |
| LLM Function Reranking | 73.33% | 93.33% | 0.8389 | 0.0995 |

All 30 eligible holdout tasks, including analysis failures,
are retained in the evaluation denominators.

The proposed hybrid pipeline improves file-level Top-1
localization from 16.67% to 73.33% relative to the original
NeuroRepair engine. Strong test-guided lexical retrieval
remains competitive and achieves a slightly higher file MRR.

### Reproducible research artifacts

- [Independent holdout evaluation](benchmarks/realworld_localization_holdout/README.md)
- [Frozen research protocol](benchmarks/realworld_localization_holdout/protocol.json)
- [Development evaluation results](benchmarks/realworld_localization_holdout/results/development_summary.json)
- [Holdout evaluation results](benchmarks/realworld_localization_holdout/results/holdout_summary.json)
- [Statistical reproduction script](benchmarks/realworld_localization_holdout/analyze_results.py)

To independently recalculate the exported evaluation metrics:

    python3 benchmarks/realworld_localization_holdout/analyze_results.py

### Research limitations

- Function-level localization remains an open challenge.
- Large repositories can exceed symbolic analysis budgets.
- Local LLM reranking does not consistently improve retrieval.
- Real-world localization results do not establish successful
  real-world patch repair.
- Experimental benchmark capabilities are not necessarily
  exposed through every application interface.
- Localization experiments do not execute arbitrary
  third-party source code.

NeuroRepair is an evaluated research prototype rather than a
fully autonomous production-grade software repair system.

## Backend Integration and Security

The FastAPI backend provides authenticated local API
integration, validated AI reasoning metadata, project
storage, and bounded repair activity tracking.

- 180 passing backend automated tests.
- Local proxy security and request ID forwarding.
- Verified project persistence and deletion.
- Session-based repair activity history.
- Automated full-stack CI configuration.

See the [backend documentation](backend/README.md)
for setup, API details and security limitations.

## Real Frontend API Integration

The frontend supports registered Python repository workflows
using the local NeuroRepair backend and AI engine.

### Implemented capabilities

- Local Python folder and ZIP project registration.
- ZIP drag-and-drop selection with explicit import confirmation.
- Registered project management and source inventory.
- Repository-specific bug localization.
- Ranked suspicious files and functions.
- Structured source evidence and diagnosis citations.
- Proposed patch generation and unified diff visualization.
- Restricted numeric behavioral verification.
- Dynamic baseline and candidate verification metrics.
- Explicit analysis-only and execution safety indicators.

### Frontend validation

- 173 automated frontend tests passed.
- TypeScript validation passed.
- Production build passed.
- Live local Qwen repair workflow verified on a numeric test project.
- Baseline: 1 of 4 supplied cases passed.
- Candidate: 4 of 4 supplied cases passed.

These behavioral results apply only to the supplied test cases.
They do not establish general patch correctness.

Imported source execution remains disabled.
Candidate patches are not automatically applied.

### Running the application

Start local Ollama with the configured Qwen model and activate
the project Python and Node environments.

Run `python scripts/run_local_demo.py` from the repository root.

- Frontend: http://localhost:3000
- Backend documentation: http://127.0.0.1:8000/docs
- AI engine documentation: http://127.0.0.1:8001/docs
