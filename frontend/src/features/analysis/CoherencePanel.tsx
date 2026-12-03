import { useState } from "react";
import {
  AlertTriangle,
  AlertOctagon,
  HelpCircle,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type { IssueItem, IssueType } from "../../types/shared";

interface CoherencePanelProps {
  issues: IssueItem[];
  coherenceScore: number | null;
}

const TYPE_LABELS: Record<IssueType, string> = {
  contradiction: "Contradiction",
  missing_info: "Info manquante",
  ambiguity: "Ambiguïté",
  quality: "Qualité",
};

export function CoherencePanel({ issues, coherenceScore }: CoherencePanelProps) {
  const [filter, setFilter] = useState<"all" | IssueType>("all");
  const [resolvedIds, setResolvedIds] = useState<Set<string>>(new Set());

  const toggleResolved = (id: string) => {
    setResolvedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filtered =
    filter === "all" ? issues : issues.filter((issue) => issue.type === filter);

  const severityBadge = (sev: IssueItem["severity"]) => {
    if (sev === "high") {
      return "bg-rose-500/15 text-rose-300 border-rose-500/35";
    }
    if (sev === "medium") {
      return "bg-amber-500/15 text-amber-300 border-amber-500/35";
    }
    return "bg-sky-500/15 text-sky-300 border-sky-500/35";
  };

  const typeIcon = (type: IssueType) => {
    if (type === "contradiction") return <AlertOctagon className="w-4 h-4 text-rose-400" />;
    if (type === "missing_info") return <AlertTriangle className="w-4 h-4 text-amber-400" />;
    if (type === "ambiguity") return <HelpCircle className="w-4 h-4 text-sky-400" />;
    return <Sparkles className="w-4 h-4 text-violet-400" />;
  };

  return (
    <div className="aether-panel rounded-2xl p-5 flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              Alertes de Cohérence & Manques
            </h3>
            <p className="text-xs text-slate-400">
              Audit automatique des contradictions et données incomplètes
            </p>
          </div>
        </div>
        {coherenceScore !== null && (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-900 border border-white/10 text-slate-200">
            {issues.length} alerte(s)
          </span>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-1.5 mb-4">
        {(["all", "contradiction", "missing_info", "ambiguity", "quality"] as const).map(
          (f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                filter === f
                  ? "bg-indigo-500/25 text-indigo-200 border-indigo-400/45"
                  : "bg-slate-900/70 text-slate-400 border-white/5 hover:text-slate-200"
              }`}
            >
              {f === "all" ? `Toutes (${issues.length})` : TYPE_LABELS[f]}
            </button>
          )
        )}
      </div>

      {/* Issue List */}
      <div className="space-y-3 overflow-y-auto max-h-[470px] pr-1">
        {filtered.length === 0 ? (
          <div className="rounded-xl bg-[#070B18]/70 border border-white/5 p-6 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
            <p className="text-xs font-medium text-slate-200">
              {coherenceScore === null
                ? "Lancez une analyse pour inspecter la cohérence du document."
                : "Aucune anomalie détectée dans cette catégorie !"}
            </p>
          </div>
        ) : (
          filtered.map((issue) => {
            const isDone = resolvedIds.has(issue.id);
            return (
              <div
                key={issue.id}
                className={`rounded-xl p-3.5 border transition-all ${
                  isDone
                    ? "bg-slate-900/40 border-emerald-500/20 opacity-65"
                    : "bg-[#070B18]/85 border-white/10 hover:border-indigo-400/35"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 shrink-0">{typeIcon(issue.type)}</div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-white">
                          {issue.title}
                        </span>
                        <span
                          className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border font-semibold ${severityBadge(
                            issue.severity
                          )}`}
                        >
                          {issue.severity}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">
                          {TYPE_LABELS[issue.type]}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                        {issue.message}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleResolved(issue.id)}
                    className={`shrink-0 text-[11px] px-2.5 py-1 rounded-lg border transition-colors ${
                      isDone
                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                        : "bg-slate-900 text-slate-300 border-white/10 hover:border-indigo-400/40"
                    }`}
                  >
                    {isDone ? "Vérifié" : "Marquer"}
                  </button>
                </div>

                {issue.excerpt && (
                  <div className="mt-2.5 rounded-lg bg-slate-900/90 border border-white/5 px-3 py-2 text-[11px] font-mono text-amber-200/90">
                    {issue.excerpt}
                  </div>
                )}

                <div className="mt-2 text-[11px] text-cyan-300/90 flex items-start gap-1.5">
                  <span className="font-semibold shrink-0">Action suggérée :</span>
                  <span className="text-slate-300">{issue.suggestion}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
