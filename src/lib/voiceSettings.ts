import { DEFAULT_VOICE_ID, VOICES } from "./voice";

export type VoiceSettings = {
  voiceId: string;
  autoSpeak: boolean;
};

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  voiceId: DEFAULT_VOICE_ID,
  autoSpeak: false,
};

const STORAGE_KEY = "betas.voice";

export function loadVoiceSettings(): VoiceSettings {
  if (typeof window === "undefined") return DEFAULT_VOICE_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_VOICE_SETTINGS;
    const data = JSON.parse(raw) as Partial<VoiceSettings> | null;
    const voiceId =
      typeof data?.voiceId === "string" && VOICES.some((v) => v.id === data.voiceId)
        ? data.voiceId
        : DEFAULT_VOICE_SETTINGS.voiceId;
    return { voiceId, autoSpeak: data?.autoSpeak === true };
  } catch {
    return DEFAULT_VOICE_SETTINGS;
  }
}

export function saveVoiceSettings(settings: VoiceSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
