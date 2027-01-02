
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.proxy_auth import LocalProxyAuthMiddleware

from app.routes.chat import router as chat_router
from app.routes.repositories import router as repositories_router

app = FastAPI(
    title="NeuroRepair API",
    description="AI-powered Bug Repair and Engineering Assistant",
    version="1.0.0"
)

app.add_middleware(LocalProxyAuthMiddleware)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    return {
        "message": "Welcome to NeuroRepair Backend!",
        "status": "running"
    }


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "NeuroRepair API"
    }


app.include_router(chat_router)
app.include_router(repositories_router)

from app.routes.localization import router as localization_router

app.include_router(localization_router)

from app.routes.patches import router as patches_router

app.include_router(patches_router)

from app.routes.verified_repair import router as verified_repair_router

app.include_router(verified_repair_router)


from app.routes.projects import router as projects_router

app.include_router(projects_router)
