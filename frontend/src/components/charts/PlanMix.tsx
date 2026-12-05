import { motion } from "framer-motion";
import { formatCurrency, formatInteger, PLAN_LABELS } from "../../lib/format";
import type { Plan, PlanSlice } from "../../lib/types";
import EmptyState from "../ui/EmptyState";

const SERIES: Record<Plan, string> = { starter: "var(--series-1)", pro: "var(--series-2)", enterprise: "var(--series-3)" };

/** Barra segmentada: parte de um todo em poucas categorias, sem recorrer a pizza. */
export default function PlanMix({ plans }: { plans: PlanSlice[] }) {
  const revenue = plans.reduce((sum, plan) => sum + plan.revenue, 0);
  if (revenue <= 0) return <EmptyState title="Sem assinaturas ativas" hint="A divisão por plano aparece com a primeira assinatura." />;

  const customers = plans.reduce((sum, plan) => sum + plan.customers, 0);
  const share = (plan: PlanSlice) => Math.round((plan.revenue / revenue) * 100);
  const leader = plans.reduce((best, plan) => (plan.revenue > best.revenue ? plan : best), plans[0]);

  return (
    <>
      <div className="flex h-4 gap-0.5" role="img" aria-label={plans.map((plan) => `${PLAN_LABELS[plan.plan]}: ${share(plan)}% da receita`).join(", ")}>
        {plans
          .filter((plan) => plan.revenue > 0)
          .map((plan, index) => (
            <motion.div
              key={plan.plan}
              className="rounded"
              style={{ background: SERIES[plan.plan] }}
              initial={{ width: 0 }}
              animate={{ width: `${(plan.revenue / revenue) * 100}%` }}
              transition={{ delay: index * 0.08, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              title={`${PLAN_LABELS[plan.plan]}: ${formatCurrency(plan.revenue)}`}
            />
          ))}
      </div>

      <ul className="mt-5 divide-y divide-line">
        {plans.map((plan) => (
          <li key={plan.plan} className="flex items-center gap-2.5 py-2.5 text-sm">
            <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: SERIES[plan.plan] }} />
            <span className="min-w-0 flex-1">
              {PLAN_LABELS[plan.plan]} <span className="text-[13px] tabular-nums text-ink-3">{share(plan)}%</span>
              <span className="block text-[13px] text-ink-3">{formatInteger(plan.customers)} clientes</span>
            </span>
            <span className="text-right font-medium tabular-nums">{formatCurrency(plan.revenue)}</span>
          </li>
        ))}
      </ul>

      <dl className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-surface-2 p-3">
          <dt className="text-[13px] text-ink-3">Receita por cliente</dt>
          <dd className="mt-0.5 text-lg font-semibold tracking-tight">{formatCurrency(customers ? revenue / customers : 0)}</dd>
        </div>
        <div className="rounded-xl bg-surface-2 p-3">
          <dt className="text-[13px] text-ink-3">Plano líder</dt>
          <dd className="mt-0.5 text-lg font-semibold tracking-tight">{PLAN_LABELS[leader.plan]}</dd>
        </div>
      </dl>
    </>
  );
}
