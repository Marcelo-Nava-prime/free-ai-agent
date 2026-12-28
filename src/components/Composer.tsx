import { useEffect, useRef, useState } from "react";

function extForMime(mime: string): string {
  const base = mime.split(";")[0].trim().toLowerCase();
  if (base === "audio/mp4" || base === "audio/m4a" || base === "audio/x-m4a") return "m4a";
  if (base === "audio/ogg") return "ogg";
  if (base === "audio/mpeg" || base === "audio/mp3") return "mp3";
  if (base === "audio/wav" || base === "audio/x-wav" || base === "audio/wave") return "wav";
  if (base === "audio/flac" || base === "audio/x-flac") return "flac";
  if (base === "audio/aac") return "aac";
  return "webm";
}

export default function Composer({
  input,
  loading,
  onInput,
  onSend,
  onVoice,
  lastReply,
}: {
  input: string;
  loading: boolean;
  onInput: (v: string) => void;
  onSend: () => void;
  onVoice: (text: string) => void;
  lastReply?: string | null;
}) {
  const empty = !input.trim();
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<string[]>([]);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const discardRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  function releaseStream() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  useEffect(() => {
    return () => {
      discardRef.current = true;
      try {
        if (recorderRef.current && recorderRef.current.state !== "inactive") {
          recorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      releaseStream();
    };
  }, []);

  async function transcribe(blob: Blob) {
    setTranscribing(true);
    setVoiceError(null);
    try {
      const form = new FormData();
      form.append("audio", blob, `voz.${extForMime(blob.type)}`);
      const res = await fetch("/api/transcribe", { method: "POST", body: form });
      const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "No se pudo transcribir el audio.");
      const text = (data.text || "").trim();
      if (!text) {
        setVoiceError("No se entendió el audio. Prueba otra vez.");
        return;
      }
      // Reveal the spoken words under the message, then send.
      const words = text.split(/\s+/);
      setTranscript(words);
      await new Promise((r) => window.setTimeout(r, Math.min(1400, 400 + words.length * 55)));
      onVoice(text);
      setTranscript([]);
    } catch (e) {
      setTranscript([]);
      setVoiceError((e as Error).message || "No se pudo transcribir el audio.");
    } finally {
      setTranscribing(false);
    }
  }

  async function startRecording() {
    if (loading || transcribing || recording) return;
    setVoiceError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setVoiceError("Tu navegador no permite grabar voz.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      const preferred = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ].find((t) => MediaRecorder.isTypeSupported(t));
      const recorder = new MediaRecorder(stream, preferred ? { mimeType: preferred } : undefined);

      streamRef.current = stream;
      recorderRef.current = recorder;
      chunksRef.current = [];
      discardRef.current = false;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const chunks = chunksRef.current;
        chunksRef.current = [];
        releaseStream();
        setRecording(false);
        if (discardRef.current) return;
        const type = recorder.mimeType || preferred || "audio/webm";
        const blob = new Blob(chunks, { type });
        if (blob.size < 200) {
          setVoiceError("No se grabó audio. Mantén pulsado un momento.");
          return;
        }
        void transcribe(blob);
      };

      recorder.start();
      setRecording(true);
      // Stop automatically after 60 seconds.
      timerRef.current = window.setTimeout(() => {
        if (recorder.state !== "inactive") recorder.stop();
      }, 60000);
    } catch {
      releaseStream();
      setRecording(false);
      setVoiceError("No se pudo usar el micrófono. Revisa el permiso.");
    }
  }

  function stopRecording() {
    try {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    } catch {
      releaseStream();
      setRecording(false);
    }
  }

  const status = transcribing
    ? transcript.length > 0
      ? "Enviando mensaje de voz…"
      : "Transcribiendo con Whisper…"
    : recording
      ? "Grabando… pulsa el botón rojo para enviar."
      : voiceError || "Respuestas generadas por IA. Comprueba los datos importantes.";
  const voiceLive = recording || transcribing;
  const voicePanel = voiceLive || transcript.length > 0;
  const replyText = (lastReply || "").replace(/\s+/g, " ").trim();
  const bubbleText = replyText
    ? replyText.length > 160
      ? `${replyText.slice(0, 160).trimEnd()}…`
      : replyText
    : "¿En qué te ayudo?";
  const voiceLabel = recording
    ? "Escuchando tu voz…"
    : transcribing
      ? transcript.length > 0
        ? "Enviando tu mensaje…"
        : "Transcribiendo tu voz…"
      : "Listo";

  return (
    <div className="sticky bottom-0 z-20 bg-gradient-to-t from-background via-background/95 to-transparent pb-[env(safe-area-inset-bottom)] pt-3">
      <div className="mx-auto max-w-3xl px-4 pb-3">
        {voicePanel && (
          <div className="mb-2 flex justify-center" aria-live="polite">
            <div className="va-card">
              <div className="va-top">
                <div className="va-top-icon" aria-hidden="true">
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
                    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
                  </svg>
                </div>
                <div className="va-top-text">
                  <span className="va-name">Betas</span>
                  <span className="va-meta">
                    <span key={voiceLabel} className="t-text-swap">
                      {voiceLabel}
                    </span>
                  </span>
                </div>
              </div>
              <div className="va-divider" />
              <div className="va-body">
                <div className="va-bubble-row">
                  <div className="va-bubble">
                    <span className="va-bubble-text">{bubbleText}</span>
                  </div>
                </div>
                {transcript.length > 0 && (
                  <p className="va-transcript" aria-label="Tu mensaje de voz">
                    {transcript.map((w, i) => (
                      <span key={i} className="t-stream-w" style={{ animationDelay: `${i * 55}ms` }}>
                        {w}
                        {i < transcript.length - 1 ? " " : ""}
                      </span>
                    ))}
                  </p>
                )}
              </div>
              <div className="va-bottom">
                <span className="va-caption">
                  <span key={status} className="t-text-swap">
                    {status}
                  </span>
                </span>
              </div>
            </div>
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSend();
          }}
          className="spring-fast flex items-center gap-2 rounded-[22px] border border-border bg-card/85 p-2 pl-4 shadow-[0_12px_32px_-16px_rgb(var(--glow)/0.55)] backdrop-blur-2xl backdrop-saturate-150 focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/30"
        >
          <label htmlFor="prompt" className="sr-only">
            Escribe o dicta tu mensaje
          </label>
          <input
            id="prompt"
            className="h-11 min-w-0 flex-1 bg-transparent text-[15px] text-foreground caret-primary outline-none placeholder:text-muted-foreground"
            value={input}
            onChange={(e) => onInput(e.target.value)}
            placeholder="Escribe o dicta tu mensaje…"
            disabled={loading}
            autoComplete="off"
          />
          <button
            type="button"
            onClick={recording ? stopRecording : () => void startRecording()}
            disabled={loading || transcribing}
            aria-label={
              transcribing ? "Transcribiendo voz" : recording ? "Detener grabación y enviar" : "Dictar por voz"
            }
            title={
              transcribing ? "Transcribiendo con Whisper…" : recording ? "Detener y enviar" : "Dictar por voz"
            }
            className={`va-mic shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${voiceLive ? "is-live" : ""}`}
          >
            {voiceLive ? (
              <span className="va-wave" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
                <i />
              </span>
            ) : (
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" />
              </svg>
            )}
          </button>
          <button
            type="submit"
            disabled={loading || empty}
            aria-label="Enviar mensaje"
            className="spring-fast grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-xl bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-[0_6px_16px_-6px_rgb(var(--glow)/0.8)] hover:scale-105 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-90 disabled:cursor-not-allowed disabled:scale-100 disabled:bg-muted disabled:bg-none disabled:text-muted-foreground disabled:shadow-none"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        </form>
        {!voicePanel && (
          <p
            aria-live="polite"
            className={`mt-2 text-center text-[11px] ${voiceError ? "text-danger" : "text-muted-foreground"}`}
          >
            <span key={status} className="t-text-swap">
              {status}
            </span>
          </p>
        )}
      </div>
    </div>
  );
}
