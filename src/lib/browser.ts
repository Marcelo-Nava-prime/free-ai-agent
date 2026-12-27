export type BrowserEnv = { BROWSER?: unknown };

export type BrowserResult = {
  url: string;
  title?: string;
  content?: string;
  screenshot?: string;
  status?: number;
  error?: string;
};

function getBrowser(env: unknown): { quickAction: (action: string, opts: Record<string, unknown>) => Promise<unknown> } | null {
  const b = (env as { BROWSER?: unknown })?.BROWSER;
  if (b && typeof b === "object" && "quickAction" in (b as object)) {
    return b as { quickAction: (a: string, o: Record<string, unknown>) => Promise<unknown> };
  }
  return null;
}

function toBase64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function toBuffer(out: unknown): Promise<ArrayBuffer | null> {
  if (!out) return null;
  if (out instanceof ArrayBuffer) return out;
  if (out instanceof Uint8Array) return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer;
  if (out instanceof Response) return await out.arrayBuffer();
  if (typeof out === "object" && out !== null && "arrayBuffer" in out && typeof (out as { arrayBuffer: unknown }).arrayBuffer === "function") {
    return await (out as { arrayBuffer: () => Promise<ArrayBuffer> }).arrayBuffer();
  }
  return null;
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 6000);
}

async function quickScreenshot(browser: { quickAction: (a: string, o: Record<string, unknown>) => Promise<unknown> }, url: string): Promise<string | undefined> {
  try {
    const out = await browser.quickAction("screenshot", { url });
    const buf = await toBuffer(out);
    if (!buf) return undefined;
    return `data:image/png;base64,${toBase64(buf)}`;
  } catch {
    return undefined;
  }
}

async function quickContent(browser: { quickAction: (a: string, o: Record<string, unknown>) => Promise<unknown> }, url: string): Promise<string | undefined> {
  try {
    const out = await browser.quickAction("content", { url });
    if (typeof out === "string") return stripHtml(out);
    if (out && typeof out === "object") {
      const o = out as Record<string, unknown>;
      const html = (typeof o.html === "string" && o.html) || (typeof o.content === "string" && o.content) || (typeof o.result === "string" && o.result);
      if (html) return stripHtml(html);
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export async function browserNavigate(env: unknown, url: string): Promise<BrowserResult> {
  const browser = getBrowser(env);
  if (browser) {
    const [content, screenshot] = await Promise.all([quickContent(browser, url), quickScreenshot(browser, url)]);
    if (content || screenshot) {
      return { url, content: content || "(sin texto extraíble)", screenshot, status: 200 };
    }
  }
  try {
    const r = await fetch(url, { headers: { "User-Agent": "Betas/1.0" }, redirect: "follow" });
    const html = await r.text();
    return { url, content: stripHtml(html) || "Empty page.", status: r.status };
  } catch (e) {
    return { url, error: (e as Error).message, status: 0 };
  }
}

export async function browserScreenshot(env: unknown, url: string): Promise<BrowserResult> {
  const browser = getBrowser(env);
  if (browser) {
    const screenshot = await quickScreenshot(browser, url);
    if (screenshot) return { url, screenshot, status: 200 };
  }
  return { url, error: "Las capturas requieren el binding BROWSER (Cloudflare Browser Run).", status: 0 };
}

export async function browserClick(env: unknown, url: string, selector: string): Promise<BrowserResult> {
  const browser = getBrowser(env);
  if (!browser) {
    return { url, error: "Interacción (clic) requiere el binding BROWSER.", status: 0 };
  }
  try {
    const mod = await import("@cloudflare/puppeteer");
    const puppeteer = (mod as { default?: unknown }).default || mod;
    const launch = (puppeteer as { launch: (b: unknown) => Promise<unknown> }).launch;
    const b = await launch(browser);
    const page = await (b as { newPage: () => Promise<unknown> }).newPage();
    await (page as { goto: (u: string) => Promise<unknown> }).goto(url);
    await (page as { click: (s: string) => Promise<unknown> }).click(selector);
    await new Promise((r) => setTimeout(r, 1000));
    const screenshotBuf = await (page as { screenshot: () => Promise<unknown> }).screenshot();
    const buf = await toBuffer(screenshotBuf);
    const shot = buf ? `data:image/png;base64,${toBase64(buf)}` : undefined;
    const newUrl = (page as { url: () => string }).url();
    await (b as { close: () => Promise<unknown> }).close();
    return { url: newUrl, screenshot: shot, status: 200 };
  } catch (e) {
    return { url, error: `Clic no disponible: ${(e as Error).message}`, status: 0 };
  }
}

export async function browserType(env: unknown, url: string, selector: string, text: string): Promise<BrowserResult> {
  const browser = getBrowser(env);
  if (!browser) {
    return { url, error: "Interacción (escribir) requiere el binding BROWSER.", status: 0 };
  }
  try {
    const mod = await import("@cloudflare/puppeteer");
    const puppeteer = (mod as { default?: unknown }).default || mod;
    const launch = (puppeteer as { launch: (b: unknown) => Promise<unknown> }).launch;
    const b = await launch(browser);
    const page = await (b as { newPage: () => Promise<unknown> }).newPage();
    await (page as { goto: (u: string) => Promise<unknown> }).goto(url);
    await (page as { type: (s: string, t: string) => Promise<unknown> }).type(selector, text);
    const screenshotBuf = await (page as { screenshot: () => Promise<unknown> }).screenshot();
    const buf = await toBuffer(screenshotBuf);
    const shot = buf ? `data:image/png;base64,${toBase64(buf)}` : undefined;
    const newUrl = (page as { url: () => string }).url();
    await (b as { close: () => Promise<unknown> }).close();
    return { url: newUrl, screenshot: shot, status: 200 };
  } catch (e) {
    return { url, error: `Escritura no disponible: ${(e as Error).message}`, status: 0 };
  }
}

export function browserResultToString(r: BrowserResult): string {
  const parts: string[] = [];
  if (r.error) parts.push(`Error: ${r.error}`);
  if (r.url) parts.push(`URL: ${r.url}`);
  if (r.status) parts.push(`Status: ${r.status}`);
  if (r.content) parts.push(`Content:\n${r.content}`);
  if (r.screenshot) parts.push(`Screenshot: ${r.screenshot.slice(0, 80)}… (captura guardada)`);
  return parts.join("\n");
}
