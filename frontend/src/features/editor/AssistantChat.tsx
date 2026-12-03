import { useState } from "react";
import { Send, Bot, User, BookOpen, Loader2, Sparkles } from "lucide-react";
import type { ChatMessage } from "./editorApi";

interface AssistantChatProps {
  messages: ChatMessage[];
  isSending: boolean;
  hasIssues: boolean;
  onSendMessage: (message: string) => void;
}

const QUICK_PROMPTS = [
  "Corrige toutes les fautes d'orthographe et de grammaire",
  "Simplifie le style pour le rendre plus clair et fluide",
  "Reformule avec un ton plus professionnel et formel",
];

export function AssistantChat({
  messages,
  isSending,
  hasIssues,
  onSendMessage,
}: AssistantChatProps) {
  const [input, setInput] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput("");
    onSendMessage(trimmed);
  };

  return (
    <div className="aether-panel rounded-2xl p-5 flex flex-col h-[540px]">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              Assistant Conversationnel & RAG
            </h3>
            <p className="text-xs text-slate-400">
              Demandez des corrections, reformulations ou questions sur le document
            </p>
          </div>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {hasIssues && (
          <button
            type="button"
            disabled={isSending}
            onClick={() =>
              onSendMessage(
                "Propose des corrections pour résoudre les alertes et incohérences détectées."
              )
            }
            className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/35 transition-colors disabled:opacity-50"
          >
            <Sparkles className="w-3 h-3" />
            Résoudre les alertes P1
          </button>
        )}
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={isSending}
            onClick={() => onSendMessage(q)}
            className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-indigo-500/20 text-slate-300 hover:text-indigo-200 border border-white/10 hover:border-indigo-400/40 transition-colors disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Message History */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1 mb-3">
        {messages.length === 0 ? (
          <div className="rounded-xl bg-[#070B18]/80 border border-white/5 p-6 text-center space-y-2 mt-6">
            <Bot className="w-8 h-8 text-indigo-400 mx-auto" />
            <p className="text-xs text-slate-300 font-medium">
              L&apos;assistant RAG est prêt sur votre document actif.
            </p>
            <p className="text-[11px] text-slate-400">
              Posez une question en langage naturel ou utilisez un raccourci ci-dessus pour générer des modifications vérifiables en mode Diff.
            </p>
          </div>
        ) : (
          messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex gap-2.5 ${
                m.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {m.role === "assistant" && (
                <div className="h-7 w-7 rounded-lg bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300 shrink-0 mt-0.5">
                  <Bot className="w-3.5 h-3.5" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  m.role === "user"
                    ? "bg-gradient-to-r from-indigo-500/30 to-violet-500/25 border border-indigo-400/40 text-white"
                    : "bg-[#070B18]/90 border border-white/10 text-slate-200"
                }`}
              >
                <p className="whitespace-pre-wrap">{m.content}</p>

                {m.rag_sources && m.rag_sources.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-white/10 space-y-1">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-300">
                      <BookOpen className="w-3 h-3" />
                      Sources RAG consultées :
                    </span>
                    {m.rag_sources.map((src, sIdx) => (
                      <p
                        key={sIdx}
                        className="text-[10px] font-mono text-slate-400 bg-slate-900/80 px-2 py-1 rounded border border-white/5 truncate"
                        title={src}
                      >
                        {src}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              {m.role === "user" && (
                <div className="h-7 w-7 rounded-lg bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center text-cyan-300 shrink-0 mt-0.5">
                  <User className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
          ))
        )}

        {isSending && (
          <div className="flex items-center gap-2 text-xs text-indigo-300 px-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Consultation RAG & génération de réponse...
          </div>
        )}
      </div>

      {/* Input form */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ex: Reformule le paragraphe 2 pour qu'il soit plus clair..."
          className="flex-1 rounded-xl bg-[#070B18] border border-white/10 focus:border-indigo-400/60 focus:outline-none px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500"
        />
        <button
          type="submit"
          disabled={isSending || !input.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-400 hover:to-violet-500 disabled:opacity-45 shadow-aether-glow"
        >
          <Send className="w-3.5 h-3.5" />
          Envoyer
        </button>
      </form>
    </div>
  );
}
