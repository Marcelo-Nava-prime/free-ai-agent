import OpenAI from "openai";

export type Provider = "groq" | "openrouter";
export type Mode = "chat" | "cowork" | "computer" | "live";

const CHAT_MODEL = process.env.OPENROUTER_MODEL_CHAT || "deepseek/deepseek-v4.1-flash-1214";

// Model tiers: basic (Chat), medium (Cowork), complex (Computer), voice (Live).
const MODE_MODELS: Record<Mode, string> = {
  chat: CHAT_MODEL,
  cowork: process.env.OPENROUTER_MODEL_COWORK || "nvidia/nemotron-3.5-super-vl:free",
  computer: process.env.OPENROUTER_MODEL_COMPUTER || "nvidia/nemotron-3-ultra-550b-a55b:free",
  live: process.env.OPENROUTER_MODEL_LIVE || CHAT_MODEL,
};

// If a model is down or rate-limited, try the next one.
const FALLBACK_MODELS: Record<Mode, string[]> = {
  chat: ["liquid/lfm-3-1.7b:free"],
  cowork: ["nvidia/nemotron-3.5-lightning:free", "z-ai/glm-5.3:free"],
  computer: ["nvidia/nemotron-3.5-super-vl:free", "z-ai/glm-5.3:free"],
  live: ["liquid/lfm-3-1.7b:free"],
};

export function getLLMClient(mode: Mode = "chat"): {
  client: OpenAI;
  model: string;
  fallbacks: string[];
  provider: Provider;
} {
  const orKey = process.env.OPENROUTER_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;

  if (orKey) {
    const model = MODE_MODELS[mode];
    return {
      client: new OpenAI({
        apiKey: orKey,
        baseURL: "https://openrouter.ai/api/v1",
        defaultHeaders: {
          "HTTP-Referer": "https://betas-ai.msh-es.workers.dev",
          "X-Title": "Betas",
        },
      }),
      model,
      fallbacks: FALLBACK_MODELS[mode].filter((m) => m !== model),
      provider: "openrouter",
    };
  }
  if (groqKey) {
    return {
      client: new OpenAI({ apiKey: groqKey, baseURL: "https://api.groq.com/openai/v1" }),
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      fallbacks: [],
      provider: "groq",
    };
  }
  throw new Error("No LLM API key found. Set OPENROUTER_API_KEY or GROQ_API_KEY in .env.local");
}
