import { useReducedMotion } from "framer-motion";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatAxis, formatCurrency } from "../../lib/format";
import type { MovementPoint } from "../../lib/types";
import EmptyState from "../ui/EmptyState";
import ChartTooltip from "./ChartTooltip";

const TICK = { fontSize: 12, fill: "var(--ink-3)" };
const NAMES = { new: "novas assinaturas", lost: "cancelamentos" };

export default function MovementsChart({ data }: { data: MovementPoint[] }) {
  // Cancelamentos descem a partir da linha zero: entrada e saída na mesma escala
  const series = useMemo(() => data.map((point) => ({ month: point.month, new: point.new, lost: -point.churned })), [data]);
  const reduced = useReducedMotion();

  if (!data.some((point) => point.new > 0 || point.churned > 0)) {
    return <EmptyState className="min-h-56" title="Sem movimentação no período" hint="Novas assinaturas e cancelamentos aparecem aqui." />;
  }

  return (
    <div className="flex h-full flex-col">
      {/* O gráfico ocupa a sobra do cartão; a legenda fica ao final */}
      <div className="relative min-h-56 w-full flex-1">
        <div className="absolute inset-0" role="img" aria-label="Gráfico de Movimentação de receita. Os valores estão na tabela, pelo botão Ver tabela de Movimentação de receita.">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={series} stackOffset="sign" barSize={14} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tick={TICK} minTickGap={20} dy={6} />
            <YAxis width={52} tickLine={false} axisLine={false} tick={TICK} tickFormatter={(value: number) => formatAxis(Math.abs(value))} />
            <ReferenceLine y={0} stroke="var(--ink-3)" strokeOpacity={0.5} />
            <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<ChartTooltip format={formatCurrency} names={NAMES} />} />
            <Bar dataKey="new" stackId="flow" fill="var(--series-1)" radius={[4, 4, 0, 0]} isAnimationActive={!reduced} animationDuration={900} />
            <Bar dataKey="lost" stackId="flow" fill="var(--series-2)" radius={[0, 0, 4, 4]} isAnimationActive={!reduced} animationDuration={900} />
          </BarChart>
        </ResponsiveContainer>
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-2">
        <li className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: "var(--series-1)" }} />
          Novas assinaturas
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: "var(--series-2)" }} />
          Cancelamentos
        </li>
      </ul>
    </div>
  );
}
