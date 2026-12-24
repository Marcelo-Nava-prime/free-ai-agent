import { MODES, type Mode } from "@/lib/modes";

export default function ChatHeader({
  mode,
  onMode,
}: {
  mode: Mode;
  onMode: (m: Mode) => void;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-black/[0.06] bg-white/75 backdrop-blur-2xl dark:border-white/[0.08] dark:bg-black/70">
      <div className="mx-auto flex max-w-3xl flex-col gap-2.5 px-4 pb-3 pt-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-gradient-to-b from-[#1a8cff] to-[#0066d6] text-[13px] font-bold text-white shadow-[0_2px_6px_rgba(0,122,255,0.35)]">
            AI
          </div>
          <span className="whitespace-nowrap text-[17px] font-semibold tracking-tight">
            Free AI Agent
          </span>
        </div>
        <div className="flex w-full rounded-xl bg-black/[0.06] p-1 dark:bg-white/[0.09] sm:w-auto">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => onMode(m.id)}
              className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] font-medium transition-all duration-200 sm:flex-none sm:px-4 ${
                mode === m.id
                  ? "bg-white text-[#007aff] shadow-[0_1px_3px_rgba(0,0,0,0.12)] dark:bg-[#3a3a3c] dark:text-[#0a84ff]"
                  : "text-[#6e6e73] active:scale-95 dark:text-[#98989d]"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
