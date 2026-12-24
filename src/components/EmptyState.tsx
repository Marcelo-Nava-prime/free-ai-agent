import { MODES, type Mode } from "@/lib/modes";

const CARD_ICONS = [
  "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 4v4l3 2",
  "M4 12a8 8 0 1 1 16 0 8 8 0 0 1-16 0zm8 0h.01",
  "M4 18V6l8 6 8-6v12",
];

export default function EmptyState({
  mode,
  onSuggestion,
}: {
  mode: Mode;
  onSuggestion: (text: string) => void;
}) {
  const current = MODES.find((m) => m.id === mode) ?? MODES[0];
  return (
    <div className="flex animate-pop flex-col items-center px-1 pb-6 pt-8 text-center sm:pt-16">
      <span className="spring-fast inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-3.5 py-1.5 text-[12px] font-semibold text-primary shadow-sm backdrop-blur-xl">
        <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
        Modo {current.label}
      </span>
      <h1 className="mt-5 font-display text-[30px] font-bold leading-[1.12] tracking-[-0.03em] sm:text-[40px]">
        ¿En qué te ayudo
        <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent"> hoy</span>?
      </h1>
      <p className="mt-2.5 max-w-md text-[15px] leading-relaxed text-muted-foreground">
        {current.hint}
      </p>

      <div className="mt-8 grid w-full max-w-xl gap-2.5 text-left sm:grid-cols-3">
        {current.suggestions.map((s, i) => (
          <button
            key={s}
            onClick={() => onSuggestion(s)}
            style={{ animationDelay: `${120 + i * 80}ms` }}
            className="group spring flex animate-pop cursor-pointer items-start gap-3 rounded-2xl border border-border bg-card/85 p-3.5 text-[14px] font-medium leading-snug shadow-[0_2px_10px_-6px_rgb(var(--glow)/0.35)] backdrop-blur-xl hover:-translate-y-1 hover:scale-[1.02] hover:border-primary hover:shadow-[0_14px_28px_-14px_rgb(var(--glow)/0.55)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 active:scale-[0.96]"
          >
            <span className="spring-fast grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={CARD_ICONS[i % CARD_ICONS.length]} />
              </svg>
            </span>
            <span className="pt-1">{s}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
