import OpenAI from "openai";

export type Provider = "groq" | "openrouter";
export type Mode = "chat" | "cowork" | "computer";

const MODE_MODELS: Record<Mode, string> = {
  chat: process.env.OPENROUTER_MODEL_CHAT || "liquid/lfm-3-1.7b:free",
  cowork: process.env.OPENROUTER_MODEL_COWORK || "nvidia/nemotron-3.5-super-vl:free",
  computer: process.env.OPENROUTER_MODEL_COMPUTER || "nvidia/nemotron-3-ultra-550b-a55b:free",
};

export function getLLMClient(mode: Mode = "chat"): { client: OpenAI; model: string; provider: Provider } {
  const groqKey = process.env.GROQ_API_KEY;
  const orKey = process.env.OPENROUTER_API_KEY;

  if (groqKey && mode === "chat") {
    return {
      client: new OpenAI({ apiKey: groqKey, baseURL: "https://api.groq.com/openai/v1" }),
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      provider: "groq",
    };
  }
  if (orKey) {
    return {
      client: new OpenAI({
        apiKey: orKey,
        baseURL: "https://openrouter.ai/api/v1",
        defaultHeaders: {
          "HTTP-Referer": "http://localhost:3000",
          "X-Title": "Free AI Agent",
        },
      }),
      model: MODE_MODELS[mode],
      provider: "openrouter",
    };
  }
  throw new Error("No LLM API key found. Set GROQ_API_KEY or OPENROUTER_API_KEY in .env.local");
}
