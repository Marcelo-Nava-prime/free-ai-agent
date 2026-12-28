"use client";

import { useState, useRef, useEffect } from "react";

const ENGINES: { id: string; name: string; searchUrl: (q: string) => string }[] = [
  { id: "google", name: "Google", searchUrl: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}` },
  { id: "bing", name: "Bing", searchUrl: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}` },
  { id: "duckduckgo", name: "DuckDuckGo", searchUrl: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}` },
  { id: "brave", name: "Brave", searchUrl: (q) => `https://search.brave.com/search?q=${encodeURIComponent(q)}` },
];

export default function BrowserView({
  initialUrl,
  onClose,
}: {
  initialUrl?: string | null;
  onClose?: () => void;
}) {
  const [engine, setEngine] = useState("google");
  const [url, setUrl] = useState(initialUrl || "https://www.google.com");
  const [input, setInput] = useState(initialUrl || "https://www.google.com");
  const [loading, setLoading] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (initialUrl) {
      setUrl(initialUrl);
      setInput(initialUrl);
    }
  }, [initialUrl]);

  function go(target?: string) {
    const t = (target ?? input).trim();
    if (!t) return;
    let finalUrl = t;
    // If it looks like a search query (no dot/slash), use selected engine.
    if (!/^https?:\/\//i.test(t) && !t.includes(".") && !t.includes("/")) {
      const eng = ENGINES.find((e) => e.id === engine) || ENGINES[0];
      finalUrl = eng.searchUrl(t);
    } else if (!/^https?:\/\//i.test(t)) {
      finalUrl = `https://${t}`;
    }
    setUrl(finalUrl);
    setInput(finalUrl);
    setLoading(true);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      go();
    }
  }

  const eng = ENGINES.find((e) => e.id === engine) || ENGINES[0];

  return (
    <div className="my-3 w-full overflow-hidden rounded-2xl border border-border bg-card/90 shadow-[0_4px_24px_-8px_rgb(var(--glow)/0.4)] backdrop-blur-xl">
      <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-3 py-2">
        <select
          value={engine}
          onChange={(e) => setEngine(e.target.value)}
          className="rounded-lg border border-border bg-card px-2 py-1 text-[12px] outline-none focus:border-primary"
          aria-label="Motor de búsqueda"
        >
          {ENGINES.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="URL o búsqueda…"
          className="min-w-0 flex-1 rounded-lg border border-border bg-card px-3 py-1.5 text-[13px] outline-none focus:border-primary"
        />
        <button
          type="button"
          onClick={() => go()}
          className="rounded-lg bg-gradient-to-br from-primary to-accent px-3 py-1.5 text-[12px] font-semibold text-primary-foreground"
        >
          Ir
        </button>
        <button
          type="button"
          onClick={() => window.open(url, "_blank", "noopener,noreferrer")}
          className="rounded-lg border border-border px-2 py-1.5 text-[12px] text-muted-foreground hover:text-foreground"
          title="Abrir en pestaña nueva"
        >
          ↗
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar navegador"
            className="grid h-7 w-7 place-items-center rounded-lg border border-border text-muted-foreground hover:text-danger"
          >
            ✕
          </button>
        )}
      </div>
      <div className="relative h-[420px] w-full bg-white">
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-card/60 text-[12px] text-muted-foreground backdrop-blur-sm">
            Cargando…
          </div>
        )}
        <iframe
          ref={iframeRef}
          src={url}
          title="Navegador interactivo"
          className="h-full w-full border-0"
          sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
          onLoad={() => setLoading(false)}
        />
      </div>
      <div className="border-t border-border bg-muted/30 px-3 py-1.5 text-[11px] text-muted-foreground">
        {url}
        <span className="ml-2 opacity-70">(Algunos sitios bloquean la vista embebida; usa ↗ para abrirlos.)</span>
      </div>
    </div>
  );
}
