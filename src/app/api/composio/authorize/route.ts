import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { composioApiKey } from "@/lib/composio";
import { Composio } from "@composio/core";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const userId = typeof body.userId === "string" ? body.userId : "";
    const toolkit = typeof body.toolkit === "string" ? body.toolkit : "";
    if (!userId || !toolkit) {
      return NextResponse.json({ error: "userId and toolkit required" }, { status: 400 });
    }
    let env: unknown = undefined;
    try {
      const ctx = await getCloudflareContext({ async: true });
      env = ctx.env;
    } catch {
      env = undefined;
    }
    const key = composioApiKey(env);
    if (!key) {
      return NextResponse.json({ error: "COMPOSIO_API_KEY not configured" }, { status: 500 });
    }
    const composio = new Composio({ apiKey: key });
    const session = await composio.sessions.create(userId, { manageConnections: true });
    const conn = await session.authorize(toolkit);
    return NextResponse.json({ redirectUrl: conn.redirectUrl, sessionId: session.sessionId });
  } catch (e) {
    const err = e as Error;
    return NextResponse.json({ error: err.message || "Unknown error" }, { status: 500 });
  }
}
