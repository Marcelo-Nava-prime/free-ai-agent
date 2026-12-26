"use client";

import { useState, useRef, useEffect } from "react";
import ChatHeader from "@/components/ChatHeader";
import ChatMessages from "@/components/ChatMessages";
import Composer from "@/components/Composer";
import type { Message, Mode } from "@/lib/modes";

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

  async function send(textOverride?: string) {
    const text = (textOverride ?? input).trim();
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
    <main className="flex min-h-dvh flex-col">
      <ChatHeader mode={mode} onMode={setMode} />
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
