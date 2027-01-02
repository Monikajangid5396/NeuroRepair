# NeuroRepair Backend

## Architecture

The backend connects the React frontend and Express
local proxy to the Python NeuroRepair AI engine.

- Frontend and Express proxy: port 3000
- FastAPI backend: port 8000
- NeuroRepair AI engine: port 8001
- Local Ollama inference: port 11434

## Backend capabilities

- Registered Python project management
- Repository-specific bug localization
- AI reasoning and numeric evidence validation
- Static patch proposals
- Restricted numeric behavioral verification
- Centralized backend configuration
- Local proxy token authentication
- Optional persistent project storage
- Bounded repair activity tracking

## Security boundaries

The local demo launcher enables strict local proxy
authentication for configured repository operations.

Session tokens remain server-side.

Cloud inference requires explicit enablement.
Imported repositories cannot execute arbitrary source.
Proposed patches are not automatically applied.

Local token authentication is not a multi-user
authentication or authorization system.

## Repair activity API

GET /api/projects/{repository_id}/activity?limit=20

Supported tracked operations:

- localize
- propose-patch
- verify-behavior
- adaptive-repair

Each record contains a request ID, repository ID,
operation, timestamps, status and HTTP status.

The X-NeuroRepair-Request-Id response header is
forwarded through the Express proxy.

Activity records are bounded to 256 entries.
History queries return at most 100 records.

Activity history is session-based and in memory.
It is not a persistent audit database or job queue.

A completed HTTP request does not establish that
a proposed patch is correct.

## Validation

- 180 backend automated tests passed.
- 797 AI engine regression tests previously passed.
- Live proxy authentication validated.
- Persistent project restart recovery validated.
- Repository ID and source fingerprint preserved.
- Project deletion persistence validated.
- Live activity tracking and request ID forwarding validated.

GitHub Actions includes AI engine, backend and
frontend validation jobs.

Remote workflow execution must be verified after push.

## Running locally

From the repository root:

    source ~/.venvs/neurorepair-team/bin/activate
    source ~/.nvm/nvm.sh
    nvm use 24
    export NEUROREPAIR_ENABLE_CLOUD=0
    python scripts/run_local_demo.py

Start Ollama before launching the application.

Temporary project storage is the default.

For optional persistent local project storage:

    python scripts/run_local_demo.py --persist-projects

## Limitations

- No production multi-user authentication.
- No persistent repair activity database.
- No asynchronous repair job queue.
- Real-world localization does not establish
  successful real-world patch repair.
- Imported source execution remains restricted.
