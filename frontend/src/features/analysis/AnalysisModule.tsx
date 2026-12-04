import { useEffect, useState } from "react";
import {
  Activity,
  ShieldCheck,
  FileCheck2,
  Bot,
  AlertCircle,
} from "lucide-react";
import type {
  AnalysisResponse,
  ParseResponse,
  SampleDocument,
} from "../../types/shared";
import {
  fetchSampleDocuments,
  parseDocumentFile,
  runMultiAgentAnalysis,
} from "./analysisApi";
import { AgentPipelineMap } from "./AgentPipelineMap";
import { DocumentUploader } from "./DocumentUploader";
import { CoherencePanel } from "./CoherencePanel";
import { SummaryPanel } from "./SummaryPanel";

export type AnalysisView = "overview" | "intake" | "coherence" | "summary";

interface AnalysisModuleProps {
  activeView: AnalysisView;
  searchQuery: string;
  documentId: string | null;
  documentTitle: string;
  documentText: string;
  lastAnalysis: AnalysisResponse | null;
  isAnalysisStale: boolean;
  hasInitializedSample: boolean;
  providerLabel: string;
  triggerRunCounter: number;
  onMarkSampleInitialized: () => void;
  onDocumentParsed: (parsed: ParseResponse) => void;
  onTitleChange: (title: string) => void;
  onTextChange: (text: string) => void;
  onAnalysisComplete: (res: AnalysisResponse) => void;
}

