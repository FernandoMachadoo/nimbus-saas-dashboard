import { motion } from "framer-motion";
import { formatCurrency } from "../../lib/format";
import type { AccountSlice } from "../../lib/types";
import EmptyState from "../ui/EmptyState";

export default function AccountBars({ accounts }: { accounts: AccountSlice[] }) {
  if (accounts.length === 0) return <EmptyState title="Nenhuma conta com receita ativa" hint="As maiores empresas aparecem aqui." />;
  const max = Math.max(...accounts.map((account) => account.mrr), 1);

  return (
    <ul className="flex h-full flex-col justify-between gap-3.5">
      {accounts.map((account, index) => (
        <li key={account.company}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate">{account.company}</span>
            <span className="shrink-0 font-medium tabular-nums">{formatCurrency(account.mrr)}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-surface-2">
            <motion.div
              className="h-full rounded-full"
              style={{ background: "var(--series-1)" }}
              initial={{ width: 0 }}
              animate={{ width: `${(account.mrr / max) * 100}%` }}
              transition={{ delay: index * 0.06, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
