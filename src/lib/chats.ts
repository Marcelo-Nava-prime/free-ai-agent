import type { Message, Mode } from "./modes";

export type Chat = {
  id: string;
  title: string;
  mode: Mode;
  messages: Message[];
  updatedAt: number;
};

const KEY = "betas.chats.v1";
const MAX_CHATS = 50;

export function loadChats(): Chat[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is Chat =>
        !!c &&
        typeof c === "object" &&
        typeof (c as Chat).id === "string" &&
        Array.isArray((c as Chat).messages),
    );
  } catch {
    return [];
  }
}

export function saveChats(chats: Chat[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(chats.slice(0, MAX_CHATS)));
  } catch {
    // Storage full or blocked; keep working in memory.
  }
}

export function newChatId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function titleFor(messages: Message[]): string {
  const first = messages.find((m) => m.role === "user")?.content ?? "";
  const clean = first.replace(/\s+/g, " ").trim();
  if (!clean) return "Chat nuevo";
  return clean.length > 48 ? `${clean.slice(0, 48).trimEnd()}…` : clean;
}
