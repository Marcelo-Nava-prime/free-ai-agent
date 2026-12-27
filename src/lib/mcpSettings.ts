import type { McpServer } from "./mcp";

const KEY = "betas.mcp.v1";

export function loadMcpServers(): McpServer[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s): s is McpServer => !!s && typeof s === "object" && typeof (s as McpServer).url === "string")
      .map((s) => ({ id: s.id || crypto.randomUUID(), name: s.name || "MCP", url: s.url, token: s.token }));
  } catch {
    return [];
  }
}

export function saveMcpServers(servers: McpServer[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(servers));
  } catch {
    // ignore
  }
}
