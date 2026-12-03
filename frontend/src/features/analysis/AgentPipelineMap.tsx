import { CheckCircle2, AlertTriangle, Cpu } from "lucide-react";
import type { AgentTraceStep } from "../../types/shared";

interface AgentPipelineMapProps {
  trace: AgentTraceStep[];
  isAnalyzing: boolean;
  providerUsed: string;
}

export function AgentPipelineMap({
  trace,
  isAnalyzing,
  providerUsed,
}: AgentPipelineMapProps) {
  const intake = trace[0];
  const analyzer = trace[1];
  const coherence = trace[2];

  const analyzerConf = analyzer ? Math.round(analyzer.confidence) : 94;
  const coherenceConf = coherence ? Math.round(coherence.confidence) : 88;
  const hasWarning = coherence?.status === "warning";

  return (
    <div className="aether-panel rounded-2xl p-5 relative overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-white tracking-tight">
            Multi-Agent Routing & Analysis Map
          </h3>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 font-mono">
            {providerUsed}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${
              isAnalyzing
                ? "bg-indigo-500/20 text-indigo-200 border-indigo-400/40 animate-pulse"
                : "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isAnalyzing ? "bg-indigo-400" : "bg-emerald-400"
              }`}
            />
            {isAnalyzing ? "Exécution parallèle..." : "Live"}
          </span>
        </div>
      </div>

      {/* Glowing SVG Flow Map inspired by AetherOps */}
      <div className="relative rounded-xl bg-[#070B18]/80 border border-white/5 p-4 overflow-x-auto">
        <svg
          viewBox="0 0 820 190"
          className="w-full min-w-[620px] h-44 select-none"
          aria-label="Pipeline multi-agents DocAgent"
        >
          <defs>
            <linearGradient id="gradPrimary" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.9" />
              <stop offset="50%" stopColor="#6366F1" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id="gradSecondary" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.85" />
            </linearGradient>
            <linearGradient id="gradFallback" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.75" />
              <stop offset="100%" stopColor={hasWarning ? "#F59E0B" : "#34D399"} stopOpacity="0.9" />
            </linearGradient>
            <filter id="neonGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Column Labels */}
          <text x="85" y="18" fill="#94A3B8" fontSize="11" textAnchor="middle" fontWeight="500">
            Intake
          </text>
          <text x="275" y="18" fill="#94A3B8" fontSize="11" textAnchor="middle" fontWeight="500">
            Structure
          </text>
          <text x="480" y="18" fill="#94A3B8" fontSize="11" textAnchor="middle" fontWeight="500">
            Cohérence
          </text>
          <text x="695" y="18" fill="#94A3B8" fontSize="11" textAnchor="middle" fontWeight="500">
            Synthèse Prête
          </text>

          {/* Flow Ribbons */}
          <path
            d="M 102 60 C 175 60, 195 55, 258 55"
            fill="none"
            stroke="url(#gradPrimary)"
            strokeWidth="8"
            strokeOpacity="0.28"
            filter="url(#neonGlow)"
          />
          <path
            d="M 102 60 C 175 60, 195 55, 258 55"
            fill="none"
            stroke="url(#gradPrimary)"
            strokeWidth="2.5"
          />

          <path
            d="M 102 105 C 180 105, 195 105, 258 105"
            fill="none"
            stroke="url(#gradSecondary)"
            strokeWidth="6"
            strokeOpacity="0.22"
          />
          <path
            d="M 102 105 C 180 105, 195 105, 258 105"
            fill="none"
            stroke="url(#gradSecondary)"
            strokeWidth="2"
          />

          {/* Stage 2 -> Stage 3 */}
          <path
            d="M 292 55 C 370 55, 400 65, 463 65"
            fill="none"
            stroke="url(#gradPrimary)"
            strokeWidth="8"
            strokeOpacity="0.28"
            filter="url(#neonGlow)"
          />
          <path
            d="M 292 55 C 370 55, 400 65, 463 65"
            fill="none"
            stroke="url(#gradPrimary)"
            strokeWidth="2.5"
          />

          <path
            d="M 292 105 C 370 105, 400 135, 463 135"
            fill="none"
            stroke="url(#gradFallback)"
            strokeWidth="6"
            strokeOpacity="0.22"
          />
          <path
            d="M 292 105 C 370 105, 400 135, 463 135"
            fill="none"
            stroke="url(#gradFallback)"
            strokeWidth="2"
          />

          {/* Stage 3 -> Deliver */}
          <path
            d="M 497 65 C 580 65, 610 92, 675 92"
            fill="none"
            stroke="url(#gradPrimary)"
            strokeWidth="8"
            strokeOpacity="0.3"
            filter="url(#neonGlow)"
          />
          <path
            d="M 497 65 C 580 65, 610 92, 675 92"
            fill="none"
            stroke="url(#gradPrimary)"
            strokeWidth="2.5"
          />

          <path
            d="M 497 135 C 580 135, 615 95, 675 95"
            fill="none"
            stroke="url(#gradFallback)"
            strokeWidth="5"
            strokeOpacity="0.24"
          />
          <path
            d="M 497 135 C 580 135, 615 95, 675 95"
            fill="none"
            stroke="url(#gradFallback)"
            strokeWidth="2"
          />

          {/* Percentage Labels */}
          <text x="180" y="45" fill="#E2E8F0" fontSize="11" textAnchor="middle" fontWeight="600">
            100%
          </text>
          <text x="378" y="48" fill="#E2E8F0" fontSize="11" textAnchor="middle" fontWeight="600">
            {analyzerConf}%
          </text>
          <text x="585" y="64" fill="#E2E8F0" fontSize="11" textAnchor="middle" fontWeight="600">
            {coherenceConf}%
          </text>

          {/* Vertical Node Pillars */}
          <rect x="72" y="38" width="26" height="96" rx="13" fill="#0F172A" stroke="#6366F1" strokeWidth="1.5" strokeOpacity="0.65" />
          <circle cx="85" cy="60" r="6" fill="#A855F7" filter="url(#neonGlow)" />
          <circle cx="85" cy="105" r="5" fill="#38BDF8" />

          <rect x="262" y="38" width="26" height="96" rx="13" fill="#0F172A" stroke="#8B5CF6" strokeWidth="1.5" strokeOpacity="0.65" />
          <circle cx="275" cy="55" r="6" fill="#8B5CF6" filter="url(#neonGlow)" />
          <circle cx="275" cy="105" r="5" fill="#38BDF8" />

          <rect x="467" y="42" width="26" height="114" rx="13" fill="#0F172A" stroke={hasWarning ? "#F59E0B" : "#10B981"} strokeWidth="1.5" strokeOpacity="0.7" />
          <circle cx="480" cy="65" r="6" fill="#6366F1" filter="url(#neonGlow)" />
          <circle cx="480" cy="135" r="6" fill={hasWarning ? "#F59E0B" : "#10B981"} />

          {/* Deliver Node */}
          <circle cx="695" cy="93" r="20" fill="rgba(99, 102, 241, 0.18)" stroke="#818CF8" strokeWidth="2" filter="url(#neonGlow)" />
          <path d="M 687 93 L 693 99 L 705 87" fill="none" stroke="#E0E7FF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

          {/* Bottom Timing Annotations */}
          <text x="85" y="168" fill="#64748B" fontSize="10" textAnchor="middle">
            {intake ? `${intake.duration_ms} ms` : "Parser"}
          </text>
          <text x="275" y="168" fill="#64748B" fontSize="10" textAnchor="middle">
            {analyzer ? `${analyzer.duration_ms} ms` : "Analyzer"}
          </text>
          <text x="480" y="176" fill={hasWarning ? "#FBBF24" : "#64748B"} fontSize="10" textAnchor="middle">
            {coherence ? `${coherence.duration_ms} ms` : "Coherence"}
          </text>
          <text x="695" y="168" fill="#34D399" fontSize="10" textAnchor="middle">
            Validé
          </text>
        </svg>

        {/* Legend + Agent Trace Pills */}
        <div className="mt-3 pt-3 border-t border-white/5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-violet-500 shadow-[0_0_8px_#8b5cf6]" />
              Analyse sémantique & structure
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
              Extraction entités & métriques
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981]" />
              Audit cohérence & manques
            </span>
          </div>

          {trace.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {trace.map((step) => (
                <span
                  key={step.agent_name}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-white/10 text-[11px] text-slate-300"
                >
                  {step.status === "warning" ? (
                    <AlertTriangle className="w-3 h-3 text-amber-400" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  )}
                  <Cpu className="w-3 h-3 text-indigo-400" />
                  <span className="font-medium text-white">{step.agent_name}</span>
                  <span className="text-slate-400">({step.duration_ms}ms)</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
