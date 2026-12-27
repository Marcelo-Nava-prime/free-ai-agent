"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import ChatHeader from "@/components/ChatHeader";
import ChatMessages from "@/components/ChatMessages";
import ChatSidebar from "@/components/ChatSidebar";
import Composer from "@/components/Composer";
import { loadChats, saveChats, newChatId, titleFor, type Chat } from "@/lib/chats";
import type { Message, Mode } from "@/lib/modes";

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
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeIdRef = useRef<string | null>(null);
  activeIdRef.current = activeId;
  const modeRef = useRef<Mode>("chat");
  modeRef.current = mode;

  useEffect(() => {
    setChats(loadChats());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) saveChats(chats);
  }, [chats, loaded]);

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
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      const reply: Message = { role: "assistant", content: data.reply, toolCalls: data.toolCalls };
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

  return (
    <main className="flex min-h-dvh flex-col">
      <ChatHeader
        mode={mode}
        onMode={setMode}
        onMenu={() => setSidebarOpen(true)}
        menuOpen={sidebarOpen}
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
