import type { TooltipProps } from "recharts";

interface Props extends TooltipProps<number, string> {
  format: (value: number) => string;
  names: Record<string, string>;
}

/** Valor em destaque e nome em segundo plano, com um traço da cor da série como chave. */
export default function ChartTooltip({ active, payload, label, format, names }: Props) {
  if (!active || !payload?.length) return null;
  return (
    <div className="max-w-[min(15rem,60vw)] whitespace-normal break-words rounded-xl border border-line bg-surface px-3 py-2 text-[13px] shadow-pop">
      <p className="mb-1 text-ink-3">{label}</p>
      {payload.map((item) => (
        <p key={String(item.dataKey)} className="flex flex-wrap items-center gap-x-2">
          <span className="h-0.5 w-3 rounded-full" style={{ background: item.color }} />
          <strong className="font-semibold tabular-nums">{format(Math.abs(Number(item.value)))}</strong>
          <span className="text-ink-3">{names[String(item.dataKey)]}</span>
        </p>
      ))}
    </div>
  );
}
