import re
import uuid
from pydantic import BaseModel

from core.llm_client import LLMUnavailableError, call_llm_structured
from modules.analysis.schemas import IssueItem


class CoherenceAgentOutput(BaseModel):
    coherence_score: int
    completeness_score: int
    issues: list[IssueItem]


SYSTEM_PROMPT = """Tu es l'Agent Vérificateur de Cohérence du système multi-agents DocAgent.
Ton rôle est d'auditer rigoureusement le document pour détecter :
1. Les CONTRADICTIONS internes (dates incompatibles, chiffres ou budgets qui divergent, affirmations opposées entre le début et la fin).
2. Les INFORMATIONS MANQUANTES (objectifs absents, responsables non nommés, budget/délai manquant, marqueurs TODO/XXX, conclusion absente).
3. Les AMBIGUÏTÉS ou problèmes de QUALITÉ rédactionnelle (termes flous dans un cadre formel, phrases trop longues, répétitions).
Pour chaque anomalie, cite un extrait exact (`excerpt`) quand il existe dans le texte, et propose une solution concrète (`suggestion`).
Réponds exclusivement en JSON valide."""


async def run_coherence_agent(
    text: str,
    title: str,
    domain_context: str | None = None,
) -> tuple[CoherenceAgentOutput, str]:
    """Exécute l'Agent Vérificateur de Cohérence (LLM si disponible, sinon moteur heuristique)."""
    context_note = f"\nContexte de l'application hôte : {domain_context}" if domain_context else ""
    user_prompt = (
        f"Titre : {title}{context_note}\n\n"
        f"Texte à auditer :\n---\n{text[:14000]}\n---"
    )

    try:
        result = await call_llm_structured(
            system_prompt=SYSTEM_PROMPT,
            user_prompt=user_prompt,
            schema=CoherenceAgentOutput,
            temperature=0.1,
        )
        return result, "llm"
    except LLMUnavailableError:
        return _heuristic_coherence_check(text=text), "local-nlp"


def _make_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:6]}"


