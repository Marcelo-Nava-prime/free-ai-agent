import { MODES, type Mode } from "@/lib/modes";

export default function EmptyState({
  mode,
  onSuggestion,
}: {
  mode: Mode;
  onSuggestion: (text: string) => void;
}) {
  const current = MODES.find((m) => m.id === mode) ?? MODES[0];
  return (
    <div className="flex animate-spring flex-col items-center px-2 pb-4 pt-10 text-center sm:pt-20">
      <div className="grid h-16 w-16 place-items-center rounded-[20px] bg-gradient-to-b from-[#1a8cff] to-[#0066d6] text-2xl font-bold text-white shadow-[0_8px_24px_rgba(0,122,255,0.35)]">
        AI
      </div>
      <h1 className="mt-5 text-[26px] font-semibold tracking-tight sm:text-[30px]">
        ¿En qué te ayudo?
      </h1>
      <p className="mt-1.5 text-[15px] text-[#8e8e93]">
        Modo <span className="font-medium text-[#007aff] dark:text-[#0a84ff]">{current.label}</span> · {current.hint}
      </p>
      <div className="mt-7 flex w-full max-w-xl flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center">
        {current.suggestions.map((s) => (
          <button
            key={s}
            onClick={() => onSuggestion(s)}
            className="rounded-2xl border border-black/[0.06] bg-white px-4 py-2.5 text-[14px] font-medium text-[#1c1c1e] shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition active:scale-[0.97] dark:border-white/[0.08] dark:bg-[#1c1c1e] dark:text-white"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
