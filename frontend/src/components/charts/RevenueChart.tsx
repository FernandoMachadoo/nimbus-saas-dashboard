import { useReducedMotion } from "framer-motion";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatAxis, formatCurrency } from "../../lib/format";
import type { RevenuePoint } from "../../lib/types";
import EmptyState from "../ui/EmptyState";
import ChartTooltip from "./ChartTooltip";

const TICK = { fontSize: 12, fill: "var(--ink-3)" };

export default function RevenueChart({ data }: { data: RevenuePoint[] }) {
  const reduced = useReducedMotion();
  if (!data.some((point) => point.revenue > 0)) {
    return <EmptyState className="min-h-64" title="Ainda não há receita registrada" hint="O gráfico aparece com a primeira assinatura ativa." />;
  }

  return (
    <div className="h-64 w-full" role="img" aria-label="Gráfico de Receita recorrente mensal. Os valores estão na tabela, pelo botão Ver tabela de Receita recorrente mensal.">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
          <defs>
            <linearGradient id="revenue-wash" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--series-1)" stopOpacity={0.14} />
              <stop offset="100%" stopColor="var(--series-1)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tick={TICK} minTickGap={24} dy={6} />
          <YAxis width={52} tickLine={false} axisLine={false} tick={TICK} tickFormatter={formatAxis} />
          <Tooltip
            cursor={{ stroke: "var(--ink-3)", strokeWidth: 1 }}
            content={<ChartTooltip format={formatCurrency} names={{ revenue: "de receita recorrente" }} />}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="var(--series-1)"
            strokeWidth={2}
            fill="url(#revenue-wash)"
            isAnimationActive={!reduced}
            animationDuration={1200}
            animationEasing="ease-out"
            activeDot={{ r: 5, fill: "var(--series-1)", stroke: "var(--surface)", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
