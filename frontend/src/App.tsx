import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Upload,
  ShieldAlert,
  Layers,
  Sparkles,
  Search,
  Bell,
  ArrowRight,
  Hexagon,
  CheckCircle2,
} from "lucide-react";
import type { AnalysisResponse, ParseResponse } from "./types/shared";
import {
  AnalysisModule,
  type AnalysisView,
} from "./features/analysis/AnalysisModule";
import { fetchAnalysisHealth } from "./features/analysis/analysisApi";
import { EditorModule } from "./features/editor/EditorModule";

type ActiveTab = AnalysisView | "editor";

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [documentTitle, setDocumentTitle] = useState("Document Nuit de l'Info");
  const [documentText, setDocumentText] = useState("");
  const [lastAnalysis, setLastAnalysis] = useState<AnalysisResponse | null>(null);
  const [isAnalysisStale, setIsAnalysisStale] = useState(false);
  const [hasInitializedSample, setHasInitializedSample] = useState(false);
  const [providerLabel, setProviderLabel] = useState("local-nlp");
  const [triggerRunCounter, setTriggerRunCounter] = useState(0);

  useEffect(() => {
    fetchAnalysisHealth()
      .then((h) => setProviderLabel(h.llm_provider))
      .catch(() => setProviderLabel("offline"));
  }, []);

  const handleDocumentParsed = (parsed: ParseResponse) => {
    setDocumentId(parsed.document_id);
    setDocumentTitle(parsed.filename);
    setDocumentText(parsed.text);
    setLastAnalysis(null);
    setIsAnalysisStale(false);
  };

  const handleTextChange = (nextText: string) => {
    setDocumentText(nextText);
    if (lastAnalysis) {
      setIsAnalysisStale(true);
    }
  };

  const handleAnalysisComplete = (res: AnalysisResponse) => {
    setDocumentId(res.document_id);
    setLastAnalysis(res);
    setIsAnalysisStale(false);
  };

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    badge?: string | number;
  }[] = [
    {
      id: "overview",
      label: "Vue d'ensemble",
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: "intake",
      label: "Import & Texte",
      icon: <Upload className="w-4 h-4" />,
    },
    {
      id: "coherence",
      label: "Cohérence",
      icon: <ShieldAlert className="w-4 h-4" />,
      badge: lastAnalysis ? lastAnalysis.issues.length : undefined,
    },
    {
      id: "summary",
      label: "Synthèse",
      icon: <Layers className="w-4 h-4" />,
    },
    {
      id: "editor",
      label: "Assistant & Diff (P2)",
      icon: <Sparkles className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row text-slate-100">
      {/* Left Sidebar (AetherOps Style) */}
      <aside className="w-full lg:w-64 shrink-0 bg-[#080C18]/95 border-b lg:border-b-0 lg:border-r border-white/[0.06] flex flex-col justify-between p-4">
        <div className="space-y-6">
          {/* Brand */}
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-aether-glow">
              <Hexagon className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-white">
                DocAgent
              </span>
              <span className="block text-[10px] text-indigo-300/80 font-medium">
                Multi-Agent AI Suite
              </span>
            </div>
          </div>

          {/* Nav Menu */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? "bg-gradient-to-r from-indigo-500/25 to-violet-500/10 text-white border border-indigo-400/35 shadow-[0_0_20px_-6px_rgba(99,102,241,0.5)]"
                      : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.04] border border-transparent"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={isActive ? "text-indigo-300" : "text-slate-400"}>
                      {item.icon}
                    </span>
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Status Cards (exactement comme la maquette) */}
        <div className="hidden lg:block space-y-3 pt-6">
          <div className="rounded-xl bg-[#0D1326]/90 border border-white/[0.07] p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
              <span>Platform status</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981]" />
            </div>
            <p className="text-[11px] text-slate-400">
              Tous les agents P1 opérationnels
            </p>
            <div className="flex items-center gap-1.5 text-[11px] text-indigo-300 pt-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Moteur : {providerLabel}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Command Bar */}
        <header className="h-16 border-b border-white/[0.06] bg-[#070B16]/75 backdrop-blur-md px-5 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrer les alertes, contradictions, extraits..."
              className="w-full rounded-xl bg-[#0D1326] border border-white/10 focus:border-indigo-400/50 focus:outline-none pl-9 pr-12 py-1.5 text-xs text-slate-200 placeholder:text-slate-500"
            />
            <span className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-white/10 font-mono">
              ⌘K
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab("coherence")}
              className="relative h-9 w-9 rounded-xl bg-[#0D1326] border border-white/10 flex items-center justify-center text-slate-300 hover:border-indigo-400/40"
              title="Voir les alertes de cohérence"
            >
              <Bell className="w-4 h-4" />
              {lastAnalysis && lastAnalysis.issues.length > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-rose-500 text-[10px] font-bold text-white flex items-center justify-center">
                  {lastAnalysis.issues.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (activeTab === "editor") setActiveTab("overview");
                setTriggerRunCounter((c) => c + 1);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-400 hover:to-violet-500 shadow-aether-glow transition-all"
            >
              <span>Analyser Document</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-5 lg:p-7 max-w-[1600px] w-full mx-auto space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                AI Document Command Center
              </h1>
              <p className="text-xs sm:text-sm text-slate-400">
                Analysez, vérifiez la cohérence, structurez et préparez vos documents en temps réel.
              </p>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">
              Doc actif : <span className="text-indigo-300">{documentTitle}</span>
            </span>
          </div>

          {activeTab === "editor" ? (
            <EditorModule
              documentId={documentId}
              documentTitle={documentTitle}
              documentText={documentText}
              lastAnalysis={lastAnalysis}
              onTextChange={handleTextChange}
            />
          ) : (
            <AnalysisModule
              activeView={activeTab}
              searchQuery={searchQuery}
              documentId={documentId}
              documentTitle={documentTitle}
              documentText={documentText}
              lastAnalysis={lastAnalysis}
              isAnalysisStale={isAnalysisStale}
              hasInitializedSample={hasInitializedSample}
              providerLabel={providerLabel}
              triggerRunCounter={triggerRunCounter}
              onMarkSampleInitialized={() => setHasInitializedSample(true)}
              onDocumentParsed={handleDocumentParsed}
              onTitleChange={setDocumentTitle}
              onTextChange={handleTextChange}
              onAnalysisComplete={handleAnalysisComplete}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
