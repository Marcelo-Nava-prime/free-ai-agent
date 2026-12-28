import { useState, useRef, useEffect, useCallback } from "react";
import ChatHeader from "@/components/ChatHeader";
import ChatMessages from "@/components/ChatMessages";
import ChatSidebar from "@/components/ChatSidebar";
import Composer from "@/components/Composer";
import CoworkPanel from "@/components/CoworkPanel";
import { loadChats, saveChats, newChatId, titleFor, type Chat } from "@/lib/chats";
import type { Message, Mode } from "@/lib/modes";
import { loadTasks, saveTasks, newTaskId, isDue, type Task } from "@/lib/tasks";
import { loadMcpServers, saveMcpServers } from "@/lib/mcpSettings";
import type { McpServer } from "@/lib/mcp";

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("chat");
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Cowork panel state
  const [panelOpen, setPanelOpen] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [mcpServers, setMcpServers] = useState<McpServer[]>([]);
  const [composioUserId, setComposioUserId] = useState<string>("");
  const [composioSessionId, setComposioSessionId] = useState<string | null>(null);
  const [browserUrl, setBrowserUrl] = useState<string | null>(null);
  const [browserShot, setBrowserShot] = useState<string | null>(null);
  const [runningTaskId, setRunningTaskId] = useState<string | null>(null);
  const [testingMcpId, setTestingMcpId] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);

  const activeIdRef = useRef<string | null>(null);
  activeIdRef.current = activeId;
  const modeRef = useRef<Mode>("chat");
  modeRef.current = mode;

  useEffect(() => {
    setChats(loadChats());
    setTasks(loadTasks());
    setMcpServers(loadMcpServers());
    try {
      let uid = window.localStorage.getItem("betas.userId");
      if (!uid) {
        uid = crypto.randomUUID();
        window.localStorage.setItem("betas.userId", uid);
      }
      setComposioUserId(uid);
      setComposioSessionId(window.localStorage.getItem("betas.composioSessionId"));
    } catch {
      // ignore
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) saveChats(chats);
  }, [chats, loaded]);

  useEffect(() => {
    if (loaded) saveTasks(tasks);
  }, [tasks, loaded]);

  useEffect(() => {
    if (loaded) saveMcpServers(mcpServers);
  }, [mcpServers, loaded]);

  useEffect(() => {
    if (!loaded) return;
    try {
      if (composioSessionId) window.localStorage.setItem("betas.composioSessionId", composioSessionId);
      else window.localStorage.removeItem("betas.composioSessionId");
    } catch {
      // ignore
    }
  }, [composioSessionId, loaded]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const upsertChat = useCallback(
    (chatId: string, updater: (c: Chat) => Chat, create: () => Chat) => {
      setChats((prev) => {
        const exists = prev.some((c) => c.id === chatId);
        const next = exists
          ? prev.map((c) => (c.id === chatId ? updater(c) : c))
          : [create(), ...prev];
        return [...next].sort((a, b) => b.updatedAt - a.updatedAt);
      });
    },
    [],
  );

  // Update browser live view from tool results.
  function ingestToolCalls(toolCalls?: { name: string; result: string }[]) {
    if (!toolCalls) return;
    for (const tc of toolCalls) {
      if (!tc.name.startsWith("browser_")) continue;
      const urlMatch = tc.result.match(/URL:\s*(.+)/);
      if (urlMatch) setBrowserUrl(urlMatch[1].trim());
      const shotMatch = tc.result.match(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/);
      if (shotMatch) setBrowserShot(shotMatch[0]);
    }
  }

  async function send(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;
    const newMsgs: Message[] = [...messages, { role: "user", content: text }];
    const chatId = activeId ?? newChatId();
    const chatMode = mode;
    if (!activeId) {
      setActiveId(chatId);
      activeIdRef.current = chatId;
    }
    setMessages(newMsgs);
    setInput("");
    setLoading(true);
    setError(null);
    upsertChat(
      chatId,
      (c) => ({ ...c, messages: newMsgs, title: titleFor(newMsgs), mode: chatMode, updatedAt: Date.now() }),
      () => ({ id: chatId, title: titleFor(newMsgs), mode: chatMode, messages: newMsgs, updatedAt: Date.now() }),
    );
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMsgs.map((m) => ({ role: m.role, content: m.content })),
          mode: chatMode,
          mcpServers,
          composioUserId,
          composioSessionId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      if (data.composioSessionId) setComposioSessionId(data.composioSessionId);
      const reply: Message = { role: "assistant", content: data.reply, toolCalls: data.toolCalls };
      ingestToolCalls(data.toolCalls);
      upsertChat(
        chatId,
        (c) => ({ ...c, messages: [...c.messages, reply], updatedAt: Date.now() }),
        () => ({ id: chatId, title: titleFor(newMsgs), mode: chatMode, messages: [...newMsgs, reply], updatedAt: Date.now() }),
      );
      if (activeIdRef.current === chatId) {
        setMessages((prev) => [...prev, reply]);
      }
    } catch (e) {
      if (activeIdRef.current === chatId) setError((e as Error).message);
    } finally {
      if (activeIdRef.current === chatId) setLoading(false);
    }
  }

  function startNewChat() {
    if (loading) return;
    setActiveId(null);
    activeIdRef.current = null;
    setMessages([]);
    setError(null);
    setInput("");
    setSidebarOpen(false);
  }

  function openChat(id: string) {
    const chat = chats.find((c) => c.id === id);
    if (!chat) return;
    setActiveId(id);
    activeIdRef.current = id;
    setMessages(chat.messages);
    setMode(chat.mode);
    setError(null);
    setLoading(false);
    setSidebarOpen(false);
  }

  function deleteChat(id: string) {
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (activeIdRef.current === id) {
      setActiveId(null);
      activeIdRef.current = null;
      setMessages([]);
      setError(null);
      setLoading(false);
    }
  }

  // Task handlers
  function addTask(t: { name: string; prompt: string; intervalMin: number }) {
    const task: Task = {
      id: newTaskId(),
      name: t.name,
      prompt: t.prompt,
      intervalMin: t.intervalMin,
      enabled: true,
      createdAt: Date.now(),
    };
    setTasks((prev) => [task, ...prev]);
  }
  function toggleTask(id: string) {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, enabled: !t.enabled } : t)));
  }
  function deleteTask(id: string) {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }
  async function runTask(id: string) {
    const task = tasks.find((t) => t.id === id);
    if (!task || runningTaskId) return;
    setRunningTaskId(id);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: task.prompt }],
          mode: "cowork",
          mcpServers,
          composioUserId,
          composioSessionId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      if (data.composioSessionId) setComposioSessionId(data.composioSessionId);
      ingestToolCalls(data.toolCalls);
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id
            ? { ...t, lastRunAt: Date.now(), lastResult: String(data.reply || "").slice(0, 500), lastError: undefined }
            : t,
        ),
      );
    } catch (e) {
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, lastRunAt: Date.now(), lastError: (e as Error).message } : t)),
      );
    } finally {
      setRunningTaskId(null);
    }
  }

  // MCP handlers
  function addMcp(s: { name: string; url: string; token?: string }) {
    const server: McpServer = { id: crypto.randomUUID(), name: s.name, url: s.url, token: s.token };
    setMcpServers((prev) => [...prev, server]);
  }
  function deleteMcp(id: string) {
    setMcpServers((prev) => prev.filter((s) => s.id !== id));
  }
  async function testMcp(id: string) {
    const server = mcpServers.find((s) => s.id === id);
    if (!server || testingMcpId) return;
    setTestingMcpId(id);
    try {
      const res = await fetch("/api/mcp/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ server }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error");
      alert(`MCP OK: ${data.toolCount} herramientas disponibles.`);
    } catch (e) {
      alert(`MCP falló: ${(e as Error).message}`);
    } finally {
      setTestingMcpId(null);
    }
  }

  // Scheduler: run due tasks while the page is open.
  useEffect(() => {
    if (!loaded) return;
    const interval = window.setInterval(() => {
      const due = tasks.find((t) => isDue(t));
      if (due && !runningTaskId) {
        void runTask(due.id);
      }
    }, 30000);
    return () => window.clearInterval(interval);
  }, [loaded, tasks, runningTaskId]);

  function takeover() {
    if (browserUrl) window.open(browserUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <main className="flex min-h-dvh flex-col">
      <ChatHeader
        mode={mode}
        onMode={setMode}
        onMenu={() => setSidebarOpen(true)}
        menuOpen={sidebarOpen}
        onPanel={() => setPanelOpen(true)}
        panelOpen={panelOpen}
      />
      <ChatSidebar
        open={sidebarOpen}
        chats={chats}
        activeId={activeId}
        onClose={() => setSidebarOpen(false)}
        onNew={startNewChat}
        onSelect={openChat}
        onDelete={deleteChat}
      />
      <CoworkPanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        tasks={tasks}
        onAddTask={addTask}
        onToggleTask={toggleTask}
        onDeleteTask={deleteTask}
        onRunTask={runTask}
        runningTaskId={runningTaskId}
        browserUrl={browserUrl}
        browserShot={browserShot}
        onTakeover={takeover}
        mcpServers={mcpServers}
        onAddMcp={addMcp}
        onDeleteMcp={deleteMcp}
        onTestMcp={testMcp}
        testingMcpId={testingMcpId}
        composioUserId={composioUserId}
      />
      <div className="flex-1 px-4 pb-4 pt-5">
        <ChatMessages
          messages={messages}
          loading={loading}
          error={error}
          mode={mode}
          onSuggestion={(s) => send(s)}
        />
        <div className="mx-auto max-w-3xl">
          <div ref={bottomRef} />
        </div>
      </div>
      <Composer
        input={input}
        loading={loading}
        onInput={setInput}
        onSend={() => send()}
        onVoice={(text) => {
          const base = input.trim();
          const full = base ? `${base} ${text}` : text;
          if (loading) {
            setInput(full);
            return;
          }
          void send(full);
        }}
      />
    </main>
  );
}
"use client";

