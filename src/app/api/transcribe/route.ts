import { NextResponse } from "next/server";

export const runtime = "nodejs";

const WHISPER_MODELS = ["openai/whisper-large-v3-turbo", "openai/whisper-1"];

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

export async function POST(req: Request) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "Falta configurar la clave de OpenRouter." }, { status: 500 });
  }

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

    return NextResponse.json({ error: lastError }, { status: 502 });
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message || "No se pudo transcribir el audio." },
      { status: 500 },
    );
  }
}
