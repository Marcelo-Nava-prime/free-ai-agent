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
  return (
    <div className="sticky bottom-0 z-20 bg-gradient-to-t from-[#f2f2f7] via-[#f2f2f7] to-transparent pb-[env(safe-area-inset-bottom)] pt-2 dark:from-black dark:via-black">
      <div className="mx-auto max-w-3xl px-4 pb-3">
        <div className="flex items-center gap-2 rounded-full border border-black/[0.08] bg-white p-1.5 pl-4 shadow-[0_4px_20px_rgba(0,0,0,0.08)] dark:border-white/[0.1] dark:bg-[#1c1c1e] dark:shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
          <input
            className="min-w-0 flex-1 bg-transparent py-2 text-[15px] text-[#1c1c1e] outline-none placeholder-[#8e8e93] dark:text-white"
            value={input}
            onChange={(e) => onInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                onSend();
              }
            }}
            placeholder="Mensaje"
            disabled={loading}
          />
          <button
            onClick={onSend}
            disabled={loading || !input.trim()}
            aria-label="Enviar"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#007aff] text-white shadow-[0_2px_6px_rgba(0,122,255,0.35)] transition active:scale-90 disabled:bg-black/[0.08] disabled:text-[#8e8e93] disabled:shadow-none dark:disabled:bg-white/[0.12] dark:disabled:text-[#636366]"
          >
            <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
