import { motion } from "framer-motion";
import { ArrowDownLeft, ArrowUpRight, Download, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AccountBars from "../components/charts/AccountBars";
import MovementsChart from "../components/charts/MovementsChart";
import PlanMix from "../components/charts/PlanMix";
import RetentionHeatmap from "../components/charts/RetentionHeatmap";
import RevenueChart from "../components/charts/RevenueChart";
import StatTile, { Delta } from "../components/StatTile";
import AnimatedNumber from "../components/ui/AnimatedNumber";
import Avatar from "../components/ui/Avatar";
import ChartCard, { DataTable } from "../components/ui/ChartCard";
import EmptyState from "../components/ui/EmptyState";
import Segmented from "../components/ui/Segmented";
import Skeleton from "../components/ui/Skeleton";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { formatCurrency, formatInteger, formatPercent, PLAN_LABELS, timeAgo } from "../lib/format";
import type { AccountSlice, ActivityEvent, CohortRow, MovementPoint, PlanSlice, RevenuePoint, Summary } from "../lib/types";

const PERIODS = [
  { value: 7, label: "7 dias", period: "7 dias" },
  { value: 30, label: "30 dias", period: "30 dias" },
  { value: 90, label: "90 dias", period: "90 dias" },
  { value: 365, label: "12 meses", period: "12 meses" },
];

interface Overview {
  revenue: RevenuePoint[];
  movements: MovementPoint[];
  retention: CohortRow[];
  plans: PlanSlice[];
  accounts: AccountSlice[];
  activity: ActivityEvent[];
}

const reveal = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] } },
};
const stagger = { show: { transition: { staggerChildren: 0.07 } } };

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  return hour < 18 ? "Boa tarde" : "Boa noite";
}

