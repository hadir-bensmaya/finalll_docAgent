import { GitCompareArrows, Check, X, CheckCheck, Trash2 } from "lucide-react";
import type { EditCategory, SuggestedEdit } from "./editorApi";

interface DiffPreviewListProps {
  edits: SuggestedEdit[];
  appliedCount: number;
  onAcceptEdit: (edit: SuggestedEdit) => void;
  onRejectEdit: (editId: string) => void;
  onAcceptAll: () => void;
  onClearAll: () => void;
}

const CATEGORY_LABELS: Record<EditCategory, string> = {
  grammar: "Orthographe / Grammaire",
  reformulation: "Reformulation",
  coherence_fix: "Correction cohérence",
  simplification: "Simplification",
  clarity: "Clarté",
};

export function DiffPreviewList({
  edits,
  appliedCount,
  onAcceptEdit,
  onRejectEdit,
  onAcceptAll,
  onClearAll,
}: DiffPreviewListProps) {
  return (
    <div className="aether-panel rounded-2xl p-5 flex flex-col h-[540px]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-300">
            <GitCompareArrows className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              Prévisualisation & Validation Diff
            </h3>
            <p className="text-xs text-slate-400">
              Inspectez chaque modification avant de l&apos;appliquer ({appliedCount} validée(s))
            </p>
          </div>
        </div>

        {edits.length > 0 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onAcceptAll}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-[11px] font-semibold text-emerald-200"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Tout accepter ({edits.length})
            </button>
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-rose-500/20 border border-white/10 text-[11px] text-slate-300"
              title="Tout ignorer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto space-y-3 pr-1">
        {edits.length === 0 ? (
          <div className="rounded-xl bg-[#070B18]/80 border border-white/5 p-6 text-center space-y-2 mt-6">
            <GitCompareArrows className="w-8 h-8 text-violet-400 mx-auto" />
            <p className="text-xs text-slate-300 font-medium">
              Aucune modification en attente de validation.
            </p>
            <p className="text-[11px] text-slate-400">
              Cliquez sur « Correction automatique » ou demandez une reformulation dans le chat pour comparer Avant / Après ici.
            </p>
          </div>
        ) : (
          edits.map((edit) => (
            <div
              key={edit.id}
              className="rounded-xl bg-[#070B18]/90 border border-white/10 hover:border-indigo-400/35 p-3.5 space-y-2.5 transition-all"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-400/30 font-semibold">
                  {CATEGORY_LABELS[edit.category] ?? edit.category}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAcceptEdit(edit)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/35 text-[11px] font-medium"
                  >
                    <Check className="w-3 h-3" />
                    Accepter
                  </button>
                  <button
                    type="button"
                    onClick={() => onRejectEdit(edit.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-500/30 text-[11px] font-medium"
                  >
                    <X className="w-3 h-3" />
                    Rejeter
                  </button>
                </div>
              </div>

              {/* Diff Avant / Après */}
              <div className="space-y-1.5 font-mono text-[11px]">
                <div className="rounded-lg bg-rose-500/10 border border-rose-500/25 px-3 py-2 text-rose-200">
                  <span className="font-bold text-rose-400 mr-2">-</span>
                  <span className="line-through opacity-85">{edit.original_text}</span>
                </div>
                <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/25 px-3 py-2 text-emerald-200">
                  <span className="font-bold text-emerald-400 mr-2">+</span>
                  <span>{edit.proposed_text}</span>
                </div>
              </div>

              <p className="text-[11px] text-slate-400">
                <span className="text-cyan-300 font-medium">Justification : </span>
                {edit.reason}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
