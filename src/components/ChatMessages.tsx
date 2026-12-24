import Markdown from "./Markdown";
import Tools from "./Tools";
import EmptyState from "./EmptyState";
import type { Message, Mode } from "@/lib/modes";

export default function ChatMessages({
  messages,
  loading,
  error,
  mode,
  onSuggestion,
}: {
  messages: Message[];
  loading: boolean;
  error: string | null;
  mode: Mode;
  onSuggestion: (text: string) => void;
}) {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {messages.length === 0 && <EmptyState mode={mode} onSuggestion={onSuggestion} />}

      {messages.map((m, i) => (
        <div key={i} className={`flex animate-fade-slide ${m.role === "user" ? "justify-end" : "justify-start"}`}>
          {m.role === "user" ? (
            <div className="max-w-[85%] rounded-[22px] rounded-br-[8px] bg-[#007aff] px-4 py-2.5 text-[15px] leading-relaxed text-white shadow-[0_2px_8px_rgba(0,122,255,0.25)]">
              <p className="whitespace-pre-wrap break-words">{m.content}</p>
            </div>
          ) : (
            <div className="flex w-full max-w-full gap-3">
              <div className="mt-0.5 hidden h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-b from-[#1a8cff] to-[#0066d6] text-[11px] font-bold text-white sm:grid">
                AI
              </div>
              <div className="min-w-0 flex-1 text-[15px] leading-relaxed">
                <Markdown text={m.content} />
                {m.toolCalls && m.toolCalls.length > 0 && <Tools toolCalls={m.toolCalls} />}
              </div>
            </div>
          )}
        </div>
      ))}

      {loading && (
        <div className="flex animate-fade-slide items-center gap-3">
          <div className="hidden h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-b from-[#1a8cff] to-[#0066d6] text-[11px] font-bold text-white sm:grid">
            AI
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.06)] dark:bg-[#1c1c1e]">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#8e8e93] [animation-delay:-0.3s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#8e8e93] [animation-delay:-0.15s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#8e8e93]" />
          </div>
        </div>
      )}

      {error && (
        <div className="animate-spring rounded-2xl border border-red-200/60 bg-red-50 px-4 py-3 text-[13px] text-red-600 dark:border-red-500/20 dark:bg-red-950/40 dark:text-red-400">
          {error}
        </div>
      )}
    </div>
  );
}
