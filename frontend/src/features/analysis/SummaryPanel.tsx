import { useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  Layers,
  Copy,
  Check,
  ArrowRightCircle,
  Download,
  Tag,
} from "lucide-react";
import type { StructuredSummary } from "../../types/shared";

interface SummaryPanelProps {
  summary: StructuredSummary | null;
  onApplyStructuredText: (markdown: string) => void;
}

export function SummaryPanel({
  summary,
  onApplyStructuredText,
}: SummaryPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!summary) return;
    await navigator.clipboard.writeText(summary.structured_markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = (format: "md" | "json") => {
    if (!summary) return;
    const content =
      format === "md"
        ? summary.structured_markdown
        : JSON.stringify(summary, null, 2);
    const blob = new Blob([content], {
      type: format === "md" ? "text/markdown;charset=utf-8" : "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${summary.title.toLowerCase().replace(/\s+/g, "_")}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="aether-panel rounded-2xl p-5 flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              Synthèse Structurée & Structuration
            </h3>
            <p className="text-xs text-slate-400">
              Transformation automatique en contenu organisé et exploitable
            </p>
          </div>
        </div>

        {summary && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 hover:border-indigo-400/40 text-xs text-slate-200"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-400" />
              )}
              {copied ? "Copié" : "Copier la synthèse"}
            </button>

            <button
              type="button"
              onClick={() => handleDownload("md")}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 hover:border-cyan-400/40 text-xs text-cyan-300"
            >
              <Download className="w-3.5 h-3.5" />
              .MD
            </button>

            <button
              type="button"
              onClick={() => handleDownload("json")}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 hover:border-violet-400/40 text-xs text-violet-300"
            >
              <Download className="w-3.5 h-3.5" />
              .JSON
            </button>

            <button
              type="button"
              onClick={() => onApplyStructuredText(summary.structured_markdown)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/20 border border-indigo-400/40 hover:bg-indigo-500/30 text-xs font-medium text-indigo-200"
            >
              <ArrowRightCircle className="w-3.5 h-3.5" />
              Remplacer le document par la synthèse
            </button>
          </div>
        )}
      </div>

      {!summary ? (
        <div className="rounded-xl bg-[#070B18]/70 border border-white/5 p-8 text-center">
          <p className="text-xs text-slate-400">
            La synthèse structurée, les entités extraites et le plan organisé apparaîtront ici après l&apos;analyse.
          </p>
        </div>
      ) : (
        <div className="space-y-4 overflow-y-auto max-h-[470px] pr-1">
          {/* Type & Entities */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-violet-500/20 text-violet-200 border border-violet-400/30">
              {summary.document_type}
            </span>
            {summary.entities.map((ent) => (
              <span
                key={ent}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-white/10 text-[11px] text-cyan-300 font-mono"
              >
                <Tag className="w-2.5 h-2.5" />
                {ent}
              </span>
            ))}
          </div>

          {/* Section Completeness Pills */}
          {summary.sections.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {summary.sections.map((sec, idx) => (
                <div
                  key={`${sec.heading}-${idx}`}
                  className="rounded-xl bg-[#070B18]/85 border border-white/10 p-3"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold text-white truncate">
                      {sec.heading}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-medium border ${
                        sec.completeness === "complete"
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                          : sec.completeness === "partial"
                          ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                          : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                      }`}
                    >
                      {sec.completeness === "complete"
                        ? "Complet"
                        : sec.completeness === "partial"
                        ? "Partiel"
                        : "Manquant"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 line-clamp-2">
                    {sec.summary}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Markdown Render */}
          <div className="rounded-xl bg-[#070B18]/90 border border-white/10 p-4 doc-markdown">
            <ReactMarkdown>{summary.structured_markdown}</ReactMarkdown>
          </div>
        </div>
      )}
    </div>
  );
}