import { useEffect, useState } from "react";
import type { Task } from "@/lib/tasks";
import type { McpServer } from "@/lib/mcp";

type Tab = "tasks" | "browser" | "mcp" | "composio";

export default function CoworkPanel({
  open,
  onClose,
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onRunTask,
  runningTaskId,
  browserUrl,
  browserShot,
  onTakeover,
  mcpServers,
  onAddMcp,
  onDeleteMcp,
  onTestMcp,
  testingMcpId,
  composioUserId,
}: {
  open: boolean;
  onClose: () => void;
  tasks: Task[];
  onAddTask: (t: { name: string; prompt: string; intervalMin: number }) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onRunTask: (id: string) => void;
  runningTaskId: string | null;
  browserUrl: string | null;
  browserShot: string | null;
  onTakeover: () => void;
  mcpServers: McpServer[];
  onAddMcp: (s: { name: string; url: string; token?: string }) => void;
  onDeleteMcp: (id: string) => void;
  onTestMcp: (id: string) => void;
  testingMcpId: string | null;
  composioUserId: string;
}) {
  const [tab, setTab] = useState<Tab>("tasks");

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Task form state
  const [tName, setTName] = useState("");
  const [tPrompt, setTPrompt] = useState("");
  const [tInterval, setTInterval] = useState(30);

  // MCP form state
  const [mName, setMName] = useState("");
  const [mUrl, setMUrl] = useState("");
  const [mToken, setMToken] = useState("");

  // Composio state
  const [cToolkit, setCToolkit] = useState("");
  const [cStatus, setCStatus] = useState<string | null>(null);
  const [cLoading, setCLoading] = useState(false);
  const [cConfigured, setCConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch("/api/composio/health")
      .then((r) => r.json())
      .then((d) => setCConfigured(!!d.configured))
      .catch(() => setCConfigured(false));
  }, [open]);

  function submitTask(e: React.FormEvent) {
    e.preventDefault();
    if (!tName.trim() || !tPrompt.trim()) return;
    onAddTask({ name: tName.trim(), prompt: tPrompt.trim(), intervalMin: Math.max(1, tInterval) });
    setTName("");
    setTPrompt("");
    setTInterval(30);
  }

  function submitMcp(e: React.FormEvent) {
    e.preventDefault();
    if (!mUrl.trim()) return;
    onAddMcp({ name: mName.trim() || "MCP", url: mUrl.trim(), token: mToken.trim() || undefined });
    setMName("");
    setMUrl("");
    setMToken("");
  }

  return (
    <div className={`fixed inset-0 z-40 ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/30 backdrop-blur-sm transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0"}`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Panel Cowork"
        className={`absolute inset-y-0 right-0 flex w-[90vw] max-w-md flex-col border-l border-border bg-card/95 shadow-[0_12px_40px_-16px_rgb(var(--glow)/0.55)] backdrop-blur-2xl transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <p className="font-display text-[16px] font-semibold tracking-tight">Cowork</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel"
            className="spring-fast grid h-9 w-9 cursor-pointer place-items-center rounded-xl border border-border bg-muted/70 text-muted-foreground hover:text-foreground active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="flex border-b border-border">
          {(["tasks", "browser", "mcp", "composio"] as Tab[]).map((t) => {
            const labels: Record<Tab, string> = { tasks: "Tareas", browser: "Navegador", mcp: "MCPs", composio: "Composio" };
            const active = tab === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`flex-1 cursor-pointer px-3 py-2.5 text-[13px] font-medium transition-colors ${active ? "border-b-2 border-primary text-primary" : "text-muted-foreground hover:text-foreground"}`}
              >
                {labels[t]}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {tab === "tasks" && (
            <div className="space-y-4">
              <form onSubmit={submitTask} className="space-y-2 rounded-xl border border-border bg-muted/40 p-3">
                <p className="text-[13px] font-semibold">Nueva tarea programada</p>
                <input
                  value={tName}
                  onChange={(e) => setTName(e.target.value)}
                  placeholder="Nombre"
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-[13px] outline-none focus:border-primary"
                />
                <textarea
                  value={tPrompt}
                  onChange={(e) => setTPrompt(e.target.value)}
                  placeholder="Qué debe hacer la IA"
                  rows={3}
                  className="w-full resize-none rounded-lg border border-border bg-card px-3 py-2 text-[13px] outline-none focus:border-primary"
                />
                <div className="flex items-center gap-2">
                  <label className="text-[12px] text-muted-foreground">Cada</label>
                  <input
                    type="number"
                    min={1}
                    value={tInterval}
                    onChange={(e) => setTInterval(Number(e.target.value))}
                    className="w-20 rounded-lg border border-border bg-card px-2 py-1.5 text-[13px] outline-none focus:border-primary"
                  />
                  <span className="text-[12px] text-muted-foreground">minutos</span>
                  <button
                    type="submit"
                    className="ml-auto rounded-lg bg-gradient-to-br from-primary to-accent px-3 py-1.5 text-[13px] font-semibold text-primary-foreground"
                  >
                    Añadir
                  </button>
                </div>
              </form>

              {tasks.length === 0 && (
                <p className="py-6 text-center text-[13px] text-muted-foreground">Sin tareas programadas.</p>
              )}
              <ul className="space-y-2">
                {tasks.map((t) => (
                  <li key={t.id} className="rounded-xl border border-border bg-card/70 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold">{t.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          cada {t.intervalMin} min · {t.enabled ? "activa" : "pausada"}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleTask(t.id)}
                          className="rounded-md border border-border px-2 py-1 text-[11px] hover:text-primary"
                        >
                          {t.enabled ? "Pausar" : "Activar"}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRunTask(t.id)}
                          disabled={runningTaskId === t.id}
                          className="rounded-md border border-border px-2 py-1 text-[11px] hover:text-primary disabled:opacity-50"
                        >
                          {runningTaskId === t.id ? "…" : "Ejecutar"}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(t.id)}
                          className="rounded-md border border-border px-2 py-1 text-[11px] hover:text-danger"
                        >
                          Borrar
                        </button>
                      </div>
                    </div>
                    {t.lastResult && (
                      <p className="mt-2 line-clamp-3 text-[11px] text-muted-foreground">{t.lastResult}</p>
                    )}
                    {t.lastError && (
                      <p className="mt-2 text-[11px] text-danger">{t.lastError}</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === "browser" && (
            <div className="space-y-3">
              <div className="rounded-xl border border-border bg-muted/40 p-3">
                <p className="text-[13px] font-semibold">Navegador en vivo</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  La IA puede abrir sitios, hacer clic y escribir. Aquí ves la última captura. Pulsa &quot;Tomar control&quot; para abrir el sitio en una pestaña.
                </p>
              </div>
              {browserUrl && (
                <p className="truncate text-[12px] text-muted-foreground">{browserUrl}</p>
              )}
              {browserShot ? (
                <img src={browserShot} alt="Captura del navegador" className="w-full rounded-lg border border-border" />
              ) : (
                <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-border text-[12px] text-muted-foreground">
                  Sin captura aún.
                </div>
              )}
              <button
                type="button"
                onClick={onTakeover}
                disabled={!browserUrl}
                className="w-full rounded-lg bg-gradient-to-br from-primary to-accent px-3 py-2 text-[13px] font-semibold text-primary-foreground disabled:opacity-50"
              >
                Tomar control (abrir sitio)
              </button>
            </div>
          )}

          {tab === "mcp" && (
            <div className="space-y-4">
              <form onSubmit={submitMcp} className="space-y-2 rounded-xl border border-border bg-muted/40 p-3">
                <p className="text-[13px] font-semibold">Añadir servidor MCP (Composio o propio)</p>
                <input
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  placeholder="Nombre (opcional)"
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-[13px] outline-none focus:border-primary"
                />
                <input
                  value={mUrl}
                  onChange={(e) => setMUrl(e.target.value)}
                  placeholder="URL del servidor MCP (https://...)"
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-[13px] outline-none focus:border-primary"
                />
                <input
                  value={mToken}
                  onChange={(e) => setMToken(e.target.value)}
                  placeholder="Token (opcional)"
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-[13px] outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-gradient-to-br from-primary to-accent px-3 py-2 text-[13px] font-semibold text-primary-foreground"
                >
                  Añadir
                </button>
              </form>

              {mcpServers.length === 0 && (
                <p className="py-6 text-center text-[13px] text-muted-foreground">Sin servidores MCP.</p>
              )}
              <ul className="space-y-2">
                {mcpServers.map((s) => (
                  <li key={s.id} className="rounded-xl border border-border bg-card/70 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold">{s.name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">{s.url}</p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => onTestMcp(s.id)}
                          disabled={testingMcpId === s.id}
                          className="rounded-md border border-border px-2 py-1 text-[11px] hover:text-primary disabled:opacity-50"
                        >
                          {testingMcpId === s.id ? "…" : "Probar"}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMcp(s.id)}
                          className="rounded-md border border-border px-2 py-1 text-[11px] hover:text-danger"
                        >
                          Borrar
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === "composio" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-muted/40 p-3">
                <p className="text-[13px] font-semibold">Composio (apps: Gmail, Slack, GitHub, ...)</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {cConfigured === null
                    ? "Comprobando configuración…"
                    : cConfigured
                      ? "API key configurada. Conecta una app para que la IA la use."
                      : "Falta COMPOSIO_API_KEY en el servidor. Añádela como secret en Cloudflare."}
                </p>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!cToolkit.trim() || cLoading) return;
                  setCLoading(true);
                  setCStatus(null);
                  try {
                    const res = await fetch("/api/composio/authorize", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ userId: composioUserId, toolkit: cToolkit.trim() }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || "Error");
                    if (data.redirectUrl) {
                      window.open(data.redirectUrl, "_blank", "noopener,noreferrer");
                      setCStatus(`Abriendo autorización para ${cToolkit}…`);
                    } else {
                      setCStatus("Sin URL de autorización.");
                    }
                  } catch (err) {
                    setCStatus(`Error: ${(err as Error).message}`);
                  } finally {
                    setCLoading(false);
                  }
                }}
                className="space-y-2 rounded-xl border border-border bg-muted/40 p-3"
              >
                <p className="text-[13px] font-semibold">Conectar una app</p>
                <input
                  value={cToolkit}
                  onChange={(e) => setCToolkit(e.target.value)}
                  placeholder="slug de app (gmail, slack, github, notion...)"
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-[13px] outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  disabled={cLoading || !cConfigured}
                  className="w-full rounded-lg bg-gradient-to-br from-primary to-accent px-3 py-2 text-[13px] font-semibold text-primary-foreground disabled:opacity-50"
                >
                  {cLoading ? "…" : "Conectar"}
                </button>
                {cStatus && <p className="text-[11px] text-muted-foreground">{cStatus}</p>}
              </form>
              <p className="text-[11px] text-muted-foreground">
                Tras autorizar, pide a la IA que use la app (ej. "envía un email"). El agente descubre las herramientas solo.
              </p>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
