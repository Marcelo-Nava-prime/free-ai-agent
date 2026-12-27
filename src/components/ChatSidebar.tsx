import { useEffect } from "react";
import type { Chat } from "@/lib/chats";

export default function ChatSidebar({
  open,
  chats,
  activeId,
  onClose,
  onNew,
  onSelect,
  onDelete,
}: {
  open: boolean;
  chats: Chat[];
  activeId: string | null;
  onClose: () => void;
  onNew: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div
      className={`fixed inset-0 z-40 ${open ? "" : "pointer-events-none"}`}
      aria-hidden={!open}
    >
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/30 backdrop-blur-sm transition-opacity duration-200 ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />
      <aside
        id="chat-sidebar"
        role="dialog"
        aria-modal="true"
        aria-label="Tus chats"
        className={`absolute inset-y-0 left-0 flex w-[84vw] max-w-xs flex-col border-r border-border bg-card/95 shadow-[0_12px_40px_-16px_rgb(var(--glow)/0.55)] backdrop-blur-2xl transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <p className="font-display text-[16px] font-semibold tracking-tight">Tus chats</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú"
            className="spring-fast grid h-9 w-9 cursor-pointer place-items-center rounded-xl border border-border bg-muted/70 text-muted-foreground hover:text-foreground active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={onNew}
            className="spring-fast flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-primary to-accent px-3 py-2.5 text-[14px] font-semibold text-primary-foreground shadow-[0_8px_20px_-10px_rgb(var(--glow)/0.8)] hover:brightness-110 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Chat nuevo
          </button>
        </div>

        <nav className="mt-3 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {chats.length === 0 && (
            <p className="px-2 py-6 text-center text-[13px] text-muted-foreground">
              Aún no tienes chats guardados.
            </p>
          )}
          {chats.map((c) => {
            const active = c.id === activeId;
            return (
              <div
                key={c.id}
                className={`group flex items-center gap-1 rounded-xl border pr-1 transition-colors ${
                  active
                    ? "border-primary/40 bg-primary-soft"
                    : "border-transparent hover:bg-muted/70"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(c.id)}
                  className="min-w-0 flex-1 cursor-pointer rounded-xl px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                >
                  <span className={`block truncate text-[14px] font-medium ${active ? "text-primary" : "text-foreground"}`}>
                    {c.title}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {c.messages.length} mensaje{c.messages.length === 1 ? "" : "s"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(c.id)}
                  aria-label={`Borrar chat: ${c.title}`}
                  title="Borrar chat"
                  className="spring-fast grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground opacity-70 hover:bg-danger/10 hover:text-danger active:scale-90 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v6M14 11v6" />
                  </svg>
                </button>
              </div>
            );
          })}
        </nav>
      </aside>
    </div>
  );
}
