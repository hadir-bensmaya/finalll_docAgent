import { useState } from "react";
import { Download, FileText, FileCode, FileType2, Loader2 } from "lucide-react";
import type { ExportFormat } from "./editorApi";

interface ExportBarProps {
  disabled: boolean;
  onExport: (format: ExportFormat) => Promise<void>;
}

export function ExportBar({ disabled, onExport }: ExportBarProps) {
  const [loadingFmt, setLoadingFmt] = useState<ExportFormat | null>(null);

  const trigger = async (fmt: ExportFormat) => {
    setLoadingFmt(fmt);
    try {
      await onExport(fmt);
    } finally {
      setLoadingFmt(null);
    }
  };

  const buttons: {
    fmt: ExportFormat;
    label: string;
    icon: React.ReactNode;
    accent: string;
  }[] = [
    {
      fmt: "pdf",
      label: "Exporter PDF",
      icon: <FileText className="w-3.5 h-3.5" />,
      accent: "bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border-rose-400/35",
    },
    {
      fmt: "docx",
      label: "Exporter DOCX",
      icon: <FileType2 className="w-3.5 h-3.5" />,
      accent: "bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 border-sky-400/35",
    },
    {
      fmt: "md",
      label: "Exporter .MD",
      icon: <FileCode className="w-3.5 h-3.5" />,
      accent: "bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 border-indigo-400/35",
    },
    {
      fmt: "json",
      label: "Exporter .JSON",
      icon: <Download className="w-3.5 h-3.5" />,
      accent: "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border-emerald-400/35",
    },
  ];

  return (
    <div className="aether-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h4 className="text-xs font-semibold text-white">
          Export du Document Final Validé
        </h4>
        <p className="text-[11px] text-slate-400">
          Téléchargez la version corrigée et validée dans le format exploitable de votre choix
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {buttons.map((b) => (
          <button
            key={b.fmt}
            type="button"
            disabled={disabled || loadingFmt !== null}
            onClick={() => void trigger(b.fmt)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors disabled:opacity-45 ${b.accent}`}
          >
            {loadingFmt === b.fmt ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              b.icon
            )}
            {b.label}
          </button>
        ))}
      </div>
    </div>
  );
}
