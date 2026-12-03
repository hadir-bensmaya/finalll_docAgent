import io
import json
import re
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile
from pypdf import PdfReader
import docx

from modules.analysis.schemas import ParseResponse


SUPPORTED_EXTENSIONS = {".txt", ".md", ".pdf", ".docx", ".json", ".csv"}


def detect_language(text: str) -> str:
    lower = f" {text.lower()} "
    fr_markers = [" le ", " la ", " les ", " des ", " est ", " pour ", " avec ", " dans ", " que ", " une "]
    en_markers = [" the ", " and ", " is ", " for ", " with ", " that ", " this ", " from ", " are "]
    fr_score = sum(lower.count(m) for m in fr_markers)
    en_score = sum(lower.count(m) for m in en_markers)
    if fr_score >= en_score:
        return "fr"
    return "en"


def extract_headings(text: str) -> list[str]:
    headings: list[str] = []
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        if stripped.startswith("#"):
            headings.append(stripped.lstrip("# ").strip())
        elif re.match(r"^(\d+[\.\)]|[IVX]+\.)\s+[A-ZÀ-ÖØ-Ý]", stripped) and len(stripped) < 90:
            headings.append(stripped)
        elif stripped.endswith(":") and 4 < len(stripped) < 65 and len(stripped.split()) <= 8:
            headings.append(stripped.rstrip(":"))
    return headings[:15]


def build_parse_response(text: str, filename: str) -> ParseResponse:
    cleaned = text.strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="Le document fourni est vide.")

    words = re.findall(r"\b\w+\b", cleaned, flags=re.UNICODE)
    paragraphs = [p for p in re.split(r"\n\s*\n", cleaned) if p.strip()]
    word_count = len(words)

    return ParseResponse(
        document_id=f"doc_{uuid.uuid4().hex[:10]}",
        filename=filename,
        text=cleaned,
        word_count=word_count,
        char_count=len(cleaned),
        paragraph_count=max(1, len(paragraphs)),
        reading_time_min=round(max(0.2, word_count / 200.0), 1),
        detected_language=detect_language(cleaned),
        detected_headings=extract_headings(cleaned),
    )


async def parse_uploaded_file(file: UploadFile) -> ParseResponse:
    filename = file.filename or "document.txt"
    ext = Path(filename).suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Format '{ext}' non supporté. Formats acceptés : {', '.join(sorted(SUPPORTED_EXTENSIONS))}",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Le fichier uploadé est vide.")

    try:
        if ext in {".txt", ".md", ".csv"}:
            try:
                text = raw_bytes.decode("utf-8")
            except UnicodeDecodeError:
                text = raw_bytes.decode("latin-1")

        elif ext == ".json":
            parsed = json.loads(raw_bytes.decode("utf-8"))
            text = json.dumps(parsed, indent=2, ensure_ascii=False)

        elif ext == ".pdf":
            reader = PdfReader(io.BytesIO(raw_bytes))
            pages = [page.extract_text() or "" for page in reader.pages]
            text = "\n\n".join(p.strip() for p in pages if p.strip())

        elif ext == ".docx":
            document = docx.Document(io.BytesIO(raw_bytes))
            blocks = [p.text.strip() for p in document.paragraphs if p.text.strip()]
            for table in document.tables:
                for row in table.rows:
                    row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                    if row_text:
                        blocks.append(row_text)
            text = "\n\n".join(blocks)
        else:
            text = ""
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Impossible de lire le fichier '{filename}': {exc}") from exc

    return build_parse_response(text=text, filename=filename)
