import type { ToolCall } from "@/lib/modes";

export default function Tools({ toolCalls }: { toolCalls: ToolCall[] }) {
  return (
    <details className="mt-3 rounded-2xl border border-black/[0.06] bg-white/70 text-[12px] dark:border-white/[0.08] dark:bg-white/[0.04]">
      <summary className="cursor-pointer select-none px-3 py-2 font-medium text-[#6e6e73] dark:text-[#98989d]">
        Herramientas usadas ({toolCalls.length})
      </summary>
      <div className="space-y-1.5 px-3 pb-3">
        {toolCalls.map((tc, j) => (
          <div key={j} className="rounded-xl bg-black/[0.04] p-2.5 dark:bg-white/[0.05]">
            <div className="font-mono text-[11px] font-semibold text-[#007aff] dark:text-[#0a84ff]">
              {tc.name}
            </div>
            <div className="mt-1 max-h-28 overflow-auto whitespace-pre-wrap break-words text-[11px] text-[#6e6e73] dark:text-[#98989d]">
              {tc.result}
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}
