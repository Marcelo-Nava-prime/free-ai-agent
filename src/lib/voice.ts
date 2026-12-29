// Voices that Betas can speak with. Shared by the client and /api/speech.
// All presets use the OpenRouter Text-to-Speech API (POST /api/v1/audio/speech).

export type VoiceFormat = "mp3" | "wav";

export type VoicePreset = {
  id: string;
  name: string;
  description: string;
  gender: "f" | "m";
  model: string;
  voice: string;
  format: VoiceFormat;
};

export type SpeechCandidate = {
  model: string;
  voice?: string;
  format: VoiceFormat;
};

export const DEFAULT_VOICE_ID = "kore";

// Replies are read aloud up to this many characters. The full text stays in the chat.
export const MAX_SPEECH_CHARS = 4000;

const GEMINI_TTS = "google/gemini-3.8-flash-tts";
const AZURE_TTS = "microsoft/mai-voice-2.1-flash";

export const VOICES: VoicePreset[] = [
  {
    id: "kore",
    name: "Kore",
    description: "Femenina, clara y natural. Español neutro.",
    gender: "f",
    model: GEMINI_TTS,
    voice: "Kore",
    format: "wav",
  },
  {
    id: "aoede",
    name: "Aoede",
    description: "Femenina, suave y expresiva. Español neutro.",
    gender: "f",
    model: GEMINI_TTS,
    voice: "Aoede",
    format: "wav",
  },
  {
    id: "leda",
    name: "Leda",
    description: "Femenina, joven y luminosa. Español neutro.",
    gender: "f",
    model: GEMINI_TTS,
    voice: "Leda",
    format: "wav",
  },
  {
    id: "puck",
    name: "Puck",
    description: "Masculina, alegre y cercana. Español neutro.",
    gender: "m",
    model: GEMINI_TTS,
    voice: "Puck",
    format: "wav",
  },
  {
    id: "charon",
    name: "Charon",
    description: "Masculina, seria y pausada. Español neutro.",
    gender: "m",
    model: GEMINI_TTS,
    voice: "Charon",
    format: "wav",
  },
  {
    id: "fenrir",
    name: "Fenrir",
    description: "Masculina, con energía. Español neutro.",
    gender: "m",
    model: GEMINI_TTS,
    voice: "Fenrir",
    format: "wav",
  },
  {
    id: "marta",
    name: "Marta",
    description: "Femenina de España. Acento peninsular.",
    gender: "f",
    model: AZURE_TTS,
    voice: "es-ES-Marta:MAI-Voice-2.1-Flash",
    format: "mp3",
  },
  {
    id: "alejo",
    name: "Alejo",
    description: "Masculina de México. Acento latino.",
    gender: "m",
    model: AZURE_TTS,
    voice: "es-MX-Alejo:MAI-Voice-2.1-Flash",
    format: "mp3",
  },
  {
    id: "valeria",
    name: "Valeria",
    description: "Femenina de México. Acento latino.",
    gender: "f",
    model: AZURE_TTS,
    voice: "es-MX-Valeria:MAI-Voice-2.1-Flash",
    format: "mp3",
  },
];

export function findVoice(id: string | undefined | null): VoicePreset {
  return VOICES.find((v) => v.id === id) ?? VOICES[0];
}

// Ordered list of TTS requests. The first one is the voice the user picked.
// Later entries are fallbacks when the first model/provider fails.
export function speechCandidates(voiceId: string | undefined | null): SpeechCandidate[] {
  const preset = findVoice(voiceId);
  const candidates: SpeechCandidate[] = [
    { model: preset.model, voice: preset.voice, format: preset.format },
  ];

  const azureFallback: SpeechCandidate =
    preset.gender === "m"
      ? { model: AZURE_TTS, voice: "es-MX-Alejo:MAI-Voice-2.1-Flash", format: "mp3" }
      : { model: AZURE_TTS, voice: "es-ES-Marta:MAI-Voice-2.1-Flash", format: "mp3" };
  if (
    !candidates.some((c) => c.model === azureFallback.model && c.voice === azureFallback.voice)
  ) {
    candidates.push(azureFallback);
  }

  // Free fallback: Fish Audio free TTS (no voice list; language follows the text).
  candidates.push({ model: "fish-audio/s2.1-pro-free:free", format: "mp3" });
  return candidates;
}

// Turns a Markdown reply into plain text that sounds right when spoken.
export function markdownToSpeech(input: string, maxChars = MAX_SPEECH_CHARS): string {
  let text = (input || "").replace(/\r\n/g, "\n");
  // Code blocks are not read aloud.
  text = text.replace(/```[\s\S]*?```/g, " ");
  // Markdown table separators are removed; pipes become pauses.
  text = text.replace(/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/gm, " ");
  text = text.replace(/\|/g, ", ");
  // Images and links keep only their visible text.
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1");
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  // Headings, quotes, bullets and numbering.
  text = text.replace(/^\s{0,3}#{1,6}\s+/gm, "");
  text = text.replace(/^\s{0,3}>\s?/gm, "");
  text = text.replace(/^\s*[-*+]\s+/gm, "");
  text = text.replace(/^\s*\d+[.)]\s+/gm, "");
  // Inline emphasis markers.
  text = text.replace(/[*_`~]/g, "");
  // Standalone URLs are not useful when spoken.
  text = text.replace(/https?:\/\/\S+/g, " ");
  text = text.replace(/\s+/g, " ").trim();

  if (text.length > maxChars) {
    const cut = text.slice(0, maxChars);
    const lastStop = Math.max(
      cut.lastIndexOf(". "),
      cut.lastIndexOf("! "),
      cut.lastIndexOf("? "),
      cut.lastIndexOf(", "),
    );
    text = (lastStop > maxChars * 0.6 ? cut.slice(0, lastStop + 1) : cut.trimEnd()) + "…";
  }
  return text;
}
