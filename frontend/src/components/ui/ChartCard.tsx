import { AnimatePresence, motion } from "framer-motion";
import { BarChart3, Table2 } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import EmptyState from "./EmptyState";

interface Props {
  title: string;
  subtitle?: string;
  /** Substitui o título e o subtítulo padrão */
  header?: ReactNode;
  chart: ReactNode;
  table: ReactNode;
  className?: string;
}

/** Todo gráfico tem uma tabela equivalente: nenhum valor depende só de cor ou de passar o mouse. */
export default function ChartCard({ title, subtitle, header, chart, table, className = "" }: Props) {
  const [showTable, setShowTable] = useState(false);

  return (
    <section className={`card flex flex-col p-5 ${className}`}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {header ?? (
            <>
              <h2 className="text-sm font-medium">{title}</h2>
              {subtitle && <p className="mt-0.5 text-[13px] text-ink-3">{subtitle}</p>}
            </>
          )}
        </div>
        <button
          type="button"
          className="btn-ghost shrink-0 !p-2"
          aria-label={showTable ? `Ver gráfico de ${title}` : `Ver tabela de ${title}`}
          title={showTable ? "Ver gráfico" : "Ver tabela"}
          onClick={() => setShowTable((current) => !current)}
        >
          {showTable ? <BarChart3 size={15} /> : <Table2 size={15} />}
        </button>
      </header>
      <div className="mt-4 min-h-0 flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={showTable ? "table" : "chart"}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="h-full"
          >
            {showTable ? (
              <div className="max-h-72 overflow-auto" tabIndex={0} role="region" aria-label={`Tabela de ${title}`}>
                {table}
              </div>
            ) : (
              chart
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}

interface DataTableProps {
  headers: string[];
  rows: (string | number)[][];
}

export function DataTable({ headers, rows }: DataTableProps) {
  if (rows.length === 0) return <EmptyState title="Sem dados para exibir" />;
  return (
    <table className="w-full text-left text-[13px]">
      <thead className="sticky top-0 bg-surface text-ink-3">
        <tr>
          {headers.map((header, index) => (
            <th key={header} scope="col" className={`py-1.5 font-medium ${index > 0 ? "pl-3 text-right" : ""}`}>
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((row) => (
          <tr key={String(row[0])}>
            {row.map((cell, index) =>
              index === 0 ? (
                <th key={index} scope="row" className="py-1.5 font-normal">
                  {cell}
                </th>
              ) : (
                <td key={index} className="py-1.5 pl-3 text-right tabular-nums text-ink-2">
                  {cell}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
