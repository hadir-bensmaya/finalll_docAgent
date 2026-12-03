import uuid
from fastapi import APIRouter, Response

from core.config import get_settings
from modules.editor.chat_agent import run_chat_agent
from modules.editor.corrector_agent import run_corrector_agent
from modules.editor.export_service import export_document
from modules.editor.rag_service import rag_store
from modules.editor.schemas import (
    ChatRequest,
    ChatResponse,
    CorrectRequest,
    CorrectResponse,
    ExportRequest,
    IndexRequest,
    IndexResponse,
)

router = APIRouter()


@router.get("/health")
async def editor_health():
    settings = get_settings()
    return {
        "status": "operational",
        "module": "editor & rag (Personne 2)",
        "llm_provider": settings.active_provider,
        "agents": [
            "RAGRetrieverAgent",
            "CorrectorDiffAgent",
            "ConversationalChatAgent",
            "MultiFormatExporter",
        ],
    }


@router.post("/index", response_model=IndexResponse)
async def index_document(payload: IndexRequest):
    """Indexe le document (et d'éventuels documents de référence) dans le RAG."""
    doc_id = payload.document_id or f"doc_{uuid.uuid4().hex[:10]}"
    count = rag_store.ensure_indexed(
        document_id=doc_id,
        text=payload.text,
        title=payload.title,
        reference_docs=payload.reference_docs,
    )
    return IndexResponse(document_id=doc_id, chunks_count=count, status="indexed")


@router.post("/correct", response_model=CorrectResponse)
async def correct_document(payload: CorrectRequest):
    """Génère des propositions de correction / reformulation avec aperçu Diff."""
    doc_id = payload.document_id or f"doc_{uuid.uuid4().hex[:10]}"
    result, provider, chunks_used = await run_corrector_agent(
        document_id=doc_id,
        title=payload.title,
        text=payload.text,
        instruction=payload.instruction,
        issues=payload.issues,
    )
    return CorrectResponse(
        document_id=doc_id,
        provider_used=provider,
        rag_chunks_used=chunks_used,
        agent_summary=result.agent_summary,
        suggested_edits=result.suggested_edits,
    )


@router.post("/chat", response_model=ChatResponse)
async def chat_with_document(payload: ChatRequest):
    """Assistant conversationnel en langage naturel adossé au RAG et aux Diffs."""
    doc_id = payload.document_id or f"doc_{uuid.uuid4().hex[:10]}"
    result, provider, sources = await run_chat_agent(
        document_id=doc_id,
        title=payload.title,
        text=payload.text,
        message=payload.message,
        history=payload.history,
        issues=payload.issues,
    )
    return ChatResponse(
        document_id=doc_id,
        provider_used=provider,
        reply=result.reply,
        rag_sources=sources,
        suggested_edits=result.suggested_edits,
    )


@router.post("/export")
async def export_final_document(payload: ExportRequest):
    """Exporte le document final validé en PDF, DOCX, Markdown ou JSON."""
    content, media_type, filename = export_document(payload)
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
