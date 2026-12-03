import re
from pydantic import BaseModel

from core.llm_client import LLMUnavailableError, call_llm_structured
from modules.analysis.parser_service import extract_headings
from modules.analysis.schemas import DocumentSection, StructuredSummary


class AnalyzerAgentOutput(BaseModel):
    quality_score: int
    summary: StructuredSummary


SYSTEM_PROMPT = """Tu es l'Agent Analyste & Structureur du système multi-agents DocAgent.
Ton rôle :
1. Identifier la nature du document (rapport, compte-rendu, fiche descriptive, formulaire, document administratif...).
2. Extraire les entités clés (dates, montants, organisations, responsables, technologies).
3. Évaluer la qualité rédactionnelle et structurelle sur 100 (clarté, structure, précision).
4. Transformer le contenu (même brut ou désorganisé) en une synthèse structurée claire, exploitable et rédigée en Markdown.
Réponds exclusivement en français (ou dans la langue du document) et respecte strictement le schéma JSON."""


async def run_analyzer_agent(
    text: str,
    title: str,
    domain_context: str | None = None,
) -> tuple[AnalyzerAgentOutput, str]:
    """Exécute l'Agent Analyste & Structureur (LLM si disponible, sinon NLP local)."""
    context_note = f"\nContexte de l'application hôte : {domain_context}" if domain_context else ""
    user_prompt = (
        f"Titre fourni : {title}{context_note}\n\n"
        f"Contenu du document à analyser et structurer :\n---\n{text[:14000]}\n---"
    )

    try:
        result = await call_llm_structured(
            system_prompt=SYSTEM_PROMPT,
            user_prompt=user_prompt,
            schema=AnalyzerAgentOutput,
            temperature=0.2,
        )
        return result, "llm"
    except LLMUnavailableError:
        return _heuristic_analyze(text=text, title=title), "local-nlp"


def _classify_document(text: str) -> str:
    lower = text.lower()
    if any(k in lower for k in ["ordre du jour", "participants", "réunion", "compte-rendu", "compte rendu", "décisions"]):
        return "Compte-rendu de réunion"
    if any(k in lower for k in ["budget", "rapport", "bilan", "résultats", "conclusion", "objectif"]):
        return "Rapport d'activité / projet"
    if any(k in lower for k in ["formulaire", "nom :", "prénom :", "email :", "signature", "attestation"]):
        return "Document administratif / Formulaire"
    if any(k in lower for k in ["architecture", "api", "fonctionnalité", "spécification", "module"]):
        return "Fiche technique / Spécification"
    return "Document informatif"


def _extract_entities(text: str) -> list[str]:
    entities: list[str] = []
    # Dates / années
    dates = re.findall(r"\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|20\d{2})\b", text)
    for d in dates[:4]:
        entities.append(f"Date: {d}")
    # Montants
    amounts = re.findall(r"\b\d[\d\s.,]*\s?(?:€|EUR|euros|\$|%)\b", text, flags=re.IGNORECASE)
    for a in amounts[:4]:
        entities.append(f"Valeur: {a.strip()}")
    # Acronymes / sigles
    acronyms = re.findall(r"\b[A-Z]{2,6}\b", text)
    for ac in dict.fromkeys(acronyms):
        if ac not in {"TODO", "TBD", "XXX"}:
            entities.append(f"Sigle: {ac}")
        if len(entities) >= 10:
            break
    # Emails
    emails = re.findall(r"[\w.+-]+@[\w-]+\.[\w.-]+", text)
    for em in emails[:2]:
        entities.append(f"Contact: {em}")
    return list(dict.fromkeys(entities))[:10]


def _split_sentences(text: str) -> list[str]:
    cleaned = re.sub(r"\s+", " ", text).strip()
    parts = re.split(r"(?<=[.!?])\s+", cleaned)
    return [p.strip() for p in parts if len(p.strip()) > 15]


