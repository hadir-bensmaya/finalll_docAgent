import hashlib
import math
import re
from collections import Counter
from dataclasses import dataclass


@dataclass
class RagChunk:
    chunk_id: str
    index: int
    source: str
    text: str
    tokens: list[str]


class InMemoryRagStore:
    """
    Pipeline RAG léger en mémoire :
    - Découpage intelligent en chunks par paragraphes/fenêtres
    - Indexation paresseuse automatique dès que le texte change
    - Recherche hybride TF-IDF + recouvrement lexical
    """

    def __init__(self) -> None:
        self._docs: dict[str, tuple[str, list[RagChunk]]] = {}

    @staticmethod
    def _tokenize(text: str) -> list[str]:
        return re.findall(r"[a-zA-ZÀ-ÖØ-öø-ÿ0-9]{2,}", text.lower())

    @staticmethod
    def _chunk_text(text: str, source: str, max_chars: int = 550) -> list[RagChunk]:
        paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text.strip()) if p.strip()]
        chunks: list[RagChunk] = []
        idx = 0

        for para in paragraphs:
            if len(para) <= max_chars:
                chunks.append(
                    RagChunk(
                        chunk_id=f"{source}#{idx}",
                        index=idx,
                        source=source,
                        text=para,
                        tokens=InMemoryRagStore._tokenize(para),
                    )
                )
                idx += 1
            else:
                sentences = re.split(r"(?<=[.!?])\s+", para)
                buf = ""
                for sent in sentences:
                    if len(buf) + len(sent) + 1 <= max_chars:
                        buf = f"{buf} {sent}".strip()
                    else:
                        if buf:
                            chunks.append(
                                RagChunk(
                                    chunk_id=f"{source}#{idx}",
                                    index=idx,
                                    source=source,
                                    text=buf,
                                    tokens=InMemoryRagStore._tokenize(buf),
                                )
                            )
                            idx += 1
                        buf = sent
                if buf:
                    chunks.append(
                        RagChunk(
                            chunk_id=f"{source}#{idx}",
                            index=idx,
                            source=source,
                            text=buf,
                            tokens=InMemoryRagStore._tokenize(buf),
                        )
                    )
                    idx += 1

        if not chunks and text.strip():
            chunks.append(
                RagChunk(
                    chunk_id=f"{source}#0",
                    index=0,
                    source=source,
                    text=text.strip(),
                    tokens=InMemoryRagStore._tokenize(text),
                )
            )
        return chunks

    def ensure_indexed(
        self,
        document_id: str,
        text: str,
        title: str = "Document actif",
        reference_docs: list[str] | None = None,
    ) -> int:
        ref_blob = "\n".join(reference_docs or [])
        sig = hashlib.sha256(f"{text}\n||{ref_blob}".encode("utf-8")).hexdigest()

        existing = self._docs.get(document_id)
        if existing and existing[0] == sig:
            return len(existing[1])

        chunks = self._chunk_text(text, source=title)
        for i, ref in enumerate(reference_docs or []):
            if ref.strip():
                chunks.extend(self._chunk_text(ref, source=f"Référence {i + 1}"))

        self._docs[document_id] = (sig, chunks)
        return len(chunks)

    def retrieve(
        self,
        document_id: str,
        text: str,
        query: str,
        title: str = "Document actif",
        top_k: int = 4,
    ) -> list[RagChunk]:
        self.ensure_indexed(document_id=document_id, text=text, title=title)
        _, chunks = self._docs[document_id]
        if not chunks:
            return []

        q_tokens = self._tokenize(query)
        if not q_tokens:
            return chunks[:top_k]

        n_docs = len(chunks)
        df: Counter[str] = Counter()
        for ch in chunks:
            for tok in set(ch.tokens):
                df[tok] += 1

        q_tf = Counter(q_tokens)
        scored: list[tuple[float, RagChunk]] = []

        for ch in chunks:
            if not ch.tokens:
                scored.append((0.0, ch))
                continue
            c_tf = Counter(ch.tokens)
            score = 0.0
            for tok, q_count in q_tf.items():
                if tok in c_tf:
                    idf = math.log(1.0 + (n_docs + 1.0) / (df[tok] + 0.5))
                    score += (1.0 + math.log(c_tf[tok])) * q_count * idf
            # Normalisation légère par longueur
            score = score / math.sqrt(len(ch.tokens))
            scored.append((score, ch))

        scored.sort(key=lambda item: item[0], reverse=True)
        selected = [ch for sc, ch in scored[:top_k] if sc > 0]
        return selected or chunks[: min(top_k, len(chunks))]


rag_store = InMemoryRagStore()
