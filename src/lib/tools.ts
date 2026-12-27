export type ToolCall = { name: string; args: Record<string, unknown>; result: string };

export const toolDefinitions = [
  {
    type: "function",
    function: {
      name: "web_search",
      description: "Search the web for current information. Returns titles, snippets and URLs.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "The search query" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_page",
      description: "Fetch a web page and return its readable text (truncated).",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "The URL to fetch" },
        },
        required: ["url"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "calculator",
      description: "Evaluate a mathematical expression. Supports + - * / ( ) and decimals.",
      parameters: {
        type: "object",
        properties: {
          expression: { type: "string", description: "Math expression, e.g. (12+3)*4/2" },
        },
        required: ["expression"],
      },
    },
  },
];

async function webSearch(query: string): Promise<string> {
  const results: string[] = [];

  try {
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const r = await fetch(ddgUrl, { headers: { "User-Agent": "Betas/1.0" } });
    const data = await r.json();
    if (data.AbstractText) {
      results.push(`[DuckDuckGo] ${data.AbstractText}\nSource: ${data.AbstractURL}`);
    }
    if (Array.isArray(data.RelatedTopics)) {
      for (const t of data.RelatedTopics.slice(0, 5)) {
        if (t.Text) results.push(`- ${t.Text}${t.FirstURL ? ` (${t.FirstURL})` : ""}`);
      }
    }
  } catch {
    // ignore
  }

  try {
    const wikiUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=5&namespace=0&format=json`;
    const r = await fetch(wikiUrl, { headers: { "User-Agent": "Betas/1.0" } });
    const data = await r.json();
    const titles = data[1] || [];
    const descs = data[2] || [];
    const urls = data[3] || [];
    for (let i = 0; i < titles.length; i++) {
      results.push(`[Wikipedia] ${titles[i]}: ${descs[i] || ""}\n${urls[i]}`);
    }
  } catch {
    // ignore
  }

  if (results.length === 0) return "No results found.";
  return results.join("\n\n");
}

async function getPage(url: string): Promise<string> {
  try {
    const r = await fetch(url, { headers: { "User-Agent": "Betas/1.0" }, redirect: "follow" });
    if (!r.ok) return `Failed to fetch ${url}: ${r.status}`;
    const html = await r.text();
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return text.slice(0, 4000) || "Empty page.";
  } catch (e) {
    return `Error fetching ${url}: ${(e as Error).message}`;
  }
}

function calculator(expression: string): string {
  const src = expression.replace(/\s+/g, "");
  if (!/^[0-9+\-*/().]+$/.test(src)) {
    return "Invalid expression. Only numbers and + - * / ( ) . are allowed.";
  }
  let i = 0;
  function parseExpr(): number {
    let val = parseTerm();
    while (i < src.length && (src[i] === "+" || src[i] === "-")) {
      const op = src[i++];
      const rhs = parseTerm();
      val = op === "+" ? val + rhs : val - rhs;
    }
    return val;
  }
  function parseTerm(): number {
    let val = parseFactor();
    while (i < src.length && (src[i] === "*" || src[i] === "/")) {
      const op = src[i++];
      const rhs = parseFactor();
      val = op === "*" ? val * rhs : val / rhs;
    }
    return val;
  }
  function parseFactor(): number {
    if (src[i] === "(") {
      i++;
      const val = parseExpr();
      if (src[i] !== ")") throw new Error("Missing closing parenthesis");
      i++;
      return val;
    }
    if (src[i] === "-") {
      i++;
      return -parseFactor();
    }
    if (src[i] === "+") {
      i++;
      return parseFactor();
    }
    const start = i;
    while (i < src.length && /[0-9.]/.test(src[i])) i++;
    if (i === start) throw new Error("Expected number");
    const n = Number(src.slice(start, i));
    if (!Number.isFinite(n)) throw new Error("Invalid number");
    return n;
  }
  try {
    const val = parseExpr();
    if (i !== src.length) throw new Error("Unexpected trailing characters");
    return String(val);
  } catch (e) {
    return `Error: ${(e as Error).message}`;
  }
}

export const browserToolDefinitions = [
  {
    type: "function",
    function: {
      name: "browser_navigate",
      description: "Open a URL in a real browser, render JavaScript, and return the page text plus a screenshot. Use this to enter sites, fill queues, etc.",
      parameters: {
        type: "object",
        properties: { url: { type: "string", description: "The URL to open" } },
        required: ["url"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "browser_screenshot",
      description: "Take a screenshot of a URL.",
      parameters: {
        type: "object",
        properties: { url: { type: "string", description: "The URL to capture" } },
        required: ["url"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "browser_click",
      description: "Click an element on a page by CSS selector.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "Page URL" },
          selector: { type: "string", description: "CSS selector to click" },
        },
        required: ["url", "selector"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "browser_type",
      description: "Type text into an input on a page by CSS selector.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "Page URL" },
          selector: { type: "string", description: "CSS selector of the input" },
          text: { type: "string", description: "Text to type" },
        },
        required: ["url", "selector", "text"],
      },
    },
  },
];

export const allToolDefinitions = [...toolDefinitions, ...browserToolDefinitions];

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  ctx?: { env?: unknown },
): Promise<string> {
  switch (name) {
    case "web_search":
      return webSearch(String(args.query ?? ""));
    case "get_page":
      return getPage(String(args.url ?? ""));
    case "calculator":
      return calculator(String(args.expression ?? ""));
    case "browser_navigate": {
      const { browserNavigate, browserResultToString } = await import("./browser");
      return browserResultToString(await browserNavigate(ctx?.env, String(args.url ?? "")));
    }
    case "browser_screenshot": {
      const { browserScreenshot, browserResultToString } = await import("./browser");
      return browserResultToString(await browserScreenshot(ctx?.env, String(args.url ?? "")));
    }
    case "browser_click": {
      const { browserClick, browserResultToString } = await import("./browser");
      return browserResultToString(
        await browserClick(ctx?.env, String(args.url ?? ""), String(args.selector ?? "")),
      );
    }
    case "browser_type": {
      const { browserType, browserResultToString } = await import("./browser");
      return browserResultToString(
        await browserType(ctx?.env, String(args.url ?? ""), String(args.selector ?? ""), String(args.text ?? "")),
      );
    }
    default:
      return `Unknown tool: ${name}`;
  }
}