def _heuristic_analyze(text: str, title: str) -> AnalyzerAgentOutput:
    doc_type = _classify_document(text)
    headings = extract_headings(text)
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text.strip()) if p.strip()]
    sentences = _split_sentences(text)
    entities = _extract_entities(text)

    # Synthèse exécutive à partir des phrases les plus informatives
    if sentences:
        exec_summary = " ".join(sentences[:2])
        if len(exec_summary) > 340:
            exec_summary = exec_summary[:337].rstrip() + "..."
    else:
        exec_summary = text.strip()[:260]

    # Points clés extraits dynamiquement
    key_points: list[str] = []
    for p in paragraphs:
        for line in p.splitlines():
            s = line.strip()
            if s.startswith(("-", "*", "•")) and len(s) > 6:
                key_points.append(s.lstrip("-*• ").strip())
    if len(key_points) < 3:
        for s in sentences:
            if s not in key_points and len(s) <= 180:
                key_points.append(s)
            if len(key_points) >= 5:
                break
    key_points = key_points[:5] or ["Contenu textuel détecté prêt pour structuration."]

    # Sections structurées
    sections: list[DocumentSection] = []
    if headings:
        for idx, h in enumerate(headings[:6]):
            matching_para = next((p for p in paragraphs if h in p), "")
            body = matching_para.replace(h, "").strip()
            comp = "complete" if len(body) > 80 else ("partial" if len(body) > 20 else "missing")
            sections.append(
                DocumentSection(
                    heading=h,
                    summary=(body[:180] + "...") if len(body) > 180 else (body or f"Section {idx + 1} détectée sans contenu détaillé."),
                    completeness=comp,
                )
            )
    else:
        for idx, p in enumerate(paragraphs[:5]):
            first_line = p.splitlines()[0][:55].rstrip(".,;:")
            sections.append(
                DocumentSection(
                    heading=f"Section {idx + 1} — {first_line}",
                    summary=(p[:180] + "...") if len(p) > 180 else p,
                    completeness="complete" if len(p) > 90 else "partial",
                )
            )

    # Calcul dynamique du score de qualité
    words = re.findall(r"\b\w+\b", text)
    score = 72
    if headings:
        score += 10
    if len(paragraphs) >= 3:
        score += 6
    if len(words) >= 60:
        score += 5
    if any(k in text.lower() for k in ["conclusion", "synthèse", "prochaines étapes", "objectif"]):
        score += 5
    if re.search(r"\b(TODO|TBD|XXX|\?\?\?)\b", text, flags=re.IGNORECASE):
        score -= 12
    long_sentences = [s for s in sentences if len(s.split()) > 42]
    score -= min(15, len(long_sentences) * 5)
    quality_score = max(25, min(98, score))

    # Génération Markdown structuré
    md_lines = [
        f"# {title}",
        f"> **Type détecté :** {doc_type}  ",
        f"> **Volume :** {len(words)} mots • {len(sections)} section(s) structurée(s)",
        "",
        "## Synthèse Exécutive",
        exec_summary,
        "",
        "## Points Clés Identifiés",
    ]
    for kp in key_points:
        md_lines.append(f"- {kp}")

    md_lines.append("")
    md_lines.append("## Structure Organisée")
    for sec in sections:
        badge = "✅" if sec.completeness == "complete" else ("⚠️" if sec.completeness == "partial" else "❌")
        md_lines.append(f"### {badge} {sec.heading}")
        md_lines.append(sec.summary)
        md_lines.append("")

    if entities:
        md_lines.append("## Entités & Données Extraits")
        md_lines.append(", ".join(f"`{e}`" for e in entities))

    summary_obj = StructuredSummary(
        document_type=doc_type,
        title=title,
        executive_summary=exec_summary,
        key_points=key_points,
        entities=entities,
        sections=sections,
        structured_markdown="\n".join(md_lines).strip(),
    )
    return AnalyzerAgentOutput(quality_score=quality_score, summary=summary_obj)
