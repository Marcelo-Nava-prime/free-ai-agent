export type McpServer = {
  id: string;
  name: string;
  url: string;
  token?: string;
};

export type McpTool = {
  name: string;
  prefixed: string;
  description: string;
  inputSchema: Record<string, unknown>;
  server: McpServer;
};

type JsonRpcResponse = {
  jsonrpc: "2.0";
  id?: number | string | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
};

function headersFor(server: McpServer): Record<string, string> {
  const h: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  if (server.token) h.Authorization = `Bearer ${server.token}`;
  return h;
}

async function readRpcResponse(res: Response): Promise<JsonRpcResponse> {
  const ct = res.headers.get("content-type") || "";
  const text = await res.text();
  if (ct.includes("text/event-stream")) {
    let last: JsonRpcResponse | null = null;
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const obj = JSON.parse(payload) as JsonRpcResponse;
        if (obj && (obj.result !== undefined || obj.error)) last = obj;
      } catch {
        // ignore non-JSON lines
      }
    }
    if (last) return last;
    throw new Error("Empty MCP response.");
  }
  try {
    return JSON.parse(text) as JsonRpcResponse;
  } catch {
    throw new Error(`Invalid MCP response: ${text.slice(0, 200)}`);
  }
}

export async function mcpRpc(
  server: McpServer,
  method: string,
  params?: unknown,
  isNotification = false,
): Promise<unknown> {
  const body: Record<string, unknown> = { jsonrpc: "2.0", method };
  if (!isNotification) body.id = Date.now();
  if (params !== undefined) body.params = params;

  const res = await fetch(server.url, {
    method: "POST",
    headers: headersFor(server),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`MCP ${server.name} HTTP ${res.status}: ${t.slice(0, 200)}`);
  }
  if (isNotification) return null;

  const data = await readRpcResponse(res);
  if (data.error) throw new Error(data.error.message || "MCP error");
  return data.result;
}

export async function mcpInitialize(server: McpServer): Promise<void> {
  await mcpRpc(server, "initialize", {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: "Betas", version: "1.0" },
  });
  try {
    await mcpRpc(server, "notifications/initialized", {}, true);
  } catch {
    // ignore
  }
}

export async function mcpListTools(server: McpServer): Promise<McpTool[]> {
  await mcpInitialize(server);
  const result = (await mcpRpc(server, "tools/list", {})) as { tools?: unknown[] } | undefined;
  const tools = Array.isArray(result?.tools) ? result.tools : [];
  const slug = server.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "mcp";
  return tools
    .filter((t): t is Record<string, unknown> => !!t && typeof t === "object")
    .map((t) => {
      const name = String(t.name || "");
      const description = String(t.description || "");
      const inputSchema =
        t.inputSchema && typeof t.inputSchema === "object"
          ? (t.inputSchema as Record<string, unknown>)
          : { type: "object", properties: {} };
      return {
        name,
        prefixed: `${slug}__${name}`,
        description,
        inputSchema,
        server,
      };
    })
    .filter((t) => t.name);
}

export async function mcpCallTool(
  server: McpServer,
  name: string,
  args: Record<string, unknown>,
): Promise<string> {
  const result = (await mcpRpc(server, "tools/call", { name, arguments: args })) as
    | { content?: unknown[]; isError?: boolean }
    | undefined;
  if (!result) return "Empty MCP result.";
  const content = Array.isArray(result.content) ? result.content : [];
  const text = content
    .map((c) => {
      if (c && typeof c === "object") {
        const o = c as Record<string, unknown>;
        if (typeof o.text === "string") return o.text;
        return JSON.stringify(o);
      }
      return String(c);
    })
    .join("\n");
  if (result.isError) return `MCP error: ${text || "unknown"}`;
  return text || JSON.stringify(result);
}

export function mcpServersFromUnknown(input: unknown): McpServer[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((s): s is Record<string, unknown> => !!s && typeof s === "object")
    .map((s) => ({
      id: String(s.id || crypto.randomUUID()),
      name: String(s.name || "MCP"),
      url: String(s.url || ""),
      token: typeof s.token === "string" && s.token ? s.token : undefined,
    }))
    .filter((s) => s.url);
}
