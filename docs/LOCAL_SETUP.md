# NeuroRepair - Local Setup

## Requirements

- WSL2 Ubuntu or compatible Linux
- Python 3.12
- Node.js 24
- Git
- Ollama
- Docker
- Optional Groq API key

## Clone Repository

    git clone https://github.com/Monikajangid5396/NeuroRepair.git
    cd NeuroRepair

## Python Setup

    python3.12 -m venv .venv
    source .venv/bin/activate
    python -m pip install -r backend/requirements.txt -r ai-engine/requirements.txt
    python -m pip check

## Frontend Setup

    npm ci

## AI Model Setup

    ollama pull qwen2.5:7b-instruct-q4_K_M

Ensure the Ollama service is running.

## Docker Setup

    docker pull python:3.12-slim
    docker version

## Start Local AI

    export NEUROREPAIR_ENABLE_CLOUD=0
    python scripts/run_local_demo.py

## Run Trusted Repair Demo

    python scripts/run_local_demo.py --enable-execution --smoke

## Optional Cloud AI

    read -rs -p "Groq API key: " GROQ_API_KEY
    echo
    export GROQ_API_KEY
    export GROQ_MODEL="openai/gpt-oss-120b"
    export NEUROREPAIR_ENABLE_CLOUD=1
    python scripts/run_local_demo.py

Never commit API keys.

## Application URLs

- Frontend: http://localhost:3000
- Backend: http://127.0.0.1:8000/docs
- AI Engine: http://127.0.0.1:8001/docs

## Automated Tests

    (cd ai-engine && python -m unittest discover -s tests -q)
    (cd backend && python -m pytest tests -q)
    node --import tsx --test src/services/repairReview.test.ts
    node --import tsx --test src/services/apiProvider.test.ts
    npm run lint
    npm run build

## Verified Results

- 370 AI engine tests passed.
- 59 backend tests passed.
- 24 frontend service tests passed.
- 7 repository import tests passed.
- Total: 460 automated tests passed.
- Real local AI streaming and memory verified.
- Real Groq streaming verified.
- Agent API response verified.
- Docker repair verification passed.
- Original source code remained unchanged.
- No automatic patch application.

## Limitations

- Python-focused repository repair.
- Trusted local demo workflow.
- Cloud AI requires explicit consent.
- Cloud chat uses the approved current prompt.
- Final browser acceptance testing remains pending.
- Independent agent tool execution evidence remains pending.
- Not a production-ready multi-user deployment.

## Browser Project Import

1. Open http://localhost:3000/repositories.
2. Select a local folder in Local Project Registry.
3. Review eligible Python files.
4. Confirm the import.
5. Select Open Repository Chat.
6. Ask questions about the selected project.

Limits:

- Maximum four registered projects per server session.
- Maximum 128 Python files per project.
- Maximum 256 KiB per source file.
- Maximum 2 MiB of source per project.
- Sensitive filenames and excluded directories are filtered.
- Filename filtering does not guarantee secret-free source.
- Registered projects are local and analysis-only.
- Server restart clears temporary projects. Persistent projects are restored when persistence is enabled.
- No automatic source execution or patch application.
- Expired project IDs do not fall back to another repository.
- Non-Python, non-ZIP chat attachments remain incomplete.

## Python Chat Attachments

- Open Chat and select Attach.
- Choose Python source files (local analysis).
- Review the selected files and confirm Import and use in chat.
- Ask questions using the automatically selected repository.
- Complete source bytes are imported, not truncated previews.
- Imported source remains analysis-only. Its retention depends on the selected server storage mode.
- Unsupported attachments and ZIP files remain incomplete.


## ZIP Project Import

- Import a ZIP from the Repositories page or Chat attachments.
- Review and confirm the local project import.
- Select the imported project in Repository Chat.
- Maximum compressed archive size: 2 MiB.
- Maximum archive entries: 512.
- Maximum declared expanded size: 8 MiB.
- Maximum Python source files: 128.
- Maximum individual source file: 256 KiB.
- Maximum imported Python source: 2 MiB.
- Unsafe paths, symbolic links and duplicate paths are rejected.
- Archives are processed without filesystem extraction.
- Sensitive filenames and unsupported files are excluded.
- Filename filtering does not guarantee removal of all secrets.
- Imported projects are analysis-only, with optional local persistence.
- No automatic cloud transfer or source execution.


## Imported Project Repair

