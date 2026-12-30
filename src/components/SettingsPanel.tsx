"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { VOICES } from "@/lib/voice";
import type { VoiceSettings } from "@/lib/voiceSettings";
import { getSpeechPlayId, speak, stopSpeaking, subscribeSpeech } from "@/lib/speechClient";

const SAMPLE_TEXT = "Hola, soy Betas. Así suena esta voz cuando te respondo.";

export default function SettingsPanel({
  open,
  onClose,
  settings,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  settings: VoiceSettings;
  onChange: (next: VoiceSettings) => void;
}) {
  const playingId = useSyncExternalStore(subscribeSpeech, getSpeechPlayId, () => null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  async function preview(voiceId: string) {
    const pid = `settings-preview:${voiceId}`;
    setError(null);
    if (playingId === pid) {
      stopSpeaking();
      return;
    }
    setBusyId(voiceId);
    try {
      await speak(SAMPLE_TEXT, voiceId, pid);
    } catch (e) {
      setError((e as Error).message || "No se pudo reproducir la voz.");
    } finally {
      setBusyId(null);
    }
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
        aria-label="Ajustes"
        className={`absolute inset-y-0 right-0 flex w-[90vw] max-w-md flex-col border-l border-border bg-card/95 shadow-[0_12px_40px_-16px_rgb(var(--glow)/0.55)] backdrop-blur-2xl transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <p className="font-display text-[16px] font-semibold tracking-tight">Ajustes</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ajustes"
            className="spring-fast grid h-9 w-9 cursor-pointer place-items-center rounded-xl border border-border bg-muted/70 text-muted-foreground hover:text-foreground active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          <section className="space-y-3">
            <div>
              <p className="text-[13px] font-semibold">Voz</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Elige la voz con la que Betas te responde. Pulsa el icono de escuchar para oír una prueba.
              </p>
            </div>

            <div role="radiogroup" aria-label="Voz de Betas" className="space-y-2">
              {VOICES.map((v) => {
                const selected = settings.voiceId === v.id;
                const pid = `settings-preview:${v.id}`;
                const playing = playingId === pid;
                const busy = busyId === v.id;
                return (
                  <div
                    key={v.id}
                    className={`flex items-center gap-2 rounded-xl border p-2 pl-3 transition-colors ${
                      selected ? "border-primary bg-primary-soft" : "border-border bg-card/70"
                    }`}
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setError(null);
                        onChange({ ...settings, voiceId: v.id });
                      }}
                      className="min-w-0 flex-1 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-lg"
                    >
                      <span className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${selected ? "border-primary" : "border-border"}`}
                        >
                          {selected && <span className="h-2 w-2 rounded-full bg-primary" />}
                        </span>
                        <span className={`text-[13px] font-semibold ${selected ? "text-primary" : "text-foreground"}`}>
                          {v.name}
                        </span>
                      </span>
                      <span className="mt-0.5 block pl-6 text-[11px] text-muted-foreground">
                        {v.description}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void preview(v.id)}
                      aria-label={playing ? `Detener prueba de voz ${v.name}` : `Probar voz ${v.name}`}
                      title={playing ? "Detener" : "Probar voz"}
                      className={`spring-fast grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg border border-border active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                        playing ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-primary"
                      }`}
                    >
                      {playing ? (
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <rect x="7" y="7" width="10" height="10" rx="1.5" />
                        </svg>
                      ) : busy ? (
                        <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
                      ) : (
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M11 5L6 9H3v6h3l5 4V5z" />
                          <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
                        </svg>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] text-danger">
                {error}
              </p>
            )}
          </section>

          <section className="mt-5 space-y-2 rounded-xl border border-border bg-muted/40 p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold">Leer las respuestas en voz alta</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Betas lee cada respuesta nueva con la voz elegida.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.autoSpeak}
                aria-label="Leer las respuestas en voz alta"
                onClick={() => onChange({ ...settings, autoSpeak: !settings.autoSpeak })}
                className={`spring-fast relative mt-0.5 h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  settings.autoSpeak ? "bg-primary" : "bg-border"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-card shadow transition-transform ${settings.autoSpeak ? "translate-x-[22px]" : "translate-x-0.5"}`}
                />
              </button>
            </div>
          </section>

          <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
            La voz y el modo Live usan la API de voz de OpenRouter. Si aparece un aviso de saldo, añade
            créditos en tu cuenta de OpenRouter.
          </p>
        </div>
      </aside>
    </div>
  );
}
