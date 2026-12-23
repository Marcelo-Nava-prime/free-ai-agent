"use client";

import { useState, useRef, useEffect } from "react";

type ToolCall = { name: string; args: Record<string, unknown>; result: string };
type Message = {
  role: "user" | "assistant";
  content: string;
  toolCalls?: ToolCall[];
};
type Mode = "chat" | "cowork" | "computer";

const MODES: { id: Mode; label: string; desc: string }[] = [
  { id: "chat", label: "Chat", desc: "Conversación rápida" },
  { id: "cowork", label: "Cowork", desc: "Código e informes" },
  { id: "computer", label: "Computer", desc: "Apps y trabajo pesado" },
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
    <main className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur px-4 py-3">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Free AI Agent</h1>
            <p className="text-xs text-slate-400">Chat · Cowork · Computer</p>
          </div>
          <div className="flex gap-1 rounded-lg bg-slate-800 p-1">
            {MODES.map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  mode === m.id
                    ? "bg-violet-600 text-white shadow"
                    : "text-slate-300 hover:bg-slate-700"
                }`}
                title={m.desc}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-3xl space-y-4">
          {messages.length === 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
              Modo <span className="font-medium text-violet-400">{MODES.find((m) => m.id === mode)?.label}</span>: escribe un mensaje para empezar.
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                  m.role === "user"
                    ? "bg-violet-600 text-white"
                    : "bg-slate-800 text-slate-100 shadow-lg"
                }`}
              >
                {m.content}
                {m.toolCalls && m.toolCalls.length > 0 && (
                  <details className="mt-2 text-xs text-slate-400">
                    <summary className="cursor-pointer hover:text-slate-200">
                      Herramientas usadas ({m.toolCalls.length})
                    </summary>
                    <div className="mt-1 space-y-2">
                      {m.toolCalls.map((tc, j) => (
                        <div key={j} className="rounded border border-slate-700 bg-slate-900/60 p-2">
                          <div className="font-mono font-semibold text-violet-300">
                            {tc.name}({JSON.stringify(tc.args)})
                          </div>
                          <div className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap text-slate-300">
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
            <div className="flex justify-start">
              <div className="rounded-2xl bg-slate-800 px-4 py-2 text-sm text-slate-400 shadow-lg">
                Pensando…
              </div>
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/40 p-3 text-sm text-red-300">
              {error}
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="border-t border-slate-800 bg-slate-900/80 px-4 py-3">
        <div className="mx-auto flex max-w-3xl gap-2">
          <input
            className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Escribe un mensaje…"
            disabled={loading}
          />
          <button
            onClick={send}
            disabled={loading || !input.trim()}
            className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-violet-500 disabled:opacity-50"
          >
            Enviar
          </button>
        </div>
      </div>
    </main>
  );
}
