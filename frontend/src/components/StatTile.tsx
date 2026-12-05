import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { Kpi } from "../lib/types";
import AnimatedNumber from "./ui/AnimatedNumber";
import Sparkline from "./ui/Sparkline";

interface Props {
  label: string;
  kpi: Kpi;
  format: (value: number) => string;
  period: string;
  /** Em métricas como churn, cair é o resultado bom */
  lowerIsBetter?: boolean;
}

export function Delta({ change, period, lowerIsBetter = false }: { change: number | null; period: string; lowerIsBetter?: boolean }) {
  if (change === null) return <span className="text-[13px] text-ink-3">Sem período anterior</span>;

  const isUp = change >= 0;
  const isGood = lowerIsBetter ? !isUp : isUp;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1 text-[13px] text-ink-3">
      <span className={`inline-flex items-center font-medium ${isGood ? "text-good" : "text-bad"}`}>
        {isUp ? <ArrowUpRight size={15} aria-hidden="true" /> : <ArrowDownRight size={15} aria-hidden="true" />}
        {/* A direção também em texto: ícone e cor não chegam ao leitor de tela */}
        <span className="sr-only">{change === 0 ? "variação de " : isUp ? "alta de " : "queda de "}</span>
        {Math.abs(change).toLocaleString("pt-BR")}%
      </span>{" "}
      <span>vs. {period} anteriores</span>
    </span>
  );
}

export default function StatTile({ label, kpi, format, period, lowerIsBetter }: Props) {
  return (
    <div className="card flex items-center justify-between gap-3 p-4">
      <div className="min-w-0">
        <p className="text-[13px] text-ink-2">{label}</p>
        <AnimatedNumber value={kpi.value} format={format} className="mt-1.5 block text-[26px] font-semibold leading-none tracking-tight" />
        <div className="mt-2">
          <Delta change={kpi.change_pct} period={period} lowerIsBetter={lowerIsBetter} />
        </div>
      </div>
      <Sparkline values={kpi.trend} />
    </div>
  );
}
