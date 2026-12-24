import type { ToolCall } from "@/lib/modes";

export default function Tools({ toolCalls }: { toolCalls: ToolCall[] }) {
  return (
    <details className="group mt-3.5 rounded-2xl border border-border bg-muted/60 text-[12px]">
      <summary className="spring-fast flex cursor-pointer list-none items-center gap-2 rounded-2xl px-3 py-2 font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] [&::-webkit-details-marker]:hidden">
        <svg className="h-3.5 w-3.5 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-open:rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 6l6 6-6 6" />
        </svg>
        Herramientas usadas
        <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">
          {toolCalls.length}
        </span>
      </summary>
      <div className="animate-spring space-y-2 px-3 pb-3">
        {toolCalls.map((tc, j) => (
          <div key={j} className="rounded-xl border border-border bg-card/80 p-2.5 backdrop-blur-xl">
            <div className="font-mono text-[11px] font-semibold text-primary">{tc.name}</div>
            <div className="mt-1 max-h-28 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-muted-foreground">
              {tc.result}
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}
