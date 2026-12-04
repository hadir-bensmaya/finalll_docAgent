import { useEffect, useState } from "react";
import {
  Sparkles,
  Database,
  Wand2,
  Loader2,
  AlertCircle,
  FileEdit,
} from "lucide-react";
import type { AnalysisResponse } from "../../types/shared";
import {
  downloadExportedDocument,
  indexDocumentForRag,
  runAutoCorrection,
  sendAssistantChat,
  type ChatMessage,
  type ExportFormat,
  type SuggestedEdit,
} from "./editorApi";
import { AssistantChat } from "./AssistantChat";
import { DiffPreviewList } from "./DiffPreviewList";
import { ExportBar } from "./ExportBar";

interface EditorModuleProps {
  documentId: string | null;
  documentTitle: string;
  documentText: string;
  lastAnalysis: AnalysisResponse | null;
  onTextChange: (nextText: string) => void;
}

export function EditorModule({
  documentId,
  documentTitle,
  documentText,
  lastAnalysis,
  onTextChange,
}: EditorModuleProps) {
  const [instruction, setInstruction] = useState(
    "Corriger les fautes, améliorer la fluidité et résoudre les incohérences signalées."
  );
  const [chunksCount, setChunksCount] = useState<number | null>(null);
  const [isCorrecting, setIsCorrecting] = useState(false);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pendingEdits, setPendingEdits] = useState<SuggestedEdit[]>([]);
  const [appliedCount, setAppliedCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Réinitialise les diffs en attente si on change de document
  useEffect(() => {
    setPendingEdits([]);
    setAppliedCount(0);
  }, [documentId]);

  // Auto-indexation RAG dès l'ouverture ou changement de texte
  useEffect(() => {
    if (!documentText.trim()) return;
    indexDocumentForRag({
      document_id: documentId,
      title: documentTitle,
      text: documentText,
    })
      .then((res) => setChunksCount(res.chunks_count))
      .catch(() => {
        // indexation paresseuse côté back prendra le relais
      });
  }, [documentId, documentTitle, documentText]);

  const handleAutoCorrect = async () => {
    if (documentText.trim().length < 5) {
      setErrorMsg("Le document est trop court pour lancer une correction.");
      return;
    }
    setErrorMsg(null);
    setIsCorrecting(true);
    try {
      const res = await runAutoCorrection({
        document_id: documentId,
        title: documentTitle,
        text: documentText,
        instruction,
        issues: lastAnalysis?.issues ?? [],
      });
      setChunksCount(res.rag_chunks_used);
      setPendingEdits(res.suggested_edits);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `${res.agent_summary}\n(${res.suggested_edits.length} modification(s) ajoutée(s) dans l'aperçu Diff.)`,
        },
      ]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erreur lors de la correction."
      );
    } finally {
      setIsCorrecting(false);
    }
  };

  const handleSendChat = async (userMessage: string) => {
    if (!documentText.trim()) {
      setErrorMsg("Importez ou saisissez un document avant de discuter avec l'assistant.");
      return;
    }
    setErrorMsg(null);
    const nextHistory = [
      ...messages.map((m) => ({ role: m.role, content: m.content })),
      { role: "user" as const, content: userMessage },
    ];
    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setIsSendingChat(true);

    try {
      const res = await sendAssistantChat({
        document_id: documentId,
        title: documentTitle,
        text: documentText,
        message: userMessage,
        history: nextHistory,
        issues: lastAnalysis?.issues ?? [],
      });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.reply,
          rag_sources: res.rag_sources,
        },
      ]);
      if (res.suggested_edits.length > 0) {
        setPendingEdits((prev) => {
          const existingOrig = new Set(prev.map((p) => p.original_text));
          const fresh = res.suggested_edits.filter(
            (e) => !existingOrig.has(e.original_text)
          );
          return [...fresh, ...prev];
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Impossible de joindre l'assistant."
      );
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleAcceptEdit = (edit: SuggestedEdit) => {
    if (documentText.includes(edit.original_text)) {
      const updated = documentText.replace(edit.original_text, edit.proposed_text);
      onTextChange(updated);
      setAppliedCount((c) => c + 1);
    }
    setPendingEdits((prev) => prev.filter((e) => e.id !== edit.id));
  };

  const handleRejectEdit = (editId: string) => {
    setPendingEdits((prev) => prev.filter((e) => e.id !== editId));
  };

  const handleAcceptAll = () => {
    let nextText = documentText;
    let count = 0;
    for (const edit of pendingEdits) {
      if (nextText.includes(edit.original_text)) {
        nextText = nextText.replace(edit.original_text, edit.proposed_text);
        count += 1;
      }
    }
    if (count > 0) {
      onTextChange(nextText);
      setAppliedCount((c) => c + count);
    }
    setPendingEdits([]);
  };

  const handleExport = async (format: ExportFormat) => {
    setErrorMsg(null);
    try {
      await downloadExportedDocument({
        title: documentTitle,
        text: documentText,
        format,
        summary_markdown: lastAnalysis?.summary.structured_markdown,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erreur lors de l'export."
      );
    }
  };

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-500/35 px-4 py-3 flex items-center gap-2.5 text-xs text-rose-200">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Header Control Card (RAG + Auto-Correction) */}
      <div className="aether-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500/25 to-cyan-500/20 border border-indigo-400/35 flex items-center justify-center text-indigo-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-white">
                Studio d&apos;Édition Multi-Agents, RAG & Export (Personne 2)
              </h2>
              <p className="text-xs text-slate-400">
                Dialoguez avec vos documents, prévisualisez les Diffs et exportez la version finale
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#070B18] border border-cyan-500/25 text-[11px] text-cyan-300 font-mono">
              <Database className="w-3.5 h-3.5" />
              RAG : {chunksCount ?? 0} chunk(s) indexé(s)
            </span>

            <button
              type="button"
              disabled={isCorrecting || documentText.trim().length < 5}
              onClick={handleAutoCorrect}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-400 hover:to-violet-500 disabled:opacity-45 shadow-aether-glow transition-all"
            >
              {isCorrecting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Génération des Diffs...
                </>
              ) : (
                <>
                  <Wand2 className="w-3.5 h-3.5" />
                  Correction automatique
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            placeholder="Consigne ciblée (ex: Simplifie l'introduction et corrige les incohérences)..."
            className="flex-1 rounded-xl bg-[#070B18] border border-white/10 focus:border-indigo-400/60 focus:outline-none px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500"
          />
        </div>
      </div>

      {/* Chat + Diff Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6">
          <AssistantChat
            messages={messages}
            isSending={isSendingChat}
            hasIssues={(lastAnalysis?.issues.length ?? 0) > 0}
            onSendMessage={handleSendChat}
          />
        </div>
        <div className="xl:col-span-6">
          <DiffPreviewList
            edits={pendingEdits}
            appliedCount={appliedCount}
            onAcceptEdit={handleAcceptEdit}
            onRejectEdit={handleRejectEdit}
            onAcceptAll={handleAcceptAll}
            onClearAll={() => setPendingEdits([])}
          />
        </div>
      </div>

      {/* Live Document Preview / Final Editor */}
      <div className="aether-panel rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileEdit className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">
              Document Final en Direct (modifiable avant export)
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            {documentText.trim() ? documentText.trim().split(/\s+/).length : 0} mots
          </span>
        </div>
        <textarea
          rows={7}
          value={documentText}
          onChange={(e) => onTextChange(e.target.value)}
          className="w-full rounded-xl bg-[#070B18] border border-white/10 focus:border-emerald-400/50 focus:outline-none p-3.5 text-xs leading-relaxed text-slate-200 font-mono resize-y"
        />
      </div>

      {/* Export Bar */}
      <ExportBar
        disabled={!documentText.trim()}
        onExport={handleExport}
      />
    </div>
  );
}
