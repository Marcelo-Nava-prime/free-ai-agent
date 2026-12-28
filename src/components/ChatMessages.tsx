"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Markdown from "./Markdown";
import Tools from "./Tools";
import EmptyState from "./EmptyState";
import type { Message, Mode } from "@/lib/modes";

// Reveals a reply word by word instead of showing it all at once.
function WritingMessage({ text, onDone, children }: { text: string; onDone: () => void; children?: ReactNode }) {
  const chunks = useMemo(() => text.match(/\S+\s*/g) ?? [], [text]);
  const [shown, setShown] = useState(0);
  const doneRef = useRef(false);

  useEffect(() => {
    doneRef.current = false;
    const total = chunks.length;
    const reduce =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (total === 0 || reduce) {
      setShown(total);
      doneRef.current = true;
      onDone();
      return;
    }
    setShown(1);
    // Pace the reveal by reply length, so long answers stay quick.
    const duration = Math.min(6500, Math.max(700, total * 26));
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const next = Math.max(1, Math.ceil(p * total));
      setShown((prev) => (prev === next ? prev : next));
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else if (!doneRef.current) {
        doneRef.current = true;
        onDone();
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [chunks, onDone]);

  return (
    <Fragment>
      <Markdown text={chunks.slice(0, shown).join("")} />
      {shown >= chunks.length ? children : null}
    </Fragment>
  );
}

export default function ChatMessages({
  messages,
  loading,
  error,
  mode,
  onSuggestion,
  revealingIndex = null,
  onRevealDone,
}: {
  messages: Message[];
  loading: boolean;
  error: string | null;
  mode: Mode;
  onSuggestion: (text: string) => void;
  revealingIndex?: number | null;
  onRevealDone?: () => void;
}) {
  const revealDone = onRevealDone ?? (() => {});
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {messages.length === 0 && <EmptyState mode={mode} onSuggestion={onSuggestion} />}

      {messages.map((m, i) => (
        <div key={i} className={`flex animate-spring ${m.role === "user" ? "justify-end" : "justify-start"}`}>
          {m.role === "user" ? (
            <div className="max-w-[88%] rounded-[20px] rounded-br-[6px] bg-gradient-to-br from-primary to-accent px-4 py-2.5 text-[15px] leading-relaxed text-primary-foreground shadow-[0_8px_20px_-10px_rgb(var(--glow)/0.8)]">
              <p className="whitespace-pre-wrap break-words">{m.content}</p>
            </div>
          ) : (
            <div className="flex w-full gap-3">
              <div className="va-float mt-0.5 hidden h-8 w-8 shrink-0 place-items-center rounded-xl border border-border bg-card/85 text-primary shadow-sm backdrop-blur-xl sm:grid" aria-hidden="true">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
                  <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
                </svg>
              </div>
              <div className="min-w-0 flex-1 rounded-[20px] rounded-tl-[6px] border border-border bg-card/85 px-4 py-3 text-[15px] shadow-[0_2px_14px_-8px_rgb(var(--glow)/0.35)] backdrop-blur-xl sm:px-5 sm:py-3.5">
                {m.role === "assistant" && revealingIndex === i ? (
                  <WritingMessage text={m.content} onDone={revealDone}>
                    {m.toolCalls && m.toolCalls.length > 0 && <Tools toolCalls={m.toolCalls} />}
                  </WritingMessage>
                ) : (
                  <Fragment>
                    <Markdown text={m.content} />
                    {m.toolCalls && m.toolCalls.length > 0 && <Tools toolCalls={m.toolCalls} />}
                  </Fragment>
                )}
              </div>
            </div>
          )}
        </div>
      ))}

      {loading && (
        <div className="flex animate-spring items-center gap-3" role="status" aria-label="Pensando">
          <div className="hidden h-8 w-8 shrink-0 place-items-center rounded-xl border border-border bg-card/85 text-primary shadow-sm backdrop-blur-xl sm:grid" aria-hidden="true">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
              <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
            </svg>
          </div>
          <div className="inline-flex items-center gap-2 rounded-[20px] rounded-tl-[6px] border border-border bg-card/85 px-4 py-3 backdrop-blur-xl">
            <span className="t-shimmer text-[14px] font-medium" data-text="Pensando">Pensando</span>
            <span className="flex items-center gap-1" aria-hidden="true">
              <span className="dot h-1.5 w-1.5 rounded-full bg-primary" />
              <span className="dot h-1.5 w-1.5 rounded-full bg-primary [animation-delay:0.15s]" />
              <span className="dot h-1.5 w-1.5 rounded-full bg-primary [animation-delay:0.3s]" />
            </span>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="animate-alert flex items-start gap-2.5 rounded-[20px] border border-danger/30 bg-danger/10 px-4 py-3 text-[13px] text-danger backdrop-blur-xl">
          <svg className="mt-0.5 h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
            <path d="M12 8v5M12 16.5h.01M10.3 4.2L2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z" />
          </svg>
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