function downloadCsv(revenue: RevenuePoint[]) {
  const lines = ["mes,receita,assinaturas", ...revenue.map((point) => `${point.month},${point.revenue},${point.subscriptions}`)];
  // BOM e CRLF para o Excel reconhecer o UTF-8
  const url = URL.createObjectURL(new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "nimbus-receita.csv";
  link.click();
  URL.revokeObjectURL(url);
}

// As séries mensais terminam no mês em curso, medido só até agora
const monthLabel = (month: string, index: number, total: number) => (index === total - 1 ? `${month} (parcial)` : month);

function DashboardSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-3" role="status">
      <span className="sr-only">Carregando métricas</span>
      <Skeleton className="h-[392px] lg:col-span-2" />
      <div className="grid gap-4">
        <Skeleton className="h-[120px]" />
        <Skeleton className="h-[120px]" />
        <Skeleton className="h-[120px]" />
      </div>
      <Skeleton className="h-80 lg:col-span-2" />
      <Skeleton className="h-80" />
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const notify = useToast();
  const [days, setDays] = useState(30);
  // O resumo guarda a que período pertence: o rótulo nunca descreve números de outro filtro
  const [summary, setSummary] = useState<{ days: number; data: Summary } | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [summaryError, setSummaryError] = useState("");
  const [overviewError, setOverviewError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const get = <T,>(path: string) => api<T>(path, { signal: controller.signal });
    setOverviewError("");
    Promise.all([
      get<RevenuePoint[]>("/api/dashboard/revenue"),
      get<MovementPoint[]>("/api/dashboard/movements"),
      get<CohortRow[]>("/api/dashboard/retention"),
      get<PlanSlice[]>("/api/dashboard/plans"),
      get<AccountSlice[]>("/api/dashboard/accounts"),
      get<ActivityEvent[]>("/api/dashboard/activity?limit=9"),
    ])
      .then(([revenue, movements, retention, plans, accounts, activity]) =>
        setOverview({ revenue, movements, retention, plans, accounts, activity }),
      )
      .catch((err: Error) => {
        if (!controller.signal.aborted) setOverviewError(err.message);
      });
    return () => controller.abort();
  }, [attempt]);

  // Ao trocar o período o painel mantém o quadro anterior esmaecido, sem piscar
  useEffect(() => {
    const controller = new AbortController();
    setSummaryError("");
    api<Summary>(`/api/dashboard/summary?days=${days}`, { signal: controller.signal })
      .then((data) => setSummary({ days, data }))
      .catch((err: Error) => {
        if (!controller.signal.aborted) setSummaryError(err.message);
      });
    return () => controller.abort();
  }, [days, attempt]);

  const error = summaryError || overviewError;
  const refreshing = summary !== null && summary.days !== days && !summaryError;
  const period = PERIODS.find((option) => option.value === summary?.days)?.period ?? "";

  function exportReport() {
    if (!overview) return;
    downloadCsv(overview.revenue);
    notify("Relatório de receita exportado");
  }

  return (
    <>
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3 sm:mb-6 sm:gap-4">
        <div>
          <p className="text-sm text-ink-3">
            {greeting()}, {user?.name.split(" ")[0]}
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">Visão geral</h1>
        </div>
        <div className="flex w-full max-w-full flex-nowrap items-end justify-between gap-2 sm:w-auto">
          <div className="min-w-0 max-w-full">
            <p className="mb-1 hidden text-xs text-ink-3 sm:block" aria-hidden="true">
              Período dos indicadores
            </p>
            <Segmented label="Período dos indicadores" options={PERIODS} value={days} onChange={setDays} />
          </div>
          <button className="btn-secondary shrink-0 !px-3 !py-2 sm:!px-4" onClick={exportReport} disabled={!overview}>
            <Download size={15} className="my-0.5 sm:my-0" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Exportar</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="card mb-4 flex flex-wrap items-center justify-between gap-3 p-4 text-sm" role="alert">
          <span>{error}</span>
          <button className="btn-secondary !py-1.5" onClick={() => setAttempt((current) => current + 1)}>
            <RefreshCw size={14} />
            Tentar novamente
          </button>
        </div>
      )}

      {!summary || !overview ? (
        !error && <DashboardSkeleton />
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-1 gap-4 lg:grid-cols-3 [&>*]:min-w-0">
          <motion.div variants={reveal} className="lg:col-span-2">
            <ChartCard
              className="h-full"
              title="Receita recorrente mensal"
              header={
                <div className={`transition-opacity duration-200 ${refreshing ? "opacity-50" : ""}`}>
                  <h2 className="text-sm font-medium text-ink-2">Receita recorrente mensal</h2>
                  <AnimatedNumber value={summary.data.mrr.value} format={formatCurrency} className="mt-2 block text-4xl font-semibold tracking-tight sm:text-5xl" />
                  <div className="mt-2">
                    <Delta change={summary.data.mrr.change_pct} period={period} />
                  </div>
                  <p className="mt-2 text-xs text-ink-3">Gráfico: últimos 12 meses, em R$; o mês atual é parcial.</p>
                </div>
              }
              chart={<RevenueChart data={overview.revenue} />}
              table={
                <DataTable
                  headers={["Mês", "Receita", "Assinaturas"]}
                  rows={overview.revenue.map((point, index) => [monthLabel(point.month, index, overview.revenue.length), formatCurrency(point.revenue), point.subscriptions])}
                />
              }
            />
          </motion.div>

          <motion.div variants={reveal} className={`grid gap-4 transition-opacity duration-200 ${refreshing ? "opacity-50" : ""}`}>
            <StatTile label="Clientes ativos" kpi={summary.data.active_customers} format={formatInteger} period={period} />
            <StatTile label="Novos cadastros" kpi={summary.data.new_signups} format={formatInteger} period={period} />
            <StatTile label="Churn" kpi={summary.data.churn_rate} format={formatPercent} period={period} lowerIsBetter />
          </motion.div>

          <motion.div variants={reveal} className="lg:col-span-2">
            <ChartCard
              className="h-full"
              title="Movimentação de receita"
              subtitle="Ganhos e perdas em R$ nos últimos 12 meses; o mês atual é parcial"
              chart={<MovementsChart data={overview.movements} />}
              table={
                <DataTable
                  headers={["Mês", "Novas", "Cancelamentos", "Saldo"]}
                  rows={overview.movements.map((point, index) => [monthLabel(point.month, index, overview.movements.length), formatCurrency(point.new), formatCurrency(point.churned), formatCurrency(point.net)])}
                />
              }
            />
          </motion.div>

          <motion.div variants={reveal}>
            <ChartCard
              className="h-full"
              title="Receita por plano"
              chart={<PlanMix plans={overview.plans} />}
              table={
                <DataTable
                  headers={["Plano", "Clientes", "Receita"]}
                  rows={overview.plans.map((plan) => [PLAN_LABELS[plan.plan], plan.customers, formatCurrency(plan.revenue)])}
                />
              }
            />
          </motion.div>

          <motion.section variants={reveal} className="card p-5 lg:col-span-2">
            <h2 className="text-sm font-medium">Retenção por coorte</h2>
            <p className="mb-4 mt-0.5 text-[13px] text-ink-3">Parcela de cada safra de clientes que segue ativa, mês a mês</p>
            <RetentionHeatmap rows={overview.retention} />
          </motion.section>

          <motion.div variants={reveal}>
            <ChartCard
              className="h-full"
              title="Maiores contas"
              subtitle="Por receita recorrente"
              chart={<AccountBars accounts={overview.accounts} />}
              table={
                <DataTable
                  headers={["Empresa", "Assinaturas", "MRR"]}
                  rows={overview.accounts.map((account) => [account.company, account.customers, formatCurrency(account.mrr)])}
                />
              }
            />
          </motion.div>

          <motion.section variants={reveal} className="card p-5 lg:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-medium">Atividade recente</h2>
              <Link to="/app/clientes" className="text-[13px] font-medium text-brand-ink hover:underline">
                Ver todos os clientes
              </Link>
            </div>
            {overview.activity.length === 0 && <EmptyState className="mt-3" title="Nenhuma atividade recente" hint="Assinaturas e cancelamentos aparecem aqui." />}
            <ul className="mt-3 grid gap-x-8 md:grid-cols-3">
              {overview.activity.map((event) => (
                <li key={`${event.type}-${event.user_id}-${event.at}`} className="min-w-0 border-b border-line last:border-0 md:[&:nth-last-child(-n+3)]:border-0">
                  <Link to={`/app/clientes?id=${event.user_id}`} className="group flex items-center gap-3 py-2.5">
                    <span className="relative">
                      <Avatar name={event.customer} size="md" />
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full ring-2 ring-surface ${
                          event.type === "subscribed" ? "bg-good" : "bg-bad"
                        } text-white dark:text-[#0b1020]`}
                      >
                        {event.type === "subscribed" ? <ArrowUpRight size={10} strokeWidth={3} /> : <ArrowDownLeft size={10} strokeWidth={3} />}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-sm font-medium group-hover:text-brand-ink sm:truncate">{event.customer}</span>
                      <span className="block text-[13px] text-ink-3 sm:truncate">
                        {event.type === "subscribed" ? "Assinou" : "Cancelou"} {PLAN_LABELS[event.plan]} · {timeAgo(event.at)}
                      </span>
                    </span>
                    <span className={`text-sm font-medium tabular-nums ${event.type === "subscribed" ? "text-good" : "text-bad"}`}>
                      {event.type === "subscribed" ? "+" : "−"}
                      {formatCurrency(event.amount)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </motion.section>
        </motion.div>
      )}
    </>
  );
}
