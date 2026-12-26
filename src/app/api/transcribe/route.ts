import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const runtime = "nodejs";

const WHISPER_MODELS = ["openai/whisper-large-v3-turbo", "openai/whisper-1"];

type AiBinding = {
  run: (model: string, input: Record<string, unknown>) => Promise<unknown>;
};

function formatFromMime(mime: string): string {
  const base = mime.split(";")[0].trim().toLowerCase();
  switch (base) {
    case "audio/webm":
      return "webm";
    case "audio/ogg":
      return "ogg";
    case "audio/mp4":
    case "audio/m4a":
    case "audio/x-m4a":
      return "m4a";
    case "audio/mpeg":
    case "audio/mp3":
      return "mp3";
    case "audio/wav":
    case "audio/x-wav":
    case "audio/wave":
      return "wav";
    case "audio/flac":
    case "audio/x-flac":
      return "flac";
    case "audio/aac":
      return "aac";
    default:
      return "webm";
  }
}

// Free Whisper on Cloudflare Workers AI. Returns null when the binding is unavailable.
async function transcribeWithWorkersAI(base64: string): Promise<string | null> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const ai = (env as unknown as { AI?: AiBinding }).AI;
    if (!ai) return null;
    const out = await ai.run("@cf/openai/whisper-large-v3-turbo", {
      audio: base64,
      task: "transcribe",
      vad_filter: true,
    });
    const text = out && typeof out === "object" && "text" in out ? (out as { text?: unknown }).text : "";
    return typeof text === "string" ? text.trim() : "";
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const audio = form.get("audio");
    if (!audio || typeof audio === "string") {
      return NextResponse.json({ error: "Falta el audio." }, { status: 400 });
    }

    const file = audio as File;
    if (file.size === 0) {
      return NextResponse.json({ error: "El audio está vacío." }, { status: 400 });
    }
    if (file.size > 25 * 1024 * 1024) {
      return NextResponse.json({ error: "El audio es demasiado largo." }, { status: 413 });
    }

    const format = formatFromMime(file.type || "audio/webm");
    const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");

    // 1) Whisper on Cloudflare Workers AI (no extra key or balance needed).
    const aiText = await transcribeWithWorkersAI(base64);
    if (aiText !== null) {
      if (!aiText) {
        return NextResponse.json({ error: "No se reconoció voz en el audio." }, { status: 422 });
      }
      return NextResponse.json({ text: aiText });
    }

    // 2) Fallback: Whisper through OpenRouter.
    const key = process.env.OPENROUTER_API_KEY;
    if (!key) {
      return NextResponse.json({ error: "Falta configurar la clave de OpenRouter." }, { status: 500 });
    }

    let lastError = "No se pudo transcribir el audio.";
    for (const model of WHISPER_MODELS) {
      const res = await fetch("https://openrouter.ai/api/v1/audio/transcriptions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://betas-ai.msh-es.workers.dev",
          "X-Title": "Betas",
        },
        body: JSON.stringify({
          model,
          input_audio: { data: base64, format },
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { text?: string; error?: { message?: string } | string };
      if (!res.ok) {
        const msg = typeof data.error === "string" ? data.error : data.error?.message;
        lastError = msg || `Whisper respondió con error ${res.status}.`;
        continue;
      }

      const text = (data.text || "").trim();
      if (!text) {
        return NextResponse.json({ error: "No se reconoció voz en el audio." }, { status: 422 });
      }
      return NextResponse.json({ text });
    }

    const friendly = /balance|credits/i.test(lastError)
      ? "El servicio de voz no está disponible ahora. Prueba más tarde."
      : lastError;
    return NextResponse.json({ error: friendly }, { status: 502 });
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message || "No se pudo transcribir el audio." },
      { status: 500 },
    );
  }
}
