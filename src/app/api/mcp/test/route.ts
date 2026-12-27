import { NextResponse } from "next/server";
import { mcpServersFromUnknown, mcpListTools } from "@/lib/mcp";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const servers = mcpServersFromUnknown([body.server]);
    const server = servers[0];
    if (!server) return NextResponse.json({ error: "Servidor inválido." }, { status: 400 });
    const tools = await mcpListTools(server);
    return NextResponse.json({ ok: true, toolCount: tools.length, tools: tools.map((t) => t.name) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || "Error" }, { status: 500 });
  }
}
