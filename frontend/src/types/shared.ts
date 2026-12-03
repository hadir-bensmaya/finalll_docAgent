export type IssueType = "contradiction" | "missing_info" | "ambiguity" | "quality";
export type IssueSeverity = "high" | "medium" | "low";

export interface ParseResponse {
  document_id: string;
  filename: string;
  text: string;
  word_count: number;
  char_count: number;
  paragraph_count: number;
  reading_time_min: number;
  detected_language: string;
  detected_headings: string[];
}

export interface DocumentSection {
  heading: string;
  summary: string;
  completeness: "complete" | "partial" | "missing";
}

export interface StructuredSummary {
  document_type: string;
  title: string;
  executive_summary: string;
  key_points: string[];
  entities: string[];
  sections: DocumentSection[];
  structured_markdown: string;
}

export interface IssueItem {
  id: string;
  type: IssueType;
  severity: IssueSeverity;
  title: string;
  message: string;
  excerpt: string | null;
  suggestion: string;
  location_hint: string | null;
}

export interface AgentTraceStep {
  agent_name: string;
  role: string;
  status: "completed" | "warning";
  duration_ms: number;
  summary: string;
  confidence: number;
}

export interface AnalysisResponse {
  document_id: string;
  provider_used: string;
  quality_score: number;
  coherence_score: number;
  completeness_score: number;
  word_count: number;
  summary: StructuredSummary;
  issues: IssueItem[];
  agent_trace: AgentTraceStep[];
}

export interface SampleDocument {
  id: string;
  title: string;
  category: string;
  description: string;
  text: string;
}

export interface AnalysisHealth {
  status: string;
  module: string;
  llm_provider: string;
  agents: string[];
}
