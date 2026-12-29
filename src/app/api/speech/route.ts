import { NextResponse } from "next/server";
import { markdownToSpeech, speechCandidates } from "@/lib/voice";

export const runtime = "nodejs";

const OPENROUTER_SPEECH_URL = "https://openrouter.ai/api/v1/audio/speech";
const PRODUCTION_ORIGIN = "https://betas-ai.msh-es.workers.dev";
const UPSTREAM_TIMEOUT_MS = 60000;

function friendlySpeechError(message: string): string {
  if (/balance|credits|\b402\b|payment/i.test(message)) {
    return "La voz necesita saldo en OpenRouter. Añade créditos y prueba otra vez.";
  }
  if (/rate.?limit|\b429\b|per-day/i.test(message)) {
    return "El servicio de voz está saturado ahora. Prueba en un momento.";
  }
  return "No se pudo generar la voz. Inténtalo de nuevo.";
}

export async function POST(req: Request) {
  try {
    const key = process.env.OPENROUTER_API_KEY;
    if (!key) {
      return NextResponse.json({ error: "Falta configurar la clave de OpenRouter." }, { status: 500 });
    }

    let body: { text?: unknown; voiceId?: unknown };
    try {
      body = (await req.json()) as { text?: unknown; voiceId?: unknown };
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const rawText = typeof body?.text === "string" ? body.text : "";
    const text = markdownToSpeech(rawText);
    if (!text) {
      return NextResponse.json({ error: "No hay texto para leer." }, { status: 400 });
    }

    const voiceId = typeof body?.voiceId === "string" ? body.voiceId : undefined;

    let lastError = "empty";
    for (const candidate of speechCandidates(voiceId)) {
      const payload: Record<string, unknown> = {
        model: candidate.model,
        input: text,
        response_format: candidate.format,
      };
      if (candidate.voice) payload.voice = candidate.voice;

      let res: Response;
      try {
        res = await fetch(OPENROUTER_SPEECH_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
            "HTTP-Referer": PRODUCTION_ORIGIN,
            "X-Title": "Betas",
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        });
      } catch (e) {
        lastError = (e as Error)?.name === "TimeoutError" ? "timeout" : "network";
        continue;
      }

      const type = (res.headers.get("content-type") || "").toLowerCase();
      const isJson = type.includes("application/json") && !type.includes("audio");
      if (!res.ok || isJson) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: { message?: string } | string;
        };
        lastError =
          typeof data?.error === "string"
            ? data.error
            : data?.error?.message || `status ${res.status}`;
        continue;
      }

      const audio = await res.arrayBuffer();
      if (audio.byteLength < 100) {
        lastError = "empty audio";
        continue;
      }

      return new Response(audio, {
        status: 200,
        headers: {
          "Content-Type": candidate.format === "mp3" ? "audio/mpeg" : "audio/wav",
          "Content-Length": String(audio.byteLength),
          "Cache-Control": "no-store",
        },
      });
    }

    return NextResponse.json({ error: friendlySpeechError(lastError) }, { status: 502 });
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message || "No se pudo generar la voz." },
      { status: 500 },
    );
  }
}
