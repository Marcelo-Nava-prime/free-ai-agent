export default function Composer({
  input,
  loading,
  onInput,
  onSend,
}: {
  input: string;
  loading: boolean;
  onInput: (v: string) => void;
  onSend: () => void;
}) {
  const empty = !input.trim();
  return (
    <div className="sticky bottom-0 z-20 bg-gradient-to-t from-background via-background/95 to-transparent pb-[env(safe-area-inset-bottom)] pt-3">
      <div className="mx-auto max-w-3xl px-4 pb-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSend();
          }}
          className="spring-fast flex items-center gap-2 rounded-[22px] border border-border bg-card/85 p-2 pl-4 shadow-[0_12px_32px_-16px_rgb(var(--glow)/0.55)] backdrop-blur-2xl backdrop-saturate-150 focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/30"
        >
          <label htmlFor="prompt" className="sr-only">
            Escribe tu mensaje
          </label>
          <input
            id="prompt"
            className="h-11 min-w-0 flex-1 bg-transparent text-[15px] text-foreground caret-primary outline-none placeholder:text-muted-foreground"
            value={input}
            onChange={(e) => onInput(e.target.value)}
            placeholder="Escribe tu mensaje…"
            disabled={loading}
            autoComplete="off"
          />
          <button
            type="submit"
            disabled={loading || empty}
            aria-label="Enviar mensaje"
            className="spring-fast grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-xl bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-[0_6px_16px_-6px_rgb(var(--glow)/0.8)] hover:scale-105 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-90 disabled:cursor-not-allowed disabled:scale-100 disabled:bg-muted disabled:bg-none disabled:text-muted-foreground disabled:shadow-none"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        </form>
        <p className="mt-2 text-center text-[11px] text-muted-foreground">
          Respuestas generadas por IA. Comprueba los datos importantes.
        </p>
      </div>
    </div>
  );
}
