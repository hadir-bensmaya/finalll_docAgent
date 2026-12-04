import { useRef, useState } from "react";
import { UploadCloud, FileText, Sparkles, Wand2, Globe2, Loader2, PlugZap, X } from "lucide-react";
import type { SampleDocument } from "../../types/shared";

interface DocumentUploaderProps {
  title: string;
  text: string;
  domainContext: string;
  samples: SampleDocument[];
  isParsing: boolean;
  isAnalyzing: boolean;
  onTitleChange: (val: string) => void;
  onTextChange: (val: string) => void;
  onDomainContextChange: (val: string) => void;
  onUploadFile: (file: File) => void;
  onSelectSample: (sample: SampleDocument) => void;
  onRunAnalysis: () => void;
}

export function DocumentUploader({
  title,
  text,
  domainContext,
  samples,
  isParsing,
  isAnalyzing,
  onTitleChange,
  onTextChange,
  onDomainContextChange,
  onUploadFile,
  onSelectSample,
  onRunAnalysis,
}: DocumentUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showHostImport, setShowHostImport] = useState(false);
  const [hostJsonInput, setHostJsonInput] = useState("");
  const [hostImportError, setHostImportError] = useState<string | null>(null);

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  const applyHostPayload = (rawJson: string) => {
    setHostImportError(null);
    try {
      const parsed = JSON.parse(rawJson) as {
        title?: string;
        text?: string;
        content?: string;
        domain_context?: string;
      };
      const importedText = (parsed.text ?? parsed.content ?? "").trim();
      if (!importedText) {
        setHostImportError("Le JSON doit contenir un champ 'text' ou 'content'.");
        return;
      }
      if (parsed.title) onTitleChange(parsed.title);
      if (parsed.domain_context) onDomainContextChange(parsed.domain_context);
      onTextChange(importedText);
      setShowHostImport(false);
      setHostJsonInput("");
    } catch {
      setHostImportError("JSON invalide. Exemple : {\"title\": \"Rapport\", \"text\": \"...\"}");
    }
  };

  const simulateMainAppPayload = () => {
    const payload = {
      title: "Données collectées — Application Nationale",
      domain_context: "Portail Web Nuit de l'Info",
      text:
        "# Synthèse terrain collectée par l'application principale\n\n" +
        "Les capteurs du site pilote ont relevé une baisse de 18% de la consommation entre 2024 et 2025. " +
        "Toutefois, le rapport trimestriel indique une hausse de 12% sur la même période.\n" +
        "Budget validé pour la phase 2 : 25 000 €. Responsable de suivi : TODO.",
    };
    applyHostPayload(JSON.stringify(payload));
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onUploadFile(file);
  };

  return (
    <div className="aether-panel rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              Source Documentaire & Ingestion
            </h3>
            <p className="text-xs text-slate-400">
              Importez un fichier (.pdf, .docx, .txt, .md) ou collez votre contenu
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHostImport((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/30 transition-colors"
          >
            <PlugZap className="w-3.5 h-3.5 text-cyan-300" />
            Importer depuis l&apos;app principale
          </button>

          <button
            type="button"
            disabled={isAnalyzing || text.trim().length < 10}
            onClick={onRunAnalysis}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-400 hover:to-violet-500 disabled:opacity-45 disabled:cursor-not-allowed shadow-aether-glow transition-all"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analyse multi-agents...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                Lancer l&apos;Analyse
              </>
            )}
          </button>
        </div>
      </div>

      {/* Panneau d'intégration Application Principale (JSON / URL / postMessage) */}
      {showHostImport && (
        <div className="rounded-xl bg-[#070B18] border border-cyan-500/30 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-cyan-200 flex items-center gap-1.5">
              <PlugZap className="w-3.5 h-3.5 text-cyan-400" />
              Importation depuis l&apos;application hôte (JSON, URL ?text=..., ou postMessage)
            </span>
            <button
              type="button"
              onClick={() => setShowHostImport(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <textarea
            rows={3}
            value={hostJsonInput}
            onChange={(e) => setHostJsonInput(e.target.value)}
            placeholder='Collez un flux JSON de l’application principale : {"title": "...", "text": "...", "domain_context": "..."}'
            className="w-full rounded-lg bg-slate-900/90 border border-white/10 px-3 py-2 text-[11px] font-mono text-slate-200 focus:border-cyan-400/50 focus:outline-none"
          />
          {hostImportError && (
            <p className="text-[11px] text-rose-300">{hostImportError}</p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => applyHostPayload(hostJsonInput)}
              disabled={!hostJsonInput.trim()}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-500/20 text-cyan-200 border border-cyan-400/35 hover:bg-cyan-500/30 disabled:opacity-40"
            >
              Charger ce JSON
            </button>
            <button
              type="button"
              onClick={simulateMainAppPayload}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-500/20 text-indigo-200 border border-indigo-400/35 hover:bg-indigo-500/30"
            >
              Simuler un flux App Principale
            </button>
          </div>
        </div>
      )}

      {/* Exemples rapides */}
      {samples.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <Wand2 className="w-3 h-3 text-violet-400" />
            Exemples rapides :
          </span>
          {samples.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectSample(s)}
              title={s.description}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-indigo-500/20 text-slate-300 hover:text-indigo-200 border border-white/10 hover:border-indigo-400/40 transition-colors"
            >
              {s.category} : {s.title.split("(")[0].trim()}
            </button>
          ))}
        </div>
      )}

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded-xl border border-dashed p-4 transition-all flex flex-wrap items-center justify-between gap-3 ${
          isDragging
            ? "border-indigo-400 bg-indigo-500/15"
            : "border-indigo-500/25 bg-[#070B18]/70 hover:border-indigo-400/50 hover:bg-[#0A1022]"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".txt,.md,.pdf,.docx,.json,.csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadFile(f);
            e.target.value = "";
          }}
        />
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-slate-800/80 border border-white/10 flex items-center justify-center text-cyan-300">
            {isParsing ? (
              <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
            ) : (
              <UploadCloud className="w-5 h-5" />
            )}
          </div>
          <div>
            <p className="text-xs font-medium text-slate-200">
              {isParsing
                ? "Extraction du document en cours..."
                : "Glissez-déposez un document ici ou cliquez pour parcourir"}
            </p>
            <p className="text-[11px] text-slate-400">
              PDF, DOCX, Markdown, TXT, JSON, CSV — Extraction automatique & détection de structure
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-900 border border-white/10 text-slate-300 font-mono">
            {wordCount} mots
          </span>
          {text.trim().length > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTitleChange("Nouveau document");
                onTextChange("");
              }}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/35 text-slate-300 hover:text-rose-200 transition-colors"
            >
              Vider
            </button>
          )}
        </div>
      </div>

      {/* Metadata inputs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Titre du document
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Ex: Rapport ÉcoCampus"
            className="w-full rounded-xl bg-[#070B18] border border-white/10 focus:border-indigo-400/60 focus:outline-none px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
          />
        </div>
        <div>
          <label className="flex items-center gap-1 text-[11px] font-medium text-slate-400 mb-1">
            <Globe2 className="w-3 h-3 text-cyan-400" />
            Contexte app hôte (optionnel — Nuit de l&apos;Info)
          </label>
          <input
            type="text"
            value={domainContext}
            onChange={(e) => onDomainContextChange(e.target.value)}
            placeholder="Ex: Portail citoyen, suivi énergétique..."
            className="w-full rounded-xl bg-[#070B18] border border-white/10 focus:border-indigo-400/60 focus:outline-none px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
          />
        </div>
      </div>

      {/* Raw Textarea */}
      <div>
        <textarea
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          rows={9}
          placeholder="Collez ou saisissez votre rapport, compte-rendu, formulaire ou fiche descriptive ici..."
          className="w-full rounded-xl bg-[#070B18] border border-white/10 focus:border-indigo-400/60 focus:outline-none p-3.5 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 font-mono resize-y"
        />
      </div>
    </div>
  );
}
