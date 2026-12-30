"use client";

import { useEffect, useRef, useState } from "react";
import { stopSpeaking, speak } from "@/lib/speechClient";

type LiveState = "idle" | "listening" | "transcribing" | "thinking" | "speaking";

const MAX_TURN_MS = 20000;
const SILENCE_MS = 1100;
const SPEECH_RMS = 0.018;
const MAX_WAIT_MS = 8000;

function pickMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((t) =>
    MediaRecorder.isTypeSupported(t),
  );
}

function extForType(type: string): string {
  const base = type.split(";")[0].trim().toLowerCase();
  if (base === "audio/mp4" || base === "audio/m4a" || base === "audio/x-m4a") return "m4a";
  if (base === "audio/ogg") return "ogg";
  if (base === "audio/mpeg" || base === "audio/mp3") return "mp3";
  if (base === "audio/wav" || base === "audio/x-wav") return "wav";
  return "webm";
}

export default function LiveConsole({
  voiceId,
  onSend,
}: {
  voiceId: string;
  onSend: (text: string) => Promise<string | null>;
}) {
  const [active, setActive] = useState(false);
  const [state, setState] = useState<LiveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState("");

  const activeRef = useRef(false);
  const sessionRef = useRef<AbortController | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const onSendRef = useRef(onSend);
  const voiceIdRef = useRef(voiceId);

  useEffect(() => {
    onSendRef.current = onSend;
  }, [onSend]);

  useEffect(() => {
    voiceIdRef.current = voiceId;
  }, [voiceId]);

  useEffect(() => {
    return () => {
      activeRef.current = false;
      sessionRef.current?.abort();
      stopSpeaking();
      try {
        if (recorderRef.current && recorderRef.current.state !== "inactive") {
          recorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  function cleanupStream() {
    try {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    recorderRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  function stopSession() {
    activeRef.current = false;
    sessionRef.current?.abort();
    sessionRef.current = null;
    cleanupStream();
    stopSpeaking();
    setActive(false);
    setState("idle");
  }

  // Records one spoken turn and stops when the user goes quiet.
  function recordTurn(stream: MediaStream, signal: AbortSignal): Promise<Blob | null> {
    return new Promise((resolve) => {
      const mime = pickMime();
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      } catch {
        resolve(null);
        return;
      }

      const chunks: Blob[] = [];
      let audioCtx: AudioContext | null = null;
      let timer: number | null = null;
      let settled = false;
      let discard = false;

      const cleanup = () => {
        if (timer !== null) {
          window.clearInterval(timer);
          timer = null;
        }
        if (audioCtx) {
          try {
            void audioCtx.close();
          } catch {
            // ignore
          }
          audioCtx = null;
        }
        signal.removeEventListener("abort", onAbort);
        if (recorderRef.current === recorder) recorderRef.current = null;
      };
      const settle = (blob: Blob | null) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(blob);
      };
      const stop = (shouldDiscard: boolean) => {
        if (settled) return;
        discard = shouldDiscard;
        try {
          if (recorder.state !== "inactive") recorder.stop();
          else settle(null);
        } catch {
          settle(null);
        }
      };
      const onAbort = () => stop(true);
      signal.addEventListener("abort", onAbort, { once: true });

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder.onerror = () => settle(null);
      recorder.onstop = () => {
        if (discard) {
          settle(null);
          return;
        }
        const type = recorder.mimeType || mime || "audio/webm";
        settle(new Blob(chunks, { type }));
      };

      try {
        recorder.start();
      } catch {
        settle(null);
        return;
      }
      recorderRef.current = recorder;

      // Silence detection from the live microphone signal.
      const startedAt = performance.now();
      let heardSpeech = false;
      let lastVoiceAt = 0;

      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctx) {
          audioCtx = new Ctx();
          void audioCtx.resume().catch(() => {});
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 1024;
          analyser.smoothingTimeConstant = 0.4;
          source.connect(analyser);
          const samples = new Float32Array(analyser.fftSize);
          timer = window.setInterval(() => {
            if (settled) return;
            analyser.getFloatTimeDomainData(samples);
            let sum = 0;
            for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
            const rms = Math.sqrt(sum / samples.length);
            const now = performance.now();
            if (rms > SPEECH_RMS) {
              heardSpeech = true;
              lastVoiceAt = now;
            }
            if (heardSpeech && now - lastVoiceAt > SILENCE_MS) {
              stop(false);
              return;
            }
            if (now - startedAt > MAX_TURN_MS) stop(!heardSpeech);
          }, 100);
        } else {
          timer = window.setTimeout(() => stop(false), MAX_WAIT_MS);
        }
      } catch {
        timer = window.setTimeout(() => stop(false), MAX_WAIT_MS);
      }
    });
  }

  async function transcribe(blob: Blob, signal: AbortSignal): Promise<string | null> {
    const form = new FormData();
    form.append("audio", blob, `voz.${extForType(blob.type)}`);
    let res: Response;
    try {
      res = await fetch("/api/transcribe", { method: "POST", body: form, signal });
    } catch {
      if (signal.aborted) return null;
      throw new Error("No se pudo enviar el audio para transcribir.");
    }
    const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
    if (!res.ok) {
      if (res.status === 422) return null;
      throw new Error(data.error || "No se pudo transcribir el audio.");
    }
    const text = (data.text || "").trim();
    return text || null;
  }

  async function startSession() {
    if (activeRef.current) return;
    setError(null);
    setHeard("");
    setReply("");
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError("Tu navegador no permite usar el micrófono en el modo Live.");
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch {
      setError("No se pudo usar el micrófono. Revisa el permiso.");
      return;
    }

    streamRef.current = stream;
    const session = new AbortController();
    sessionRef.current = session;
    activeRef.current = true;
    setActive(true);

    try {
      while (activeRef.current) {
        setState("listening");
        const blob = await recordTurn(stream, session.signal);
        if (!blob || !activeRef.current) break;
        if (blob.size < 500) continue;

        setState("transcribing");
        const transcript = await transcribe(blob, session.signal);
        if (!activeRef.current) break;
        if (!transcript) continue;
        setHeard(transcript);

        setState("thinking");
        const answer = await onSendRef.current(transcript);
        if (!activeRef.current) break;
        if (!answer) throw new Error("No se pudo obtener respuesta de Betas.");
        setReply(answer);

        setState("speaking");
        const result = await speak(answer, voiceIdRef.current, "live");
        if (result !== "ended" || !activeRef.current) break;
      }
    } catch (e) {
      if (activeRef.current) setError((e as Error).message || "Algo falló en el modo Live.");
    } finally {
      activeRef.current = false;
      sessionRef.current = null;
      cleanupStream();
      stopSpeaking();
      setActive(false);
      setState("idle");
    }
  }

  const status = error
    ? error
    : state === "listening"
      ? "Escuchando… habla ahora."
      : state === "transcribing"
        ? "Entendiendo lo que dijiste…"
        : state === "thinking"
          ? "Pensando…"
          : state === "speaking"
            ? "Hablando…"
            : "Toca el botón y habla. Betas te contesta con voz.";

  return (
    <div className="sticky bottom-0 z-20 bg-gradient-to-t from-background via-background/95 to-transparent pb-[env(safe-area-inset-bottom)] pt-3">
      <div className="mx-auto max-w-3xl px-4 pb-3">
        <div className="rounded-[24px] border border-border bg-card/85 p-3 shadow-[0_12px_32px_-16px_rgb(var(--glow)/0.55)] backdrop-blur-2xl backdrop-saturate-150">
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={active ? stopSession : () => void startSession()}
              aria-pressed={active}
              aria-label={active ? "Detener modo Live" : "Iniciar modo Live"}
              title={active ? "Detener modo Live" : "Hablar con Betas"}
              className={`live-mic ${active ? "is-active" : ""}`}
            >
              <span className="live-wave" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
              </span>
            </button>
            <p
              aria-live="polite"
              className={`text-center text-[12px] ${error ? "text-danger" : active ? "text-foreground" : "text-muted-foreground"}`}
            >
              {status}
            </p>
            {active && (
              <p className="text-center text-[11px] text-muted-foreground">
                {state === "listening"
                  ? "Deja de hablar y Betas responderá."
                  : state === "speaking"
                    ? "Espera a que termine para hablar otra vez."
                    : "Un momento…"}
              </p>
            )}
          </div>

          {(heard || reply) && (
            <div className="mt-3 space-y-1 border-t border-border/60 pt-2">
              {heard && (
                <p className="text-right text-[12px] text-muted-foreground">
                  <span className="font-medium text-foreground">Tú:</span> {heard}
                </p>
              )}
              {reply && (
                <p className="line-clamp-2 text-[12px] text-muted-foreground">
                  <span className="font-medium text-foreground">Betas:</span> {reply}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
