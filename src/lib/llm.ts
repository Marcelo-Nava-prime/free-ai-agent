import OpenAI from "openai";

export type Provider = "groq" | "openrouter";
export type Mode = "chat" | "cowork" | "computer";

const MODE_MODELS: Record<Mode, string> = {
  chat: process.env.OPENROUTER_MODEL_CHAT || "liquid/lfm-3-1.7b:free",
  cowork: process.env.OPENROUTER_MODEL_COWORK || "nvidia/nemotron-3.5-super-vl:free",
  computer: process.env.OPENROUTER_MODEL_COMPUTER || "z-ai/glm-5.3:free",
};

// If a free model is down or rate-limited, try the next one.
const FALLBACK_MODELS: Record<Mode, string[]> = {
  chat: ["liquid/lfm-3-1.7b:free"],
  cowork: ["z-ai/glm-5.3:free", "liquid/lfm-3-1.7b:free"],
  computer: ["nvidia/nemotron-3.5-super-vl:free", "liquid/lfm-3-1.7b:free"],
};

export function getLLMClient(mode: Mode = "chat"): {
  client: OpenAI;
  model: string;
  fallbacks: string[];
  provider: Provider;
} {
  const groqKey = process.env.GROQ_API_KEY>ÂˆÛÛœİÜ’Ù^HH›ØÙ\ÜË™[‹“ÔS”“ÕUT—ĞTWÒÑVNÂ‚ˆYˆ
Ü›ÜRÙ^H	‰ˆ[ÙHOOH˜Ú]ŠHÂˆ™]\›ˆÂˆÛY[ˆ™]ÈÜ[RJÈ\RÙ^NˆÜ›ÜRÙ^K˜\ÙUT“ˆšÎ‹ËØ\K™Ü›ÜK˜ÛÛKÛÜ[˜ZKİŒHˆJKˆ[Ù[ˆ›ØÙ\ÜË™[‹‘Ô“ÔWÓSÑS›[XKLËŒËMÌ‹]™\œØ][H‹ˆ˜[˜XÚÜÎˆ×Kˆ›İšY\ˆ™Ü›ÜH‹ˆNÂˆBˆYˆ
Ü’Ù^JHÂˆÛÛœİ[Ù[HSÑWÓSÑSÖÛ[ÙWNÂˆ™]\›ˆÂˆÛY[ˆ™]ÈÜ[RJˆ\RÙ^NˆÜ’Ù^Kˆ˜\ÙUT“ˆšÎ‹ËÛÜ[œ›İ]\‹˜ZKØ\KİŒH‹ˆY˜][XY\œÎˆÂˆ’T™Y™\™\ˆˆš‹ËÛØØ[ÜİŒÌ‹ˆ–U]Hˆ‘œ™YHRHYÙ[‹ˆKˆJKˆ[Ù[ˆ˜[˜XÚÜÎˆSPÒ×ÓSÑSÖÛ[ÙWK™š[\Š
JHOˆHOOH[Ù[
Kˆ›İšY\ˆ›Ü[œ›İ]\ˆ‹ˆNÂˆBˆ›İÈ™]È\œ›ÜŠ“›ÈHTHÙ^H›İ[™ˆÙ]Ô“ÔWĞTWÒÑVHÜˆÔS”“ÕUT—ĞTWÒÑVH[ˆ™[‹›ØØ[ŠNÂŸB