def _heuristic_coherence_check(text: str) -> CoherenceAgentOutput:
    issues: list[IssueItem] = []
    lower = text.lower()
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", text) if s.strip()]

    # 1. Détection de marqueurs explicites d'information manquante (TODO, TBD, [...], ???)
    placeholder_matches = re.finditer(
        r"(\bTODO\b|\bTBD\b|\bXXX\b|\[\.{2,}\]|\[à compléter\]|\?\?\?)",
        text,
        flags=re.IGNORECASE,
    )
    seen_placeholders: set[str] = set()
    for match in placeholder_matches:
        token = match.group(0)
        if token.lower() in seen_placeholders:
            continue
        seen_placeholders.add(token.lower())
        start = max(0, match.start() - 35)
        end = min(len(text), match.end() + 45)
        issues.append(
            IssueItem(
                id=_make_id("miss"),
                type="missing_info",
                severity="high",
                title=f"Information non complétée ({token})",
                message=f"Le marqueur provisoire « {token} » indique une donnée laissée vide avant finalisation.",
                excerpt=text[start:end].strip(),
                suggestion="Remplacer ce marqueur par la donnée définitive ou supprimer la mention provisoire.",
                location_hint="Texte provisoire",
            )
        )

    # 2. Détection de contradictions de dates / années (ex: livraison 2024 vs 2026)
    year_contexts: list[tuple[int, str]] = []
    for sent in sentences:
        for y in re.findall(r"\b(20\d{2})\b", sent):
            year_contexts.append((int(y), sent))
    unique_years = sorted({y for y, _ in year_contexts})
    if len(unique_years) >= 2 and (unique_years[-1] - unique_years[0]) >= 2:
        # Vérifie si deux phrases parlent d'échéance/livraison/lancement/projet avec des années éloignées
        milestone_words = ["livraison", "lancement", "prévu", "déploiement", "échéance", "fin", "clôture", "version"]
        milestone_years = [
            (y, s) for y, s in year_contexts if any(mw in s.lower() for mw in milestone_words)
        ]
        if len({y for y, _ in milestone_years}) >= 2:
            y_min = min(milestone_years, key=lambda x: x[0])
            y_max = max(milestone_years, key=lambda x: x[0])
            issues.append(
                IssueItem(
                    id=_make_id("cont"),
                    type="contradiction",
                    severity="high",
                    title=f"Incohérence temporelle détectée ({y_min[0]} vs {y_max[0]})",
                    message=(
                        f"Le document mentionne des échéances divergentes ({y_min[0]} et {y_max[0]}) "
                        f"pour des jalons du même projet."
                    ),
                    excerpt=f"« {y_min[1][:90]} » ↔ « {y_max[1][:90]} »",
                    suggestion="Harmoniser le calendrier et préciser s'il s'agit de phases distinctes.",
                    location_hint="Calendrier / Dates",
                )
            )

    # 3. Détection de contradictions budgétaires / chiffrées (€, EUR, personnes)
    budget_mentions: list[tuple[float, str, str]] = []
    for sent in sentences:
        if any(k in sent.lower() for k in ["budget", "coût", "cout", "financement", "tarif", "prix", "montant"]):
            for m in re.finditer(r"(\d[\d\s.,]*)\s?(€|eur|euros|k€)", sent, flags=re.IGNORECASE):
                num_str = m.group(1).replace(" ", "").replace(",", ".")
                try:
                    val = float(num_str)
                    if "k" in m.group(2).lower():
                        val *= 1000
                    budget_mentions.append((val, m.group(0), sent))
                except ValueError:
                    pass
    if len({v for v, _, _ in budget_mentions}) >= 2:
        first_b = budget_mentions[0]
        diff_b = next((b for b in budget_mentions[1:] if abs(b[0] - first_b[0]) > 1), None)
        if diff_b:
            issues.append(
                IssueItem(
                    id=_make_id("cont"),
                    type="contradiction",
                    severity="high",
                    title=f"Divergence budgétaire ({first_b[1]} vs {diff_b[1]})",
                    message="Plusieurs montants différents sont associés au budget ou au coût dans le même document.",
                    excerpt=f"« {first_b[2][:85]} » ↔ « {diff_b[2][:85]} »",
                    suggestion="Vérifier le montant exact (HT/TTC ou par phase) et l'unifier.",
                    location_hint="Données financières",
                )
            )

    # 4. Contradictions sémantiques classiques (gratuit/payant, obligatoire/facultatif, terminé/en cours)
    opposing_pairs = [
        ("gratuit", "payant", "Tarification contradictoire (gratuit vs payant)"),
        ("obligatoire", "facultatif", "Exigence contradictoire (obligatoire vs facultatif)"),
        ("aucun risque", "risque critique", "Évaluation des risques contradictoire"),
        ("terminé", "non commencé", "Statut d'avancement contradictoire"),
    ]
    for a, b, label in opposing_pairs:
        if a in lower and b in lower:
            s_a = next((s for s in sentences if a in s.lower()), "")
            s_b = next((s for s in sentences if b in s.lower()), "")
            issues.append(
                IssueItem(
                    id=_make_id("cont"),
                    type="contradiction",
                    severity="high",
                    title=label,
                    message=f"Les termes opposés « {a} » et « {b} » apparaissent tous les deux dans le document.",
                    excerpt=f"« {s_a[:75]} » vs « {s_b[:75]} »",
                    suggestion=f"Clarifier le périmètre exact où s'applique « {a} » versus « {b} ».",
                    location_hint="Cohérence sémantique",
                )
            )

    # 5. Vérification des rubriques essentielles manquantes
    expected_blocks = [
        (["objectif", "but", "contexte", "mission"], "Objectif / Contexte manquant", "medium"),
        (["responsable", "équipe", "auteur", "pilote", "contact"], "Responsable ou contact non précisé", "medium"),
        (["conclusion", "prochaines étapes", "recommandation", "bilan"], "Conclusion ou prochaines étapes absentes", "low"),
    ]
    for keywords, msg_title, sev in expected_blocks:
        if not any(kw in lower for kw in keywords) and len(text) > 120:
            issues.append(
                IssueItem(
                    id=_make_id("miss"),
                    type="missing_info",
                    severity=sev,
                    title=msg_title,
                    message=f"Le document ne contient pas de mention claire concernant : {msg_title.lower()}.",
                    excerpt=None,
                    suggestion=f"Ajouter une courte section dédiée ({', '.join(keywords[:2])}).",
                    location_hint="Structure globale",
                )
            )

    # 6. Ambiguïtés & Qualité rédactionnelle (phrases trop longues ou mots vagues)
    vague_terms = re.findall(r"\b(bientôt|prochainement|environ|quelques|plusieurs|divers|etc\.)\b", lower)
    if len(vague_terms) >= 3:
        issues.append(
            IssueItem(
                id=_make_id("amb"),
                type="ambiguity",
                severity="low",
                title="Formulations imprécises détectées",
                message=f"Plusieurs termes vagues ({', '.join(sorted(set(vague_terms))[:4])}) réduisent la précision du document.",
                excerpt=None,
                suggestion="Remplacer les approximations par des valeurs chiffrées ou des dates exactes.",
                location_hint="Précision du contenu",
            )
        )

    long_s = next((s for s in sentences if len(s.split()) > 42), None)
    if long_s:
        issues.append(
            IssueItem(
                id=_make_id("qual"),
                type="quality",
                severity="low",
                title="Phrase très longue détectée",
                message=f"Une phrase comporte {len(long_s.split())} mots, ce qui nuit à la lisibilité.",
                excerpt=long_s[:110] + "...",
                suggestion="Scinder cette phrase en deux propositions courtes ou en liste à puces.",
                location_hint="Lisibilité",
            )
        )

    # Calcul des scores
    high_count = sum(1 for i in issues if i.severity == "high")
    med_count = sum(1 for i in issues if i.severity == "medium")
    low_count = sum(1 for i in issues if i.severity == "low")

    coherence_score = max(20, 98 - high_count * 22 - med_count * 8 - low_count * 3)
    missing_count = sum(1 for i in issues if i.type == "missing_info")
    completeness_score = max(25, 96 - missing_count * 16 - med_count * 5)

    return CoherenceAgentOutput(
        coherence_score=coherence_score,
        completeness_score=completeness_score,
        issues=issues,
    )
