"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import ChatHeader from "@/components/ChatHeader";
import ChatMessages from "@/components/ChatMessages";
import ChatSidebar from "@/components/ChatSidebar";
import Composer from "@/components/Composer";
import CoworkPanel from "@/components/CoworkPanel";
import BrowserView from "@/components/BrowserView";
import FirebasePanel from "@/components/FirebasePanel";
import SettingsPanel from "@/components/SettingsPanel";
import LiveConsole from "@/components/LiveConsole";
import type { User } from "@/lib/firebase";
import { loadChats, saveChats, newChatId, titleFor, type Chat } from "@/lib/chats";
import type { Message, Mode } from "@/lib/modes";
import { loadTasks, saveTasks, newTaskId, isDue, type Task } from "@/lib/tasks";
import { loadMcpServers, saveMcpServers } from "@/lib/mcpSettings";
import type { McpServer } from "@/lib/mcp";
import {
  DEFAULT_VOICE_SETTINGS,
  loadVoiceSettings,
  saveVoiceSettings,
  type VoiceSettings,
} from "@/lib/voiceSettings";
import { speak, stopSpeaking } from "@/lib/speechClient";

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revealingIndex, setRevealingIndex] = useState<number | null>(null);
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
  const [showBrowser, setShowBrowser] = useState(false);
  const [firebaseOpen, setFirebaseOpen] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [browserShot, setBrowserShot] = useState<string | null>(null);
  const [runningTaskId, setRunningTaskId] = useState<string | null>(null);
  const [testingMcpId, setTestingMcpId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(DEFAULT_VOICE_SETTINGS);

  const bottomRef = useRef<HTMLDivElement>(null);

  const activeIdRef = useRef<string | null>(null);
  activeIdRef.current = activeId;
  const modeRef = useRef<Mode>("chat");
  modeRef.current = mode;
  const messagesRef = useRef<Message[]>([]);
  const loadingRef = useRef(false);
  const voiceSettingsRef = useRef<VoiceSettings>(DEFAULT_VOICE_SETTINGS);
  voiceSettingsRef.current = voiceSettings;

  useEffect(() => {
    setChats(loadChats());
    setTasks(loadTasks());
    setMcpServers(loadMcpServers());
    setVoiceSettings(loadVoiceSettings());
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
    if (loaded) saveVoiceSettings(voiceSettings);
  }, [voiceSettings, loaded]);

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

  const handleRevealDone = useCallback(() => setRevealingIndex(null), []);

  // Keep the newest words in view while the reply writes itself.
  useEffect(() => {
    if (revealingIndex === null) return;
    const id = window.setInterval(() => {
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 240;
      if (nearBottom) bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, 350);
    return () => window.clearInterval(id);
  }, [revealingIndex]);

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
      setShowBrowser(true);
      const urlMatch = tc.result.match(/URL:\s*(.+)/);
      if (urlMatch) setBrowserUrl(urlMatch[1].trim());
      const shotMatch = tc.result.match(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/);
      if (shotMatch) setBrowserShot(shotMatch[0]);
    }
  }

  async function send(textOverride?: string, opts?: { speak?: boolean }): Promise<string | null> {
    let text = (textOverride ?? input).trim();
    if (!text || loadingRef.current) return null;

    // @browser command: show the interactive browser in the chat.
    if (text.toLowerCase().includes("@browser")) {
      const after = text.replace(/@browser/i, "").trim();
      setShowBrowser(true);
      if (after) setBrowserUrl(after);
      text = after;
      if (!text) {
        setInput("");
        return null;
      }
    }
    const newMsgs: Message[] = [...messagesRef.current, { role: "user", content: text }];
    const chatId = activeId ?? newChatId();
    const chatMode = mode;
    if (!activeId) {
      setActiveId(chatId);
      activeIdRef.current = chatId;
    }
    messagesRef.current = newMsgs;
    setMessages(newMsgs);
    setRevealingIndex(null);
    setInput("");
    loadingRef.current = true;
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
        const next = [...messagesRef.current, reply];
        messagesRef.current = next;
        setMessages(next);
        setRevealingIndex(newMsgs.length);
        const shouldSpeak = opts?.speak ?? (chatMode !== "live" && voiceSettingsRef.current.autoSpeak);
        if (shouldSpeak && typeof data.reply === "string" && data.reply.trim()) {
          void speak(data.reply, voiceSettingsRef.current.voiceId, `msg-${newMsgs.length}`).catch((e) => {
            if (activeIdRef.current === chatId) {
              setError((e as Error).message || "No se pudo reproducir la voz.");
            }
          });
        }
      }
      return typeof data.reply === "string" ? data.reply : "";
    } catch (e) {
      if (activeIdRef.current === chatId) setError((e as Error).message);
      return null;
    } finally {
      loadingRef.current = false;
      if (activeIdRef.current === chatId) setLoading(false);
    }
  }

  function startNewChat() {
    if (loading) return;
    setActiveId(null);
    activeIdRef.current = null;
    messagesRef.current = [];
    setMessages([]);
    setRevealingIndex(null);
    setError(null);
    setInput("");
    setSidebarOpen(false);
    stopSpeaking();
  }

  function openChat(id: string) {
    const chat = chats.find((c) => c.id === id);
    if (!chat) return;
    setActiveId(id);
    activeIdRef.current = id;
    messagesRef.current = chat.messages;
    setMessages(chat.messages);
    setRevealingIndex(null);
    setMode(chat.mode);
    stopSpeaking();
    setError(null);
    setLoading(false);
    setSidebarOpen(false);
  }

  function deleteChat(id: string) {
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (activeIdRef.current === id) {
      setActiveId(null);
      activeIdRef.current = null;
      messagesRef.current = [];
      setMessages([]);
      setRevealingIndex(null);
      setError(null);
      loadingRef.current = false;
      setLoading(false);
      stopSpeaking();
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
        onFirebase={() => setFirebaseOpen(true)}
        firebaseUser={firebaseUser?.email || firebaseUser?.uid || null}
        onSettings={() => setSettingsOpen(true)}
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
          onSuggestion={(s) => void send(s, mode === "live" ? { speak: true } : undefined)}
          revealingIndex={revealingIndex}
          onRevealDone={handleRevealDone}
          voiceId={voiceSettings.voiceId}
        />
        {showBrowser && (
          <div className="mx-auto max-w-3xl">
            <BrowserView
              initialUrl={browserUrl}
              onClose={() => setShowBrowser(false)}
            />
          </div>
        )}
        <FirebasePanel
          open={firebaseOpen}
          onClose={() => setFirebaseOpen(false)}
          onAuthChange={setFirebaseUser}
        />
        <SettingsPanel
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          settings={voiceSettings}
          onChange={setVoiceSettings}
        />
        <div className="mx-auto max-w-3xl">
          <div ref={bottomRef} />
        </div>
      </div>
      {mode === "live" ? (
        <LiveConsole
          voiceId={voiceSettings.voiceId}
          onSend={(text) => send(text, { speak: false })}
        />
      ) : (
        <Composer
          input={input}
          loading={loading}
          onInput={setInput}
          onSend={() => void send()}
          lastReply={[...messages].reverse().find((m) => m.role === "assistant")?.content ?? null}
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
      )}
    </main>
  );
}
