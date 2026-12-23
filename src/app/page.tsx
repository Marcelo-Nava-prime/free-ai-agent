"use client";

import { useState, useRef, useEffect } from "react";

type ToolCall = { name: string; args: Record<string, unknown>; result: string };
type Message = {
  role: "user" | "assistant";
  content: string;
  toolCalls?: ToolCall[];
};
type Mode = "chat" | "cowork" | "computer";

const MODES: { id: Mode; label: string }[] = [
  { id: "chat", label: "Chat" },
  { id: "cowork", label: "Cowork" },
  { id: "computer", label: "Computer" },
];

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("chat");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    const newMsgs: Message[] = [...messages, { role: "user", content: text }];
    setMessages(newMsgs);
    setInput("");
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMsgs.map((m) => ({ role: m.role, content: m.content })),
          mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.reply, toolCalls: data.toolCalls },
      ]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-[#f2f2f7] dark:bg-black">
      <header className="sticky top-0 z-10 border-b border-black/5 bg-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-black/80">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#007aff] text-white font-bold text-sm shadow-sm">
              AI
            </div>
            <span className="text-[17px] font-semibold tracking-tight">Free AI Agent</span>
          </div>
          <div className="flex rounded-lg bg-[#e5e5ea] p-0.5 dark:bg-[#2c2c2e]">
            {MODES.map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`rounded-md px-3 py-1 text-[13px] font-medium transition-all duration-200 ${
                  mode === m.id
                    ? "bg-white text-[#007aff] shadow-sm dark:bg-[#3a3a3c] dark:text-[#0a84ff]"
                    : "text-[#8e8e93] hover:text-[#1c1c1e] dark:hover:text-white"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto max-w-2xl space-y-3">
          {messages.length === 0 && (
            <div className="animate-spring rounded-2xl bg-white p-6 text-center shadow-sm dark:bg-[#1c1c1e]">
              <p className="text-[15px] text-[#8e8e93]">
                Modo <span className="font-semibold text-[#007aff] dark:text-[#0a84ff]">{MODES.find((m) => m.id === mode)?.label}</span>
              </p>
              <p className="mt-1 text-[13px] text-[#8e8e93]">Escribe un mensaje para empezar.</p>
            </div>
          )}
          {messages.map((m, i) => (
            <div
              key={i}
              className={`flex animate-fade-slide ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#007aff] text-white shadow-sm"
                    : "bg-white text-[#1c1c1e] shadow-sm dark:bg-[#1c1c1e] dark:text-white"
                }`}
              >
                <p className="whitespace-pre-wrap">{m.content}</p>
                {m.toolCalls && m.toolCalls.length > 0 && (
                  <details className="mt-2 text-[12px] opacity-70">
                    <summary className="cursor-pointer font-medium">Herramientas ({m.toolCalls.length})</summary>
                    <div className="mt-1 space-y-1.5">
                      {m.toolCalls.map((tc, j) => (
                        <div key={j} className="rounded-xl bg-black/5 p-2 dark:bg-white/5">
                          <div className="font-mono text-[11px] font-semibold text-[#007aff] dark:text-[#0a84ff]">
                            {tc.name}
                          </div>
                          <div className="mt-0.5 max-h-24 overflow-auto whitespace-pre-wrap text-[11px]">
                            {tc.result}
                          </div>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start animate-fade-slide">
              <div className="rounded-2xl bg-white px-4 py-2.5 text-[15px] text-[#8e8e93] shadow-sm dark:bg-[#1c1c1e]">
                <span className="inline-flex gap-1">
                  <span className="animate-pulse">●</span>
                  <span className="animate-pulse" style={{ animationDelay: "0.2s" }}>●</span>
                  <span className="animate-pulse" style={{ animationDelay: "0.4s" }}>●</span>
                </span>
              </div>
            </div>
          )}
          {error && (
            <div className="animate-spring rounded-2xl bg-red-50 p-3 text-[13px] text-red-600 shadow-sm dark:bg-red-950/30 dark:text-red-400">
              {error}
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="sticky bottom-0 border-t border-black/5 bg-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-black/80">
        <div className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-3">
          <input
            className="flex-1 rounded-full border border-[#e5e5ea] bg-white px-4 py-2.5 text-[15px] text-[#1c1c1e] placeholder-[#8e8e93] transition focus:border-[#007aff] focus:outline-none focus:ring-2 focus:ring-[#007aff]/20 dark:border-[#38383a] dark:bg-[#1c1c1e] dark:text-white dark:placeholder-[#8e8e93]"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Mensaje"
            disabled={loading}
          />
          <button
            onClick={send}
            disabled={loading || !input.trim()}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#007aff] text-white shadow-sm transition hover:bg-[#0066d6] active:scale-95 disabled:opacity-40 dark:bg-[#0a84ff]"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </main>
  );
}
