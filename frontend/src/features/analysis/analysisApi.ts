import type {
  AnalysisHealth,
  AnalysisResponse,
  ParseResponse,
  SampleDocument,
} from "../../types/shared";

const API_BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/analysis`
  : "/api/analysis";

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Erreur HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) detail = errBody.detail;
    } catch {
      // ignore parse error
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export async function fetchAnalysisHealth(): Promise<AnalysisHealth> {
  const res = await fetch(`${API_BASE}/health`);
  return handleResponse<AnalysisHealth>(res);
}

export async function fetchSampleDocuments(): Promise<SampleDocument[]> {
  const res = await fetch(`${API_BASE}/samples`);
  return handleResponse<SampleDocument[]>(res);
}

export async function parseDocumentFile(file: File): Promise<ParseResponse> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_BASE}/parse`, {
    method: "POST",
    body: formData,
  });
  return handleResponse<ParseResponse>(res);
}

export async function parseRawText(text: string, title: string): Promise<ParseResponse> {
  const res = await fetch(`${API_BASE}/parse-text`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, title }),
  });
  return handleResponse<ParseResponse>(res);
}

export async function runMultiAgentAnalysis(payload: {
  document_id?: string | null;
  title: string;
  text: string;
  domain_context?: string;
}): Promise<AnalysisResponse> {
  const res = await fetch(`${API_BASE}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<AnalysisResponse>(res);
}
