"use client";

import { markdownToSpeech, MAX_SPEECH_CHARS } from "./voice";

// One speaker at a time. The module keeps the current playback so the speaker
// button, the settings preview and Live mode can stop each other.

let currentAudio: HTMLAudioElement | null = null;
let currentUrl: string | null = null;
let currentAbort: AbortController | null = null;
let currentPlayId: string | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore
    }
  });
}

export function subscribeSpeech(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function getSpeechPlayId(): string | null {
  return currentPlayId;
}

export function stopSpeaking(): void {
  const abort = currentAbort;
  currentAbort = null;
  if (abort) abort.abort();
  if (currentAudio) {
    const audio = currentAudio;
    currentAudio = null;
    audio.onended = null;
    audio.onerror = null;
    try {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    } catch {
      // ignore
    }
  }
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
    currentUrl = null;
  }
  if (currentPlayId !== null) {
    currentPlayId = null;
    emit();
  }
}

// Requests speech from /api/speech and plays it. Resolves when playback ends or
// is stopped. Throws with a readable message when speech cannot be produced.
export async function speak(
  text: string,
  voiceId: string,
  playId = "speech",
): Promise<"ended" | "stopped"> {
  stopSpeaking();
  const plain = markdownToSpeech(text);
  if (!plain) return "stopped";

  const ctrl = new AbortController();
  currentAbort = ctrl;
  currentPlayId = playId;
  emit();

  const reset = () => {
    if (currentAbort === ctrl) currentAbort = null;
    if (currentPlayId === playId) {
      currentPlayId = null;
      emit();
    }
  };

  try {
    const res = await fetch("/api/speech", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: plain.slice(0, MAX_SPEECH_CHARS), voiceId }),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      let msg = "No se pudo generar la voz.";
      try {
        const data = (await res.json()) as { error?: string };
        if (data?.error) msg = data.error;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    const blob = await res.blob();
    if (ctrl.signal.aborted) {
      reset();
      return "stopped";
    }

    const url = URL.createObjectURL(blob);
    currentUrl = url;
    const audio = new Audio(url);
    currentAudio = audio;

    return await new Promise<"ended" | "stopped">((resolve, reject) => {
      audio.onended = () => {
        resolve("ended");
        if (currentAudio === audio) stopSpeaking();
      };
      audio.onerror = () => {
        if (currentAudio === audio) stopSpeaking();
        reject(new Error("No se pudo reproducir la voz."));
      };
      ctrl.signal.addEventListener(
        "abort",
        () => {
          if (currentAudio === audio) stopSpeaking();
          resolve("stopped");
        },
        { once: true },
      );
      audio.play().catch(() => {
        if (currentAudio === audio) stopSpeaking();
        reject(new Error("El navegador bloqueó la reproducción de voz. Toca el botón otra vez."));
      });
    });
  } catch (e) {
    reset();
    if (ctrl.signal.aborted || (e as Error)?.name === "AbortError") return "stopped";
    throw e;
  }
}
