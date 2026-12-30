import { NextResponse } from "next/server";
import OpenAI from "openai";
import { getLLMClient, type Mode } from "@/lib/llm";
import { allToolDefinitions, executeTool } from "@/lib/tools";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  mcpServersFromUnknown,
  mcpListTools,
  mcpCallTool,
  type McpServer,
  type McpTool,
} from "@/lib/mcp";
import { composioApiKey, openComposioSession } from "@/lib/composio";

type Msg = { role: "user" | "assistant" | "system" | "tool"; content: string; name?: string; tool_call_id?: string };
type ToolLog = { name: string; args: Record<string, unknown>; result: string };

const FORMAT_NOTE =
  " Reply in the user's language. Format replies in Markdown (headings, lists, bold, tables). When you use a table, write GitHub-style Markdown with a header row and a |---| separator row, and keep cells short.";

const SYSTEM_PROMPTS: Record<Mode, string> = {
  chat: "You are a helpful, friendly AI assistant. Answer questions clearly and concisely. Use tools only when needed." + FORMAT_NOTE,
  cowork: "You are a capable AI coworker. Help with coding, writing reports, and practical tasks. Use tools (web_search, get_page, calculator, browser_*, MCP tools) when they help. For web tasks, navigate, click and type as needed, and report what you do. Be thorough but concise." + FORMAT_NOTE,
  computer: "You are an advanced AI engineer. Help build apps, analyze complex problems, and do heavy work. Use all available tools. Plan before acting and verify results." + FORMAT_NOTE,
  live: "You are Betas in Live mode: a friendly voice assistant. The user talks to you and your reply is read aloud. Answer in the user's language. Keep answers short, natural and easy to listen to (one to three sentences unless the user asks for more). Do not use Markdown formatting, lists, tables or code blocks; write plain sentences.",
};

async function runModel(
  client: OpenAI,
  model: string,
  baseMessages: OpenAI.Chat.Completions.ChatCompletionMessageParam[],
  maxIters: number,
  toolDefs: OpenAI.Chat.Completions.ChatCompletionTool[],
  exec: (name: string, args: Record<string, unknown>) => Promise<string>,
): Promise<{ reply: string; toolCalls: ToolLog[] }> {
  const messages = baseMessages.slice();
  const toolCallsLog: ToolLog[] = [];

  for (let i = 0; i < maxIters; i++) {
    const completion = await client.chat.completions.create({
      model,
      messages,
      tools: toolDefs,
      tool_choice: "auto",
      temperature: 0.3,
    });

    const msg = completion.choices[0]?.message;
    if (!msg) throw new Error("Empty response from model");

    if (msg.tool_calls && msg.tool_calls.length > 0) {
      messages.push(msg);
      for (const tc of msg.tool_calls) {
        if (tc.type !== "function") continue;
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(tc.function.arguments || "{}");
        } catch {
          args = {};
        }
        const result = await exec(tc.function.name, args);
        toolCallsLog.push({ name: tc.function.name, args, result });
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: result,
        });
      }
      continue;
    }

    const reply = msg.content || "";
    if (reply) return { reply, toolCalls: toolCallsLog };
    throw new Error("Empty reply from model");
  }

  throw new Error("The model used too many tool steps.");
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const userMessages: Msg[] = body.messages || [];
    if (!Array.isArray(userMessages) || userMessages.length === 0) {
      return NextResponse.json({ error: "messages required" }, { status: 400 });
    }
    const mode: Mode = body.mode === "cowork" || body.mode === "computer" || body.mode === "live" ? body.mode : "chat";
    const composioUserId: string | undefined =
      typeof body.composioUserId === "string" ? body.composioUserId : undefined;
    const composioSessionId: string | undefined =
      typeof body.composioSessionId === "string" ? body.composioSessionId : undefined;

    const { client, model, fallbacks } = getLLMClient(mode);
    const systemPrompt = SYSTEM_PROMPTS[mode];

    let env: unknown = undefined;
    try {
      const ctx = await getCloudflareContext({ async: true });
      env = ctx.env;
    } catch {
      env = undefined;
    }

    // MCP servers from request.
    const mcpServers: McpServer[] = mcpServersFromUnknown(body.mcpServers);
    const mcpTools: McpTool[] = [];
    for (const s of mcpServers) {
      try {
        const tools = await mcpListTools(s);
        mcpTools.push(...tools);
      } catch {
        // ignore unreachable servers
      }
    }

    // Composio session (optional).
    let composioHandle: { sessionId: string; tools: any[]; execute: (s: string, a: Record<string, unknown>) => Promise<string> } | null = null;
    const ck = composioApiKey(env);
    if (ck && composioUserId) {
      try {
        composioHandle = await openComposioSession(ck, composioUserId, composioSessionId);
      } catch {
        composioHandle = null;
      }
    }

    // Build tool definitions (built-in + browser + MCP + Composio).
    const baseDefs = allToolDefinitions as OpenAI.Chat.Completions.ChatCompletionTool[];
    const mcpDefs: OpenAI.Chat.Completions.ChatCompletionTool[] = mcpTools.map((t) => ({
      type: "function",
      function: {
        name: t.prefixed,
        description: t.description || `MCP tool ${t.name} from ${t.server.name}`,
        parameters: t.inputSchema as OpenAI.Chat.Completions.ChatCompletionFunctionTool["function"]["parameters"],
      },
    }));
    const composioDefs = (composioHandle?.tools || []) as OpenAI.Chat.Completions.ChatCompletionTool[];
    const composioNames = new Set(
      composioDefs.map((t: any) => t?.function?.name).filter(Boolean),
    );
    const toolDefs = [...baseDefs, ...mcpDefs, ...composioDefs];

    // Map prefixed MCP name -> tool.
    const mcpMap = new Map<string, McpTool>();
    for (const t of mcpTools) mcpMap.set(t.prefixed, t);

    const exec = async (name: string, args: Record<string, unknown>): Promise<string> => {
      if (mcpMap.has(name)) {
        const t = mcpMap.get(name)!;
        try {
          return await mcpCallTool(t.server, t.name, args);
        } catch (e) {
          return `MCP error: ${(e as Error).message}`;
        }
      }
      if (composioNames.has(name) && composioHandle) {
        try {
          return await composioHandle.execute(name, args);
        } catch (e) {
          return `Composio error: ${(e as Error).message}`;
        }
      }
      return executeTool(name, args, { env });
    };

    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: "system", content: systemPrompt },
      ...userMessages.map((m) => ({ role: m.role, content: m.content }) as OpenAI.Chat.Completions.ChatCompletionMessageParam),
    ];

    const MAX_ITERS = mode === "computer" ? 10 : mode === "cowork" ? 8 : 4;

    let lastError: Error | null = null;
    for (const candidate of [model, ...fallbacks]) {
      try {
        const { reply, toolCalls } = await runModel(client, candidate, messages, MAX_ITERS, toolDefs, exec);
        return NextResponse.json({
          reply,
          toolCalls,
          composioSessionId: composioHandle?.sessionId,
        });
      } catch (e) {
        lastError = e as Error;
      }
    }

    throw lastError || new Error("No model could answer.");
  } catch (e) {
    const err = e as Error;
    return NextResponse.json({ error: err.message || "Unknown error" }, { status: 500 });
  }
}