export function AnalysisModule({
  activeView,
  searchQuery,
  documentId,
  documentTitle,
  documentText,
  lastAnalysis,
  isAnalysisStale,
  hasInitializedSample,
  providerLabel,
  triggerRunCounter,
  onMarkSampleInitialized,
  onDocumentParsed,
  onTitleChange,
  onTextChange,
  onAnalysisComplete,
}: AnalysisModuleProps) {
  const [samples, setSamples] = useState<SampleDocument[]>([]);
  const [domainContext, setDomainContext] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    // Support intégration application principale via paramètres URL (?text=...&title=...&context=...)
    const params = new URLSearchParams(window.location.search);
    const urlText = params.get("text");
    const urlTitle = params.get("title");
    const urlContext = params.get("context");

    if (urlTitle) onTitleChange(urlTitle);
    if (urlContext) setDomainContext(urlContext);
    if (urlText && urlText.trim()) {
      onTextChange(urlText);
    }

    // Support intégration via window.postMessage depuis l'application hôte
    const onWindowMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        title?: string;
        text?: string;
        domain_context?: string;
      } | null;
      if (data && data.type === "DOCAGENT_IMPORT" && data.text) {
        if (data.title) onTitleChange(data.title);
        if (data.domain_context) setDomainContext(data.domain_context);
        onTextChange(data.text);
      }
    };
    window.addEventListener("message", onWindowMessage);

    fetchSampleDocuments()
      .then((data) => {
        setSamples(data);
        // Pré-charge le premier exemple uniquement au premier démarrage
        if (!hasInitializedSample && !urlText && !documentText.trim() && data.length > 0) {
          onTitleChange(data[0].title);
          onTextChange(data[0].text);
          onMarkSampleInitialized();
        }
      })
      .catch(() => {
        // Silencieux si backend pas encore démarré
      });

    return () => window.removeEventListener("message", onWindowMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUploadFile = async (file: File) => {
    setErrorMsg(null);
    setIsParsing(true);
    try {
      const parsed = await parseDocumentFile(file);
      onDocumentParsed(parsed);
      // Enchaîne automatiquement l'analyse après l'import pour une UX fluide
      setIsAnalyzing(true);
      const analysis = await runMultiAgentAnalysis({
        document_id: parsed.document_id,
        title: parsed.filename,
        text: parsed.text,
        domain_context: domainContext.trim() || undefined,
      });
      onAnalysisComplete(analysis);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors de l'import.");
    } finally {
      setIsParsing(false);
      setIsAnalyzing(false);
    }
  };

  const handleRunAnalysis = async () => {
    if (documentText.trim().length < 10) {
      setErrorMsg("Veuillez saisir au moins 10 caractères avant de lancer l'analyse.");
      return;
    }
    setErrorMsg(null);
    setIsAnalyzing(true);
    try {
      const res = await runMultiAgentAnalysis({
        document_id: documentId,
        title: documentTitle || "Document sans titre",
        text: documentText,
        domain_context: domainContext.trim() || undefined,
      });
      onAnalysisComplete(res);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Impossible de joindre le backend FastAPI."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Permet au bouton "Lancer l'Analyse" de la barre supérieure de déclencher l'analyse
  useEffect(() => {
    if (triggerRunCounter > 0) {
      void handleRunAnalysis();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerRunCounter]);

  const handleSelectSample = async (sample: SampleDocument) => {
    onTitleChange(sample.title);
    onTextChange(sample.text);
    setErrorMsg(null);
    setIsAnalyzing(true);
    try {
      const res = await runMultiAgentAnalysis({
        title: sample.title,
        text: sample.text,
        domain_context: domainContext.trim() || undefined,
      });
      onAnalysisComplete(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors de l'analyse.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const wordCount = documentText.trim()
    ? documentText.trim().split(/\s+/).length
    : 0;

  const filteredIssues = (lastAnalysis?.issues ?? []).filter((issue) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      issue.title.toLowerCase().includes(q) ||
      issue.message.toLowerCase().includes(q) ||
      (issue.excerpt?.toLowerCase().includes(q) ?? false)
    );
  });

  const qualityVal = lastAnalysis ? `${lastAnalysis.quality_score}%` : "—";
  const coherenceVal = lastAnalysis ? `${lastAnalysis.coherence_score}%` : "—";
  const completenessVal = lastAnalysis ? `${lastAnalysis.completeness_score}%` : "—";

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-500/35 px-4 py-3 flex items-center gap-2.5 text-xs text-rose-200">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isAnalysisStale && (
        <div className="rounded-xl bg-amber-500/15 border border-amber-400/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
          <span>
            Le contenu du document a été modifié. Relancez l&apos;analyse pour mettre à jour la synthèse et les alertes.
          </span>
          <button
            type="button"
            onClick={handleRunAnalysis}
            disabled={isAnalyzing}
            className="px-3 py-1 rounded-lg bg-amber-500/25 hover:bg-amber-500/35 border border-amber-400/40 text-amber-100 font-semibold text-[11px]"
          >
            Actualiser l&apos;analyse
          </button>
        </div>
      )}

      {/* 4 KPI Stat Cards (AetherOps Style) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="aether-panel aether-panel-hover rounded-2xl p-4 flex items-center gap-3.5 transition-all">
          <div className="h-11 w-11 rounded-full bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-indigo-300 shrink-0">
            <FileCheck2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Qualité Rédactionnelle</p>
            <p className="text-2xl font-bold text-white tracking-tight">{qualityVal}</p>
            <p className="text-[11px] text-emerald-400">
              {lastAnalysis ? `Type : ${lastAnalysis.summary.document_type}` : "En attente d'audit"}
            </p>
          </div>
        </div>

        <div className="aether-panel aether-panel-hover rounded-2xl p-4 flex items-center gap-3.5 transition-all">
          <div className="h-11 w-11 rounded-full bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300 shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Santé Cohérence</p>
            <p className="text-2xl font-bold text-white tracking-tight">{coherenceVal}</p>
            <p className="text-[11px] text-amber-300">
              {lastAnalysis
                ? `${lastAnalysis.issues.length} alerte(s) détectée(s)`
                : "Contradictions & logique"}
            </p>
          </div>
        </div>

        <div className="aether-panel aether-panel-hover rounded-2xl p-4 flex items-center gap-3.5 transition-all">
          <div className="h-11 w-11 rounded-full bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Taux de Complétude</p>
            <p className="text-2xl font-bold text-white tracking-tight">{completenessVal}</p>
            <p className="text-[11px] text-slate-400">
              {lastAnalysis
                ? `${lastAnalysis.summary.sections.length} section(s) structurée(s)`
                : "Couverture des rubriques"}
            </p>
          </div>
        </div>

        <div className="aether-panel aether-panel-hover rounded-2xl p-4 flex items-center gap-3.5 transition-all">
          <div className="h-11 w-11 rounded-full bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-300 shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Agents Actifs (P1)</p>
            <p className="text-2xl font-bold text-white tracking-tight">3 / 3</p>
            <p className="text-[11px] text-cyan-300 font-mono">
              {wordCount} mots • {lastAnalysis?.provider_used ?? providerLabel}
            </p>
          </div>
        </div>
      </div>

      {/* Multi-Agent Pipeline Map */}
      {activeView === "overview" && (
        <AgentPipelineMap
          trace={lastAnalysis?.agent_trace ?? []}
          isAnalyzing={isAnalyzing}
          providerUsed={lastAnalysis?.provider_used ?? providerLabel}
        />
      )}

      {/* Main Content Views */}
      {activeView === "overview" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 space-y-5">
            <DocumentUploader
              title={documentTitle}
              text={documentText}
              domainContext={domainContext}
              samples={samples}
              isParsing={isParsing}
              isAnalyzing={isAnalyzing}
              onTitleChange={onTitleChange}
              onTextChange={onTextChange}
              onDomainContextChange={setDomainContext}
              onUploadFile={handleUploadFile}
              onSelectSample={handleSelectSample}
              onRunAnalysis={handleRunAnalysis}
            />
            <SummaryPanel
              summary={lastAnalysis?.summary ?? null}
              onApplyStructuredText={onTextChange}
            />
          </div>
          <div className="xl:col-span-5">
            <CoherencePanel
              issues={filteredIssues}
              coherenceScore={lastAnalysis?.coherence_score ?? null}
            />
          </div>
        </div>
      )}

      {activeView === "intake" && (
        <DocumentUploader
          title={documentTitle}
          text={documentText}
          domainContext={domainContext}
          samples={samples}
          isParsing={isParsing}
          isAnalyzing={isAnalyzing}
          onTitleChange={onTitleChange}
          onTextChange={onTextChange}
          onDomainContextChange={setDomainContext}
          onUploadFile={handleUploadFile}
          onSelectSample={handleSelectSample}
          onRunAnalysis={handleRunAnalysis}
        />
      )}

      {activeView === "coherence" && (
        <CoherencePanel
          issues={filteredIssues}
          coherenceScore={lastAnalysis?.coherence_score ?? null}
        />
      )}

      {activeView === "summary" && (
        <SummaryPanel
          summary={lastAnalysis?.summary ?? null}
          onApplyStructuredText={onTextChange}
        />
      )}
    </div>
  );
}
