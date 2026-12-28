import { Composio } from "@composio/core";

export function composioApiKey(env: unknown): string | undefined {
  if (env && typeof env === "object") {
    const e = env as Record<string, unknown>;
    if (typeof e.COMPOSIO_API_KEY === "string" && e.COMPOSIO_API_KEY) return e.COMPOSIO_API_KEY;
    if (typeof e.composio_api_key === "string" && e.composio_api_key) return e.composio_api_key;
  }
  if (typeof process !== "undefined" && process.env && process.env.COMPOSIO_API_KEY) {
    return process.env.COMPOSIO_API_KEY;
  }
  return undefined;
}

export type ComposioSessionHandle = {
  sessionId: string;
  tools: any[];
  execute: (slug: string, args: Record<string, unknown>) => Promise<string>;
};

export async function openComposioSession(
  apiKey: string,
  userId: string,
  sessionId?: string,
): Promise<ComposioSessionHandle> {
  const composio = new Composio({ apiKey });
  let session: any = null;
  if (sessionId) {
    try {
      session = await composio.sessions.use(sessionId);
    } catch {
      session = null;
    }
  }
  if (!session) {
    session = await composio.sessions.create(userId, { manageConnections: true });
  }
  const tools = (await session.tools()) as any[];
  const execute = async (slug: string, args: Record<string, unknown>): Promise<string> => {
    try {
      const res = await session.execute(slug, args || {});
      const parts: string[] = [];
      if (res?.resultType) parts.push(`result: ${res.resultType}`);
      if (res?.logId) parts.push(`logId: ${res.logId}`);
      if (res?.error) parts.push(`error: ${res.error}`);
      if (res?.data && Object.keys(res.data || {}).length) {
        parts.push(`data: ${JSON.stringify(res.data).slice(0, 4000)}`);
      }
      return parts.join(" | ") || "OK";
    } catch (e) {
      const err = e as Error;
      return `Composio error: ${err.message || "unknown"}`;
    }
  };
  return { sessionId: session.sessionId, tools, execute };
}
