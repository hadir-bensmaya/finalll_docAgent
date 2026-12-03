import json
import logging
from typing import Type, TypeVar

import httpx
from pydantic import BaseModel

from core.config import get_settings

logger = logging.getLogger("docagent.llm")
T = TypeVar("T", bound=BaseModel)


class LLMUnavailableError(RuntimeError):
    """Levée lorsqu'aucun LLM externe n'est configuré ou joignable."""


async def call_llm_structured(
    system_prompt: str,
    user_prompt: str,
    schema: Type[T],
    temperature: float = 0.2,
) -> T:
    """
    Appelle le LLM configuré (Gemini ou OpenAI) et valide la réponse
    avec un schéma Pydantic strict. Lève LLMUnavailableError si aucune clé
    n'est configurée ou si l'appel échoue afin de permettre un fallback propre.
    """
    settings = get_settings()
    provider = settings.active_provider

    if provider == "gemini":
        return await _call_gemini(
            api_key=settings.gemini_api_key.strip(),
            model=settings.llm_model or "gemini-3.5-flash-lite",
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            schema=schema,
            temperature=temperature,
        )

    if provider == "openai":
        return await _call_openai(
            api_key=settings.openai_api_key.strip(),
            model=settings.llm_model if "gpt" in settings.llm_model else "gpt-4o-mini",
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            schema=schema,
            temperature=temperature,
        )

    raise LLMUnavailableError("Aucune clé LLM configurée (mode local-nlp actif).")


async def _call_gemini(
    api_key: str,
    model: str,
    system_prompt: str,
    user_prompt: str,
    schema: Type[T],
    temperature: float,
) -> T:
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{model}:generateContent"
    )
    json_schema = schema.model_json_schema()
    prompt_with_schema = (
        f"{user_prompt}\n\n"
        f"Réponds UNIQUEMENT en JSON valide conforme à ce schéma :\n"
        f"{json.dumps(json_schema, ensure_ascii=False)}"
    )
    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": prompt_with_schema}]}],
        "generationConfig": {
            "temperature": temperature,
            "responseMimeType": "application/json",
        },
    }
    headers = {"x-goog-api-key": api_key, "Content-Type": "application/json"}

    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(url, json=payload, headers=headers)
            resp.raise_for_status()
            data = resp.json()
            raw_text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
            if raw_text.startswith("```"):
                raw_text = raw_text.strip("`").removeprefix("json").strip()
            return schema.model_validate_json(raw_text)
    except Exception as exc:
        logger.warning("Erreur Gemini (%s): %r", model, exc)
        raise LLMUnavailableError(f"Erreur Gemini: {exc!r}") from exc


async def _call_openai(
    api_key: str,
    model: str,
    system_prompt: str,
    user_prompt: str,
    schema: Type[T],
    temperature: float,
) -> T:
    url = "https://api.openai.com/v1/chat/completions"
    json_schema = schema.model_json_schema()
    payload = {
        "model": model,
        "temperature": temperature,
        "response_format": {"type": "json_object"},
        "messages": [
            {
                "role": "system",
                "content": (
                    f"{system_prompt}\n"
                    f"Réponds UNIQUEMENT en JSON valide respectant ce schéma:\n"
                    f"{json.dumps(json_schema, ensure_ascii=False)}"
                ),
            },
            {"role": "user", "content": user_prompt},
        ],
    }
    headers = {"Authorization": f"Bearer {api_key}"}

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(url, json=payload, headers=headers)
            resp.raise_for_status()
            data = resp.json()
            raw_text = data["choices"][0]["message"]["content"]
            return schema.model_validate_json(raw_text)
    except Exception as exc:
        logger.warning("Erreur OpenAI (%s): %s", model, exc)
        raise LLMUnavailableError(f"Erreur OpenAI: {exc}") from exc
