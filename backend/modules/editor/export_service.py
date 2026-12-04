import io
import json
import re
from datetime import datetime, timezone

import docx
from fpdf import FPDF

from modules.editor.schemas import ExportRequest


def _safe_filename(title: str, ext: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", title.strip()).strip("_").lower()
    return f"{slug or 'docagent_export'}.{ext}"


def _to_latin1_safe(text: str) -> str:
    """Normalise les caractères Unicode spéciaux pour la police standard PDF Helvetica."""
    replacements = {
        "’": "'",
        "‘": "'",
        "“": '"',
        "”": '"',
        "«": '"',
        "»": '"',
        "—": "-",
        "–": "-",
        "•": "-",
        "…": "...",
        "€": "EUR",
        "↔": "<->",
    }
    for src, dst in replacements.items():
        text = text.replace(src, dst)
    return text.encode("latin-1", errors="replace").decode("latin-1")


def _build_pdf(title: str, text: str) -> bytes:
    """Génère le PDF avec fpdf2 (compatible avec les versions récentes)."""
    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    def write_block(content: str, height: float) -> None:
        # Après chaque bloc, on revient à la marge gauche et on descend d'une ligne.
        # Sans cela, le curseur reste à droite et le multi_cell suivant plante.
        pdf.multi_cell(
            0,
            height,
            _to_latin1_safe(content),
            new_x="LMARGIN",
            new_y="NEXT",
        )

    # Titre
    pdf.set_font("Helvetica", "B", 15)
    write_block(title, 8)
    pdf.ln(3)

    # Sous-titre
    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(100, 116, 139)
    write_block(f"Exporte par DocAgent - {datetime.now().strftime('%Y-%m-%d %H:%M')}", 6)
    pdf.ln(4)
    pdf.set_text_color(20, 24, 36)

    # Contenu
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped:
            pdf.ln(3)
            continue
        if stripped.startswith("#"):
            clean_h = stripped.lstrip("# ").strip()
            pdf.ln(2)
            pdf.set_font("Helvetica", "B", 12)
            write_block(clean_h, 7)
            pdf.set_font("Helvetica", "", 10.5)
        else:
            pdf.set_font("Helvetica", "", 10.5)
            write_block(stripped, 6)

    return bytes(pdf.output())


def export_document(payload: ExportRequest) -> tuple[bytes, str, str]:
    """
    Génère le document final dans le format demandé (md, json, docx, pdf).
    Retourne (contenu_bytes, media_type, filename).
    """
    fmt = payload.format
    title = payload.title or "Document DocAgent"

    if fmt == "md":
        md_body = f"# {title}\n\n{payload.text.strip()}\n"
        if payload.summary_markdown:
            md_body += f"\n---\n\n{payload.summary_markdown.strip()}\n"
        return md_body.encode("utf-8"), "text/markdown; charset=utf-8", _safe_filename(title, "md")

    if fmt == "json":
        data = {
            "title": title,
            "exported_at": datetime.now(timezone.utc).isoformat(),
            "word_count": len(payload.text.split()),
            "content": payload.text,
            "summary_markdown": payload.summary_markdown,
        }
        return (
            json.dumps(data, indent=2, ensure_ascii=False).encode("utf-8"),
            "application/json; charset=utf-8",
            _safe_filename(title, "json"),
        )

    if fmt == "docx":
        document = docx.Document()
        document.add_heading(title, level=1)
        for line in payload.text.splitlines():
            stripped = line.strip()
            if not stripped:
                continue
            if stripped.startswith("### "):
                document.add_heading(stripped[4:], level=3)
            elif stripped.startswith("## "):
                document.add_heading(stripped[3:], level=2)
            elif stripped.startswith("# "):
                document.add_heading(stripped[2:], level=1)
            elif stripped.startswith(("- ", "* ")):
                document.add_paragraph(stripped[2:], style="List Bullet")
            else:
                document.add_paragraph(stripped)

        if payload.summary_markdown:
            document.add_page_break()
            document.add_heading("Synthèse Structurée", level=1)
            for line in payload.summary_markdown.splitlines():
                if line.strip():
                    document.add_paragraph(line.strip())

        buf = io.BytesIO()
        document.save(buf)
        return (
            buf.getvalue(),
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            _safe_filename(title, "docx"),
        )

    # PDF via fpdf2
    pdf_bytes = _build_pdf(title, payload.text)
    return pdf_bytes, "application/pdf", _safe_filename(title, "pdf")