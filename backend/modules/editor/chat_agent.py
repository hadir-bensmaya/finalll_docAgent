from pydantic import BaseModel

from core.llm_client import LLMUnavailableError, call_llm_structured
from modules.editor.corrector_agent import filter_applicable_edits, _heuristic_correct
from modules.editor.rag_service import rag_store
from modules.editor.schemas import ChatMessage, IssueContextItem, SuggestedEdit


class ChatLLMOutput(BaseModel):
    reply: str
    suggested_edits: list[SuggestedEdit]


SYSTEM_PROMPT = """Tu es l'Assistant Conversationnel intelligent DocAgent, connecté à un pipeline RAG sur le document actif.
Ton rôle :
1. Répondre en langage naturel, de manière claire et précise, en t'appuyant sur les extraits RAG du document.
2. Si l'utilisateur demande une correction, une amélioration, une simplification ou une reformulation (globale ou ciblée), génère des `suggested_edits` prêts à être prévisualisés en mode Diff.
RÈGLE CRITIQUE POUR `suggested_edits` :
Chaque `original_text` DOIT être une sous-chaîne EXACTE, caractère pour caractère, présente dans le document source. Si l'utilisateur pose seulement une question d'information sans demander de modification, renvoie `suggested_edits: []`.
Réponds exclusivement en JSON valide."""


async def run_chat_agent(
    document_id: str,
    title: str,
    text: str,
    message: str,
    history: list[ChatMessage],
    issues: list[IssueContextItem],
) -> tuple[ChatLLMOutput, str, list[str]]:
    """Orchestre RAG + Conversation + Génération optionnelle de Diffs."""
    chunks = rag_store.retrieve(
        document_id=document_id,
        text=text,
        query=message,
        title=title,
        top_k=4,
    )
    rag_sources = [f"{c.chunk_id} : {c.text[:110]}..." if len(c.text) > 110 else f"{c.chunk_id} : {c.text}" for c in chunks]
    rag_context = "\n\n".join(f"[{c.chunk_id}]\n{c.text}" for c in chunks)

    history_text = (
        "\n".join(f"{m.role.upper()}: {m.content}" for m in history[-6:])
        or "Aucun historique."
    )
    issues_text = (
        "\n".join(
            f"- [{i.type}/{i.severity}] {i.title}: {i.message}"
            for i in issues
        )
        or "Aucune alerte."
    )

    user_prompt = (
        f"Titre du document : {title}\n\n"
        f"Passages RAG les plus pertinents pour la question :\n{rag_context[:4500]}\n\n"
        f"Alertes de cohérence connues :\n{issues_text}\n\n"
        f"Historique récent :\n{history_text}\n\n"
        f"Demande utilisateur : {message}\n\n"
        f"Texte complet (référence exacte pour `original_text`) :\n---\n{text[:12000]}\n---"
    )

    try:
        res = await call_llm_structured(
            system_prompt=SYSTEM_PROMPT,
            user_prompt=user_prompt,
            schema=ChatLLMOutput,
            temperature=0.25,
        )
        applicable = filter_applicable_edits(text, res.suggested_edits)
        return (
            ChatLLMOutput(reply=res.reply, suggested_edits=applicable),
            "llm",
            rag_sources,
        )
    except LLMUnavailableError:
        return _heuristic_chat(text=text, message=message, chunks_text=[c.text for c in chunks]), "local-nlp", rag_sources


def _heuristic_chat(text: str, message: str, chunks_text: list[str]) -> ChatLLMOutput:
    lower = message.lower()
    wants_edit = any(
        k in lower
        for k in ["corrige", "corrig", "reformul", "simplif", "améliore", "ameliore", "modif", "résous", "resous", "formel"]
    )
    if wants_edit:
        corr = _heuristic_correct(text=text, instruction=message)
        return ChatLLMOutput(
            reply=(
                f"J'ai analysé votre demande (« {message} ») à partir des passages pertinents du document. "
                f"Voici {len(corr.suggested_edits)} proposition(s) prête(s) à être validée(s) dans l'aperçu Diff."
            ),
            suggested_edits=corr.suggested_edits,
        )

    excerpt = chunks_text[0][:240] if chunks_text else text[:240]
    return ChatLLMOutput(
        reply=(
            f"D'après l'indexation RAG de votre document, le passage le plus pertinent est :\n\n"
            f"« {excerpt}... »\n\n"
            f"Vous pouvez me demander de corriger des fautes, de simplifier un passage ou de résoudre une contradiction."
        ),
        suggested_edits=[],
    )
