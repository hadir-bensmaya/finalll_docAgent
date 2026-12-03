from typing import Literal, Optional
from pydantic import BaseModel, Field


EditCategory = Literal[
    "grammar",
    "reformulation",
    "coherence_fix",
    "simplification",
    "clarity",
]


class IndexRequest(BaseModel):
    document_id: Optional[str] = None
    title: str = Field(default="Document actif")
    text: str = Field(..., min_length=1)
    reference_docs: list[str] = Field(default_factory=list)


class IndexResponse(BaseModel):
    document_id: str
    chunks_count: int
    status: str


class SuggestedEdit(BaseModel):
    id: str
    category: EditCategory
    original_text: str
    proposed_text: str
    reason: str
    confidence: float = Field(default=92.0, ge=0.0, le=100.0)


class IssueContextItem(BaseModel):
    id: Optional[str] = None
    type: Optional[str] = None
    severity: Optional[str] = None
    title: Optional[str] = None
    message: Optional[str] = None
    excerpt: Optional[str] = None
    suggestion: Optional[str] = None


class CorrectRequest(BaseModel):
    document_id: Optional[str] = None
    title: str = Field(default="Document actif")
    text: str = Field(..., min_length=5)
    instruction: str = Field(
        default="Corriger les fautes, améliorer la clarté et résoudre les incohérences éventuelles."
    )
    issues: list[IssueContextItem] = Field(default_factory=list)


class CorrectResponse(BaseModel):
    document_id: str
    provider_used: str
    rag_chunks_used: int
    agent_summary: str
    suggested_edits: list[SuggestedEdit]


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    document_id: Optional[str] = None
    title: str = Field(default="Document actif")
    text: str = Field(..., min_length=1)
    message: str = Field(..., min_length=1)
    history: list[ChatMessage] = Field(default_factory=list)
    issues: list[IssueContextItem] = Field(default_factory=list)


class ChatResponse(BaseModel):
    document_id: str
    provider_used: str
    reply: str
    rag_sources: list[str]
    suggested_edits: list[SuggestedEdit]


class ExportRequest(BaseModel):
    title: str = Field(default="document_docagent")
    text: str = Field(..., min_length=1)
    format: Literal["md", "pdf", "docx", "json"] = "pdf"
    summary_markdown: Optional[str] = None
