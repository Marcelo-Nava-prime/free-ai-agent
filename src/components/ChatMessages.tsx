"use client";

import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Markdown from "./Markdown";
import Tools from "./Tools";
import EmptyState from "./EmptyState";
import type { Message, Mode } from "@/lib/modes";
import { DEFAULT_VOICE_ID, VOICES } from "@/lib/voice";
import { getSpeechPlayId, speak, stopSpeaking, subscribeSpeech } from "@/lib/speechClient";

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

function SpeakerIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5L6 9H3v6h3l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  );
}

function BarsIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
      <path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" />
    </svg>
  );
}

// Speaker button on each assistant reply. The menu lists every voice and plays
// the reply with the chosen one. The main button uses the voice from Settings.
function SpeakButton({
  text,
  voiceId,
  playId,
}: {
  text: string;
  voiceId: string;
  playId: string;
}) {
  const [open, setOpen] = useState(false);
  const current = useSyncExternalStore(subscribeSpeech, getSpeechPlayId, () => null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function play(id: string) {
    const pid = `${playId}:${id}`;
    setError(null);
    if (current === pid) {
      stopSpeaking();
      return;
    }
    setBusyId(id);
    try {
      await speak(text, id, pid);
    } catch (e) {
      setError((e as Error).message || "No se pudo reproducir la voz.");
    } finally {
      setBusyId(null);
    }
  }

  const mainPid = `${playId}:${voiceId}`;
  const playingThis = current?.startsWith(`${playId}:`) ?? false;
  const mainPlaying = current === mainPid;
  const busy = busyId === voiceId;

  return (
    <div className="mt-2 flex flex-wrap items-center justify-end gap-x-2 gap-y-1 border-t border-border/60 pt-2">
      {error && (
        <span role="alert" className="mr-auto text-[11px] text-danger">
          {error}
        </span>
      )}
      <div ref={wrapRef} className="relative flex items-center gap-1">
        <button
          type="button"
          onClick={() => void play(voiceId)}
          aria-label={playingThis ? "Detener voz" : "Escuchar respuesta en voz alta"}
          title={playingThis ? "Detener voz" : "Escuchar en voz alta"}
          className="spring-fast inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-muted-foreground hover:bg-muted/70 hover:text-primary active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {mainPlaying ? (
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <rect x="7" y="7" width="10" height="10" rx="1.5" />
            </svg>
          ) : busy ? (
            <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
          ) : (
            <SpeakerIcon />
          )}
          {busy ? "Generando…" : playingThis ? "Detener" : "Escuchar"}
        </button>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label="Mostrar voces"
          aria-haspopup="menu"
          aria-expanded={open}
          title="Elegir otra voz"
          className={`spring-fast grid h-7 w-7 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-muted/70 hover:text-primary active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${open ? "bg-muted/70 text-primary" : ""}`}
        >
          <svg className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>

        {open && (
          <div
            role="menu"
            aria-label="Voces"
            className="absolute right-0 top-full z-30 mt-1.5 w-64 overflow-hidden rounded-2xl border border-border bg-card/95 p-1.5 shadow-[0_12px_32px_-12px_rgb(var(--glow)/0.55)] backdrop-blur-2xl"
          >
            <p className="px-2 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Hablar con esta voz
            </p>
            <div className="max-h-64 overflow-y-auto">
              {VOICES.map((v) => {
                const pid = `${playId}:${v.id}`;
                const active = current === pid;
                const working = busyId === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={v.id === voiceId}
                    onClick={() => void play(v.id)}
                    className={`flex w-full cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring ${active ? "bg-primary-soft" : ""}`}
                  >
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${active ? "bg-primary text-primary-foreground" : "bg-primary-soft text-primary"}`}
                      aria-hidden="true"
                    >
                      {working ? (
                        <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      ) : active ? (
                        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <rect x="7" y="7" width="10" height="10" rx="1.5" />
                        </svg>
                      ) : (
                        <BarsIcon className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                        {v.name}
                        {v.id === voiceId && (
                          <span className="text-[10px] font-normal text-muted-foreground">(ajuste)</span>
                        )}
                      </span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {working ? "Generando voz…" : v.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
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
  voiceId = DEFAULT_VOICE_ID,
}: {
  messages: Message[];
  loading: boolean;
  error: string | null;
  mode: Mode;
  onSuggestion: (text: string) => void;
  revealingIndex?: number | null;
  onRevealDone?: () => void;
  voiceId?: string;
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
                {m.content.trim().length > 0 && (
                  <SpeakButton text={m.content} voiceId={voiceId} playId={`msg-${i}`} />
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