Import a Python file, folder or ZIP. Select the imported
project in Chat, open Repair bug, locate the defect and
generate a static patch proposal.

Imported projects cannot execute source or automatically
apply patches. Trusted demo execution remains separate.


## Independent Behavioral Verification

1. Import a supported Python project.
2. Select Repair bug and localize a reported defect.
3. Generate a minimal patch proposal.
4. Open Behavioral Verification below the proposed diff.
5. Provide 2 to 32 independent numeric test cases.
6. Enter positional arguments and expected outputs.
7. Run behavioral checks.
8. Review original and patched results.

Only supported numeric AST constructs are interpreted.
Imported Python modules are not executed.

Behavioral results are not Docker execution verification
and do not automatically approve or apply patches.

## Optional Persistent Project Storage

Temporary mode:

    python scripts/run_local_demo.py

Persistent mode:

    python scripts/run_local_demo.py --persist-projects

Project source is stored locally under
`~/.local/share/neurorepair/projects/`.

The Repositories page displays the actual server storage mode.
Persistent chat attachment imports require additional confirmation.

Persistent source is not encrypted. Review files for confidential
information and secrets before importing. Project deletion and
renaming are available from the Local Project Registry.

Running temporary mode does not load or delete existing persistent
records. Restarting in persistent mode restores saved projects.

## Managing Registered Projects

1. Open http://localhost:3000/repositories.
2. Find the imported project under Local Project Registry.
3. Select Rename to change its display name.
4. Select Delete project to open the confirmation panel.
5. Select Confirm deletion to remove the registered project,
   or Cancel to dismiss the confirmation.

Original source files are never deleted by project management.
Deleted projects cannot be selected for new analyses.

Restart the server to reclaim retired project storage capacity.
Existing conversations are not automatically removed.

## Direct Repair from Repository Chat

1. Import an eligible Python project or ZIP archive.
2. Open Repository Chat for that project.
3. Submit a repository question.
4. Find a successful answer with cited source evidence.
5. Select Investigate and repair.
6. Review the prefilled bug report and selected project.
7. Select Locate bug.
8. Generate a proposed patch.
9. Supply independent numeric behavioral examples.

The action preserves the original project and question even
when the current repository selection has changed.

Older messages without validated citation and linkage metadata
require a fresh repository question.

## Duplicate Project Management

Import Python folders, attachments or ZIP archives normally.

An import with the same normalized project name and identical
source fingerprint returns a duplicate notification.

Select an existing project explicitly rather than creating a
second identical snapshot.

Projects with the same name but different content retain
separate repository IDs. Their labels include those identifiers
when the names would otherwise be ambiguous.

Existing duplicate records are not automatically deleted.


## Numeric Reasoning Workflow

1. Start NeuroRepair in local mode.
2. Import an eligible Python project.
3. Open Repository Chat for the registered project.
4. Ask an explicit numeric question, for example:
   Calculate discount(200,20) in shared.py.
5. Review the numeric answer and cited source.
6. For general AI analysis, inspect any numeric claim audit
   warnings before relying on the diagnosis.

Supported direct numeric questions use restricted AST
interpretation and do not require model inference.

General repository analysis still uses the configured
local model when applicable. Imported source execution
remains disabled.

## Adaptive Neuro-Symbolic Repair Workflow

1. Start the local demo with Ollama available.
2. Import and select a Python project.
3. Submit a bug report with explicit numeric requirements.
4. Localize the defect and generate a patch proposal.
5. Review extracted requirements before importing them.
6. Run behavioral verification.
7. If behavioral verification fails, review the fixed
   test cases and authorize adaptive repair.
8. Inspect neural or symbolic candidate history and results.

Hybrid repair permits one neural refinement request and
one symbolic synthesis request after the initial candidate.

An adaptive run is consumed when started. Generate a fresh
proposal for another run.

Imported project execution remains disabled. Successful
behavioral checks do not automatically approve or apply
a patch.

## Numeric Repair Benchmark V2

Activate the NeuroRepair virtual environment.
Disable cloud inference and use local Ollama.

Validate: `python benchmarks/numeric_repair_v2/validate_dataset.py`

Generate: `python benchmarks/numeric_repair_v2/run_benchmark.py --run-id example-full-01`

Score: `python benchmarks/numeric_repair_v2/score_benchmark.py --run-id example-full-01`

Use unique run identifiers and preserve generated reports.
The smoke flag runs development examples only.
Generated run folders are gitignored.
The supplied resume script is specific to the interrupted V2 run.
