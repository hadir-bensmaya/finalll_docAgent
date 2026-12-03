from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from core.config import get_settings
from modules.analysis.router import router as analysis_router
from modules.editor.router import router as editor_router

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Système multi-agents intelligent d'analyse, vérification de cohérence, structuration et édition documentaire.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routes Personne 1 : Ingestion, Analyse, Cohérence & Synthèse
app.include_router(analysis_router, prefix="/api/analysis", tags=["Analysis (Personne 1)"])

# Routes Personne 2 : RAG, Assistant Chat, Correction Diff & Export
app.include_router(editor_router, prefix="/api/editor", tags=["Editor & RAG (Personne 2)"])


@app.get("/api/health")
async def root_health():
    return {
        "status": "operational",
        "service": settings.app_name,
        "llm_provider": settings.active_provider,
        "modules": {
            "analysis": "ready",
            "editor": "stub-ready-for-personne-2",
        },
    }
