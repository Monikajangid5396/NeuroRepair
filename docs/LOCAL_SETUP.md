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
- 15 frontend service tests passed.
- 7 repository import tests passed.
- Total: 451 automated tests passed.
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
