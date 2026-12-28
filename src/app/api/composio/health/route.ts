import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { composioApiKey } from "@/lib/composio";

export async function GET() {
  let env: unknown = undefined;
  try {
    const ctx = await getCloudflareContext({ async: true });
    env = ctx.env;
  } catch {
    env = undefined;
  }
  const key = composioApiKey(env);
  return NextResponse.json({ configured: !!key });
}
