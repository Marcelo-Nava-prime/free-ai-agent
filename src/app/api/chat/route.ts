import { NextResponse } from "next/server";
import OpenAI from "openai";
import { getLLMClient, type Mode } from "@/lib/llm";
import { toolDefinitions, executeTool } from "@/lib/tools";

type Msg = { role: "user" | "assistant" | "system" | "tool"; content: string; name?: string; tool_call_id?: string };

const SYSTEM_PROMPTS: Record<Mode, string> = {
  chat: "You are a helpful, friendly AI assistant. Answer questions clearly and concisely. Use tools only when needed.",
  cowork: "You are a capable AI coworker. Help with coding, writing reports, and practical tasks. Use tools (web_search, get_page, calculator) when they help. Be thorough but concise.",
  computer: "You are an advanced AI engineer. Help build apps, analyze complex problems, and do heavy work. Use all available tools. Plan before acting and verify results.",
};

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const userMessages: Msg[] = body.messages || [];
    if (!Array.isArray(userMessages) || userMessages.length === 0) {
      return NextResponse.json({ error: "messages required" }, { status: 400 });
    }
    const mode: Mode = body.mode === "cowork" || body.mode === "computer" ? body.mode : "chat";

    const { client, model } = getLLMClient(mode);

    const systemPrompt = SYSTEM_PROMPTS[mode];

    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: "system", content: systemPrompt },
      ...userMessages.map((m) => ({ role: m.role, content: m.content }) as OpenAI.Chat.Completions.ChatCompletionMessageParam),
    ];

    const toolCallsLog: { name: string; args: Record<string, unknown>; result: string }[] = [];
    let finalReply = "";
    const MAX_ITERS = mode === "computer" ? 10 : mode === "cowork" ? 8 : 4;

    for (let i = 0; i < MAX_ITERS; i++) {
      const completion = await client.chat.completions.create({
        model,
        messages,
        tools: toolDefinitions as OpenAI.Chat.Completions.ChatCompletionTool[],
        tool_choice: "auto",
        temperature: 0.3,
      });

      const choice = completion.choices[0];
      const msg = choice.message;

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
          const result = await executeTool(tc.function.name, args);
          toolCallsLog.push({ name: tc.function.name, args, result });
          messages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: result,
          });
        }
        continue;
      }

      finalReply = msg.content || "";
      break;
    }

    if (!finalReply) finalReply = "I could not produce a final answer.";

    return NextResponse.json({ reply: finalReply, toolCalls: toolCallsLog });
  } catch (e) {
    const err = e as Error;
    return NextResponse.json({ error: err.message || "Unknown error" }, { status: 500 });
  }
}
