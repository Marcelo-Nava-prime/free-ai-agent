import { MODES, type Mode } from "@/lib/modes";

const ICONS: Record<Mode, string> = {
  chat: "M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z",
  cowork: "M4 8h16v11H4zM9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M4 13h16",
  computer: "M5 5h14v10H5zM9 19h6M12 15v4",
  live: "M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4",
};

export default function ChatHeader({
  mode,
  onMode,
  onMenu,
  menuOpen,
  onPanel,
  panelOpen,
  onFirebase,
  firebaseUser,
  onSettings,
}: {
  mode: Mode;
  onMode: (m: Mode) => void;
  onMenu: () => void;
  menuOpen: boolean;
  onPanel: () => void;
  panelOpen: boolean;
  onFirebase: () => void;
  firebaseUser: string | null;
  onSettings?: () => void;
}) {
  const activeIndex = Math.max(0, MODES.findIndex((m) => m.id === mode));
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/70 backdrop-blur-2xl backdrop-saturate-150">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onMenu}
            aria-label="Abrir tus chats"
            aria-expanded={menuOpen}
            aria-controls="chat-sidebar"
            title="Tus chats"
            className="spring-fast grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-border bg-card/70 text-foreground shadow-sm backdrop-blur-xl hover:border-primary hover:text-primary active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onPanel}
            aria-label="Abrir panel Cowork"
            aria-expanded={panelOpen}
            title="Tareas, navegador y MCPs"
            className="spring-fast grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-border bg-card/70 text-foreground shadow-sm backdrop-blur-xl hover:border-primary hover:text-primary active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="7" height="7" rx="1.5" />
              <rect x="14" y="4" width="7" height="7" rx="1.5" />
              <rect x="3" y="13" width="7" height="7" rx="1.5" />
              <rect x="14" y="13" width="7" height="7" rx="1.5" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onFirebase}
            aria-label="Firebase Auth"
            title="Firebase Auth"
            className="spring-fast grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-border bg-card/70 text-foreground shadow-sm backdrop-blur-xl hover:border-primary hover:text-primary active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {firebaseUser ? (
              <span className="text-[12px] font-bold text-primary">{firebaseUser.charAt(0).toUpperCase()}</span>
            ) : (
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 2l7 4v6c0 5-3.5 9-7 10-3.5-1-7-5-7-10V6l7-4z" />
              </svg>
            )}
          </button>
          <div className="spring grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-[0_6px_16px_-4px_rgb(var(--glow)/0.6)]">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
            </svg>
          </div>
          <div className="leading-tight">
            <p className="font-display text-[17px] font-semibold tracking-tight">Betas</p>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Gratis · con búsqueda web</p>
          </div>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div role="tablist" aria-label="Modo" className="relative grid flex-1 grid-cols-4 rounded-full border border-border bg-muted/80 p-1 shadow-inner backdrop-blur-xl sm:flex-none">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/4)] rounded-full bg-card shadow-[0_2px_8px_rgb(0_0_0/0.08)] ring-1 ring-border transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
              style={{ transform: `translateX(${activeIndex * 100}%)` }}
            />
            {MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => onMode(m.id)}
                  className={`spring-fast relative z-10 cursor-pointer whitespace-nowrap rounded-full px-2 py-1.5 text-center text-[12px] font-medium active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-4 sm:text-[13px] ${
                    active
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span className="inline-flex items-center justify-center gap-1 sm:gap-1.5">
                    <svg className="hidden h-3.5 w-3.5 sm:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d={ICONS[m.id]} />
                    </svg>
                    {m.label}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => onSettings?.()}
            aria-label="Abrir ajustes"
            title="Ajustes: voz y respuestas"
            className="spring-fast grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-border bg-card/70 text-foreground shadow-sm backdrop-blur-xl hover:border-primary hover:text-primary active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.65 8.9a1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.88.34H9a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.88V9c.2.62.79 1.03 1.56 1.03H21a2 2 0 1 1 0 4h-.09c-.68 0-1.32.4-1.51 1z" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
