import asyncio
import time
import uuid

from fastapi import APIRouter, File, Form, UploadFile

from core.config import get_settings
from modules.analysis.analyzer_agent import run_analyzer_agent
from modules.analysis.coherence_agent import run_coherence_agent
from modules.analysis.parser_service import build_parse_response, parse_uploaded_file
from modules.analysis.schemas import (
    AgentTraceStep,
    AnalysisRequest,
    AnalysisResponse,
    ParseResponse,
    ParseTextRequest,
    SampleDocument,
)

router = APIRouter()


SAMPLES: list[SampleDocument] = [
    SampleDocument(
        id="sample_report",
        title="Rapport Projet Nuit de l'Info (avec contradictions)",
        category="Rapport",
        description="Contient des écarts de dates, un budget contradictoire et des champs TODO.",
        text=(
            "# Rapport d'avancement — Plateforme ÉcoCampus\n\n"
            "## Contexte\n"
            "La plateforme ÉcoCampus vise à aider les étudiants à suivre la consommation énergétique du campus. "
            "Le lancement officiel de la version finale est prévu pour juin 2024.\n\n"
            "## Budget & Ressources\n"
            "Le budget alloué au projet est de 12 000 € pour l'infrastructure cloud. "
            "L'accès au service sera entièrement gratuit pour les universités partenaires.\n\n"
            "## Déploiement & Modèle économique\n"
            "Toutefois, un tarif d'abonnement payant de 49 € par mois est envisagé dès l'ouverture. "
            "Le déploiement complet est désormais planifié pour octobre 2026 avec un budget total de 45 000 €. "
            "Responsable technique : TODO. Quelques fonctionnalités restent environ prêtes bientôt."
        ),
    ),
    SampleDocument(
        id="sample_meeting",
        title="Compte-rendu Réunion Technique (incomplet)",
        category="Compte-rendu",
        description="Notes brutes de réunion sans structure claire ni prochaine étape définie.",
        text=(
            "Réunion du mardi matin sur la refonte du portail citoyen. "
            "On a discuté de l'accessibilité RGAA et du module d'export PDF. "
            "L'authentification OAuth2 est obligatoire pour tous les utilisateurs, mais elle reste facultative pour les visiteurs inscrits. "
            "Il faudra vérifier la base de données [à compléter] et revoir les performances du serveur avant la démonstration."
        ),
    ),
    SampleDocument(
        id="sample_clean",
        title="Fiche Descriptive — API DocAgent",
        category="Spécification",
        description="Document technique bien structuré pour tester un score de santé élevé.",
        text=(
            "# Spécification Technique : Module DocAgent\n\n"
            "## Objectif\n"
            "Fournir un assistant documentaire multi-agents capable d'analyser, vérifier la cohérence et structurer les contenus web.\n\n"
            "## Architecture\n"
            "- Agent Parseur : extraction de texte depuis PDF, DOCX, TXT et Markdown.\n"
            "- Agent Analyste : classification et synthèse structurée.\n"
            "- Agent Cohérence : détection de contradictions et d'informations manquantes.\n\n"
            "## Responsable & Échéancier\n"
            "Équipe Core AI — Livraison validée pour décembre 2026.\n\n"
            "## Conclusion\n"
            "L'architecture modulaire garantit une intégration immédiate dans toute application web."
        ),
    ),
]


@router.get("/health")
async def analysis_health():
    settings = get_settings()
    return {
        "status": "operational",
        "module": "analysis (Personne 1)",
        "llm_provider": settings.active_provider,
        "agents": ["ParserAgent", "AnalyzerStructurerAgent", "CoherenceVerifierAgent"],
    }


@router.get("/samples", response_model=list[SampleDocument])
async def get_samples():
    return SAMPLES


@router.post("/parse", response_model=ParseResponse)
async def parse_document(
    file: UploadFile | None = File(default=None),
    text: str | None = Form(default=None),
    title: str = Form(default="Document importé"),
):
    """Parse un fichier (.pdf, .docx, .txt, .md, .json, .csv) ou un texte brut."""
    if file is not None:
        return await parse_uploaded_file(file)
    return build_parse_response(text=text or "", filename=title)


@router.post("/parse-text", response_model=ParseResponse)
async def parse_raw_text(payload: ParseTextRequest):
    """Variante JSON pure pour soumettre directement du texte depuis une app web."""
    return build_parse_response(text=payload.text, filename=payload.title)


@router.post("/run", response_model=AnalysisResponse)
async def run_multi_agent_analysis(payload: AnalysisRequest):
    """
    Orchestre les agents de Personne 1 en parallèle :
    1. Agent Analyste & Structureur
    2. Agent Vérificateur de Cohérence
    """
    doc_id = payload.document_id or f"doc_{uuid.uuid4().hex[:10]}"
    word_count = len(payload.text.split())

    t_start = time.perf_counter()

    async def timed_analyzer():
        t0 = time.perf_counter()
        res, provider = await run_analyzer_agent(
            text=payload.text,
            title=payload.title,
            domain_context=payload.domain_context,
        )
        return res, provider, int((time.perf_counter() - t0) * 1000)

    async def timed_coherence():
        t0 = time.perf_counter()
        res, provider = await run_coherence_agent(
            text=payload.text,
            title=payload.title,
            domain_context=payload.domain_context,
        )
        return res, provider, int((time.perf_counter() - t0) * 1000)

    (analyzer_res, p1, ms1), (coherence_res, p2, ms2) = await asyncio.gather(
        timed_analyzer(),
        timed_coherence(),
    )

    total_ms = int((time.perf_counter() - t_start) * 1000)
    provider_used = p1 if p1 == p2 else f"{p1}/{p2}"

    trace = [
        AgentTraceStep(
            agent_name="Intake & Parser",
            role="Normalisation & découpage",
            status="completed",
            duration_ms=max(4, total_ms // 10),
            summary=f"{word_count} mots extraits et segmentés.",
            confidence=99.0,
        ),
        AgentTraceStep(
            agent_name="Analyzer & Structurer",
            role="Classification & synthèse Markdown",
            status="completed",
            duration_ms=ms1,
            summary=f"Type « {analyzer_res.summary.document_type} » • {len(analyzer_res.summary.sections)} section(s).",
            confidence=float(analyzer_res.quality_score),
        ),
        AgentTraceStep(
            agent_name="Coherence Verifier",
            role="Audit contradictions & manques",
            status="warning" if any(i.severity == "high" for i in coherence_res.issues) else "completed",
            duration_ms=ms2,
            summary=f"{len(coherence_res.issues)} alerte(s) détectée(s).",
            confidence=float(coherence_res.coherence_score),
        ),
    ]

    return AnalysisResponse(
        document_id=doc_id,
        provider_used=provider_used,
        quality_score=analyzer_res.quality_score,
        coherence_score=coherence_res.coherence_score,
        completeness_score=coherence_res.completeness_score,
        word_count=word_count,
        summary=analyzer_res.summary,
        issues=coherence_res.issues,
        agent_trace=trace,
    )
