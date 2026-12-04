"""Vercel entry point: the FastAPI back-end as one Python function.

vercel.json sends every /api/* request here; the app keeps its own routes
(/api/analysis/..., /api/editor/...). Secrets (GEMINI_API_KEY, OPENAI_API_KEY,
LLM_MODEL) come from the Vercel project's environment variables, never from git.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

from main import app  # noqa: E402,F401
