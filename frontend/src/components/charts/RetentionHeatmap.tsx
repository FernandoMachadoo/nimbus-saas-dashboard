import { motion } from "framer-motion";
import type { CohortRow } from "../../lib/types";
import EmptyState from "../ui/EmptyState";

const CELL = "grid h-9 place-items-center rounded-md text-[12px] tabular-nums";
// A coorte fica fixa na rolagem horizontal; a sombra cobre o vão entre as células
const STICKY = "sticky left-0 z-10 bg-surface shadow-[4px_0_0_var(--surface)]";

/**
 * Uma só matiz, do fundo até a cor cheia: quanto mais forte, mais clientes seguiram ativos.
 * A faixa intermediária é pulada porque nela nenhum texto atinge contraste AA.
 */
function cellStyle(value: number) {
  const level = Math.min(1, Math.max(0, (value - 40) / 60));
  const strong = level >= 0.5;
  const strength = Math.round(strong ? 85 + (level - 0.5) * 30 : 12 + level * 66);
  return {
    background: `color-mix(in srgb, var(--heat) ${strength}%, var(--surface))`,
    color: strong ? "#ffffff" : "var(--ink)",
  };
}

export default function RetentionHeatmap({ rows }: { rows: CohortRow[] }) {
  if (!rows.some((row) => row.size > 0)) {
    return <EmptyState title="Ainda não há safras para comparar" hint="A retenção aparece quando houver clientes assinantes." />;
  }
  const columns = rows.reduce((widest, row) => Math.max(widest, row.retention.length), 0);

  return (
    <>
      <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Tabela de retenção por coorte">
        <table className="w-full min-w-[440px] table-fixed border-separate border-spacing-1 text-[12px] sm:min-w-[520px]">
          <caption className="sr-only">Percentual de cada safra que segue ativa em cada mês de vida (M0 é o mês de entrada)</caption>
          <thead className="text-ink-3">
            <tr>
              <th scope="col" className={`${STICKY} w-[68px] text-left font-normal`}>
                Coorte
              </th>
              <th scope="col" className="hidden w-11 text-right font-normal sm:table-cell">
                Novos
              </th>
              {Array.from({ length: columns }, (_, index) => (
                <th key={index} scope="col" className="font-normal">
                  M{index}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={row.cohort}>
                <th scope="row" className={`${STICKY} text-left text-[13px] font-normal text-ink-2`}>
                  {row.cohort}
                </th>
                <td className="hidden text-right text-[13px] tabular-nums text-ink-3 sm:table-cell">{row.size}</td>
                {Array.from({ length: columns }, (_, index) => {
                  const value = row.retention[index];
                  if (value === undefined) return <td key={index} />;
                  if (value === null) {
                    return (
                      <td key={index}>
                        <span className={`${CELL} bg-surface-2 text-ink-3`}>
                          <span aria-hidden="true">—</span>
                          <span className="sr-only">sem dados</span>
                        </span>
                      </td>
                    );
                  }
                  // A última célula de cada safra é o mês em curso, medido só até agora
                  const partial = index === row.retention.length - 1;
                  return (
                    <td key={index}>
                      <motion.span
                        className={`${CELL} ${partial ? "border border-dashed border-ink" : ""}`}
                        style={cellStyle(value)}
                        title={`${row.cohort}, mês ${index}: ${value}% seguem ativos${partial ? " (mês em curso, parcial)" : ""}`}
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: (rowIndex + index) * 0.028, type: "spring", stiffness: 340, damping: 24 }}
                        whileHover={{ scale: 1.1 }}
                      >
                        <span>
                          {Math.round(value)}%{partial && <span aria-hidden="true">*</span>}
                          {partial && <span className="sr-only"> (parcial)</span>}
                        </span>
                      </motion.span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-ink-3">* Borda tracejada: mês em curso, valor parcial.</p>
      <p className="mt-1 text-xs text-ink-3 sm:hidden">Deslize para ver os meses seguintes.</p>
    </>
  );
}
