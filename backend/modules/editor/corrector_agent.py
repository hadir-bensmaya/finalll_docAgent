import re
import uuid
from pydantic import BaseModel

from core.llm_client import LLMUnavailableError, call_llm_structured
from modules.editor.rag_service import rag_store
from modules.editor.schemas import IssueContextItem, SuggestedEdit


class CorrectorLLMOutput(BaseModel):
    agent_summary: str
    suggested_edits: list[SuggestedEdit]


SYSTEM_PROMPT = """Tu es l'Agent Rédacteur & Correcteur du système multi-agents DocAgent.
Ton rôle :
1. Corriger les fautes d'orthographe, de grammaire, de typographie et de syntaxe.
2. Reformuler ou simplifier selon la consigne utilisateur.
3. Corriger ou proposer une résolution concrète aux incohérences/informations manquantes signalées.
RÈGLE CRITIQUE POUR LE DIFF :
Pour chaque élément de `suggested_edits`, le champ `original_text` DOIT être une sous-chaîne EXACTE, caractère pour caractère, présente dans le document source fourni. N'invente jamais de texte absent dans `original_text` et évite les modifications redondantes qui se chevauchent.
Réponds exclusivement en JSON valide."""


def filter_applicable_edits(text: str, edits: list[SuggestedEdit]) -> list[SuggestedEdit]:
    """Ne conserve que les propositions dont `original_text` existe exactement dans `text`."""
    valid: list[SuggestedEdit] = []
    seen_originals: set[str] = set()
    for idx, edit in enumerate(edits):
        orig = edit.original_text
        prop = edit.proposed_text
        if not orig or orig == prop or orig in seen_originals:
            continue
        if orig in text:
            seen_originals.add(orig)
            valid.append(
                SuggestedEdit(
                    id=edit.id or f"edit_{uuid.uuid4().hex[:6]}_{idx}",
                    category=edit.category,
                    original_text=orig,
                    proposed_text=prop,
                    reason=edit.reason,
                    confidence=edit.confidence,
                )
            )
    return valid


async def run_corrector_agent(
    document_id: str,
    title: str,
    text: str,
    instruction: str,
    issues: list[IssueContextItem],
) -> tuple[CorrectorLLMOutput, str, int]:
    """Exécute l'Agent Correcteur (RAG + Gemini structuré, avec repli local-nlp)."""
    chunks = rag_store.retrieve(
        document_id=document_id,
        text=text,
        query=instruction,
        title=title,
        top_k=4,
    )
    rag_context = "\n\n".join(f"[{c.chunk_id}] {c.text}" for c in chunks)
    issues_text = (
        "\n".join(
            f"- [{i.type}/{i.severity}] {i.title}: {i.message} (Extrait: {i.excerpt or 'N/A'})"
            for i in issues
        )
        or "Aucune alerte transmise."
    )

    user_prompt = (
        f"Titre : {title}\n"
        f"Consigne utilisateur : {instruction}\n\n"
        f"Alertes de cohérence détectées :\n{issues_text}\n\n"
        f"Passages RAG pertinents :\n{rag_context[:4000]}\n\n"
        f"Document complet (copie exacte requise pour `original_text`) :\n---\n{text[:13000]}\n---"
    )

    try:
        res = await call_llm_structured(
            system_prompt=SYSTEM_PROMPT,
            user_prompt=user_prompt,
            schema=CorrectorLLMOutput,
            temperature=0.2,
        )
        applicable = filter_applicable_edits(text, res.suggested_edits)
        return (
            CorrectorLLMOutput(
                agent_summary=res.agent_summary,
                suggested_edits=applicable,
            ),
            "llm",
            len(chunks),
        )
    except LLMUnavailableError:
        fallback = _heuristic_correct(text=text, instruction=instruction)
        return fallback, "local-nlp", len(chunks)


def _heuristic_correct(text: str, instruction: str) -> CorrectorLLMOutput:
    edits: list[SuggestedEdit] = []

    # 1. Marqueurs TODO / [à compléter]
    for m in re.finditer(r"(\bTODO\b|\bTBD\b|\[à compléter\]|\[a completer\])", text, flags=re.IGNORECASE):
        token = m.group(0)
        if not any(e.original_text == token for e in edits):
            edits.append(
                SuggestedEdit(
                    id=f"edit_{uuid.uuid4().hex[:6]}",
                    category="coherence_fix",
                    original_text=token,
                    proposed_text="À confirmer par le responsable désigné",
                    reason="Remplacement d'un marqueur provisoire par une mention professionnelle claire.",
                    confidence=90.0,
                )
            )

    # 2. Formulations vagues ou familières
    replacements = [
        ("environ pretes bientot", "en cours de finalisation pour le prochain jalon", "simplification", "Formulation plus précise et professionnelle."),
        ("environ prêtes bientôt", "en cours de finalisation pour le prochain jalon", "simplification", "Formulation plus précise et professionnelle."),
        ("pas trop mal", "de manière satisfaisante", "reformulation", "Registre plus formel adapté à un rapport."),
        ("On a vu que", "Les observations montrent que", "reformulation", "Tournure impersonnelle adaptée à un document professionnel."),
        ("L acces", "L'accès", "grammar", "Correction d'apostrophe et d'accentuation."),
    ]
    for orig, prop, cat, reason in replacements:
        if orig in text:
            edits.append(
                SuggestedEdit(
                    id=f"edit_{uuid.uuid4().hex[:6]}",
                    category=cat,  # type: ignore[arg-type]
                    original_text=orig,
                    proposed_text=prop,
                    reason=reason,
                    confidence=88.0,
                )
            )

    # 3. Doubles espaces
    if "  " in text:
        edits.append(
            SuggestedEdit(
                id=f"edit_{uuid.uuid4().hex[:6]}",
                category="grammar",
                original_text="  ",
                proposed_text=" ",
                reason="Suppression d'un double espace typographique.",
                confidence=95.0,
            )
        )

    valid = filter_applicable_edits(text, edits)
    return CorrectorLLMOutput(
        agent_summary=f"Passe locale effectuée selon la consigne « {instruction[:60]} » ({len(valid)} proposition(s)).",
        suggested_edits=valid,
    )
