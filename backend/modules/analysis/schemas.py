from typing import Literal, Optional
from pydantic import BaseModel, Field


class ParseTextRequest(BaseModel):
    text: str = Field(..., min_length=1, description="Texte brut à analyser")
    title: str = Field(default="Document sans titre", description="Titre du document")


class ParseResponse(BaseModel):
    document_id: str
    filename: str
    text: str
    word_count: int
    char_count: int
    paragraph_count: int
    reading_time_min: float
    detected_language: str
    detected_headings: list[str]


class AnalysisRequest(BaseModel):
    document_id: Optional[str] = None
    title: str = Field(default="Document sans titre")
    text: str = Field(..., min_length=10, description="Contenu textuel du document (min. 10 caractères)")
    domain_context: Optional[str] = Field(
        default=None,
        description="Contexte métier optionnel de l'application principale (Nuit de l'Info)",
    )


class DocumentSection(BaseModel):
    heading: str
    summary: str
    completeness: Literal["complete", "partial", "missing"]


class StructuredSummary(BaseModel):
    document_type: str
    title: str
    executive_summary: str
    key_points: list[str]
    entities: list[str]
    sections: list[DocumentSection]
    structured_markdown: str


class IssueItem(BaseModel):
    id: str
    type: Literal["contradiction", "missing_info", "ambiguity", "quality"]
    severity: Literal["high", "medium", "low"]
    title: str
    message: str
    excerpt: Optional[str] = None
    suggestion: str
    location_hint: Optional[str] = None


class AgentTraceStep(BaseModel):
    agent_name: str
    role: str
    status: Literal["completed", "warning"]
    duration_ms: int
    summary: str
    confidence: float = Field(ge=0.0, le=100.0)


class AnalysisResponse(BaseModel):
    document_id: str
    provider_used: str
    quality_score: int = Field(ge=0, le=100)
    coherence_score: int = Field(ge=0, le=100)
    completeness_score: int = Field(ge=0, le=100)
    word_count: int
    summary: StructuredSummary
    issues: list[IssueItem]
    agent_trace: list[AgentTraceStep]


class SampleDocument(BaseModel):
    id: str
    title: str
    category: str
    description: str
    text: str
