import type { IssueItem } from "../../types/shared";

export type EditCategory =
  | "grammar"
  | "reformulation"
  | "coherence_fix"
  | "simplification"
  | "clarity";

export interface SuggestedEdit {
  id: string;
  category: EditCategory;
  original_text: string;
  proposed_text: string;
  reason: string;
  confidence: number;
}

export interface CorrectResponse {
  document_id: string;
  provider_used: string;
  rag_chunks_used: number;
  agent_summary: string;
  suggested_edits: SuggestedEdit[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  rag_sources?: string[];
}

export interface ChatResponse {
  document_id: string;
  provider_used: string;
  reply: string;
  rag_sources: string[];
  suggested_edits: SuggestedEdit[];
}

export type ExportFormat = "pdf" | "docx" | "md" | "json";

const API_BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/editor`
  : "/api/editor";

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Erreur HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) detail = errBody.detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export async function indexDocumentForRag(payload: {
  document_id?: string | null;
  title: string;
  text: string;
}): Promise<{ document_id: string; chunks_count: number; status: string }> {
  const res = await fetch(`${API_BASE}/index`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function runAutoCorrection(payload: {
  document_id?: string | null;
  title: string;
  text: string;
  instruction?: string;
  issues?: IssueItem[];
}): Promise<CorrectResponse> {
  const res = await fetch(`${API_BASE}/correct`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<CorrectResponse>(res);
}

export async function sendAssistantChat(payload: {
  document_id?: string | null;
  title: string;
  text: string;
  message: string;
  history: { role: "user" | "assistant"; content: string }[];
  issues?: IssueItem[];
}): Promise<ChatResponse> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<ChatResponse>(res);
}

export async function downloadExportedDocument(payload: {
  title: string;
  text: string;
  format: ExportFormat;
  summary_markdown?: string;
}): Promise<void> {
  const res = await fetch(`${API_BASE}/export`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Erreur lors de l'export (${res.status})`);
  }
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match?.[1] ?? `docagent_export.${payload.format}`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
