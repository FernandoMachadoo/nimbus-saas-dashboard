import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, ChevronDown, RefreshCw, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import Avatar from "../components/ui/Avatar";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import Drawer from "../components/ui/Drawer";
import Segmented from "../components/ui/Segmented";
import Skeleton from "../components/ui/Skeleton";
import { useAuth } from "../context/AuthContext";
import { useMeta } from "../context/MetaContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { formatCurrency, formatDate, PLAN_LABELS } from "../lib/format";
import type { Plan, Role, UserDetail, UserPage, UserRow } from "../lib/types";

const PAGE_SIZE = 12;
const DEMO_NOTE_ID = "demo-readonly-note";
const CHECKING_NOTE_ID = "permission-check-note";
const SELF_NOTE_ID = "own-account-note";

type PlanFilter = Plan | "all";
type StateFilter = "all" | "active" | "inactive";

const PLAN_OPTIONS: { value: PlanFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "starter", label: "Starter" },
  { value: "pro", label: "Pro" },
  { value: "enterprise", label: "Enterprise" },
];
const STATE_OPTIONS: { value: StateFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "active", label: "Ativos" },
  { value: "inactive", label: "Inativos" },
];

function StatusBadge({ active }: { active: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-2">
      <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-good" : "bg-ink-3"}`} />
      {active ? "Ativo" : "Inativo"}
    </span>
  );
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="px-5 py-10 text-center">
      <p className="text-sm text-bad" role="alert">
        {message}
      </p>
      <button type="button" className="btn-secondary mt-4 !py-1.5" onClick={onRetry}>
        <RefreshCw size={14} />
        Tentar novamente
      </button>
    </div>
  );
}

function PlanBadge({ plan }: { plan: Plan | null }) {
  if (!plan) return <span className="text-ink-3">—</span>;
  return <span className="rounded-md bg-surface-2 px-2 py-0.5 text-xs font-medium text-ink-2">{PLAN_LABELS[plan]}</span>;
}

interface PanelProps {
  id: number;
  onChanged: () => void;
  onRemove: (user: UserDetail) => void;
  deleting: boolean;
}

function CustomerPanel({ id, onChanged, onRemove, deleting }: PanelProps) {
  const { user: currentUser } = useAuth();
  const notify = useToast();
  const { demoMode, checking } = useMeta();
  const [customer, setCustomer] = useState<UserDetail | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const isSelf = currentUser?.id === id;
  const [announcement, setAnnouncement] = useState("");
  const pending = !customer && !error;
  const locked = demoMode || checking || saving || deleting;
  // aria-disabled em vez de disabled: o controle segue focável e a explicação é anunciada no teclado
  const lockedBy = demoMode ? DEMO_NOTE_ID : checking ? CHECKING_NOTE_ID : undefined;

  // O painel é remontado a cada cliente (key), e o cancelamento descarta respostas atrasadas
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    api<UserDetail>(`/api/users/${id}`, { signal: controller.signal })
      .then(setCustomer)
      .catch((err: Error) => {
        if (controller.signal.aborted) return;
        setCustomer(null);
        setError(err.message);
      });
    return () => controller.abort();
  }, [id, version]);

  // A região viva nasce vazia e só então recebe o texto, para o leitor de tela perceber a mudança
  useEffect(() => {
    setAnnouncement(pending ? "Carregando cliente" : "");
  }, [pending]);

  const reload = () => setVersion((current) => current + 1);

  // Mesma posição da região em todos os estados: o React a preserva entre carga e conteúdo
  const frame = (content: ReactNode) => (
    <>
      <p className="sr-only" role="status">
        {announcement}
      </p>
      {content}
    </>
  );

  async function patch(body: Partial<Pick<UserRow, "role" | "is_active">>, message: string) {
    if (locked || isSelf) return;
    setSaving(true);
    try {
      await api(`/api/users/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      notify(message);
      reload();
      onChanged();
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  if (error) return frame(<LoadError message={error} onRetry={reload} />);

  if (!customer) {
    return frame(
      <div className="space-y-3 p-5">
        <Skeleton className="h-14 w-14 !rounded-full" />
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-24" />
        <Skeleton className="h-40" />
      </div>,
    );
  }

  const facts = [
    ["MRR", formatCurrency(customer.mrr)],
    ["Receita total", formatCurrency(customer.lifetime_value)],
  ];

  const activePlan = customer.subscriptions.find((subscription) => subscription.status === "active")?.plan ?? null;

  return frame(
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex min-h-full flex-col p-5">
      <div className="flex items-center gap-3.5">
        <Avatar name={customer.name} size="lg" />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold tracking-tight">{customer.name}</p>
          <p className="truncate text-sm text-ink-3">{customer.email}</p>
          <div className="mt-1.5 flex items-center gap-2">
            <StatusBadge active={customer.is_active} />
            {activePlan && <PlanBadge plan={activePlan} />}
          </div>
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-3">
        {facts.map(([label, value]) => (
          <div key={label} className="rounded-xl bg-surface-2 p-3">
            <dt className="text-[13px] text-ink-3">{label}</dt>
            <dd className="mt-0.5 text-lg font-semibold tracking-tight">{value}</dd>
          </div>
        ))}
      </dl>

      <dl className="mt-4 divide-y divide-line text-sm">
        <div className="flex justify-between gap-4 py-2.5">
          <dt className="text-ink-3">Empresa</dt>
          <dd className="min-w-0 truncate">{customer.company ?? "—"}</dd>
        </div>
        <div className="flex justify-between gap-4 py-2.5">
          <dt className="text-ink-3">Cliente desde</dt>
          <dd>{formatDate(customer.created_at)}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-2">
          <dt className="text-ink-3">Perfil</dt>
          <dd className="relative flex items-center">
            <select
              className="peer appearance-none rounded-lg border border-line-strong bg-surface py-1 pl-2 pr-8 text-sm aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
              aria-label="Perfil de acesso"
              value={customer.role}
              aria-disabled={isSelf || locked}
              aria-describedby={isSelf ? SELF_NOTE_ID : lockedBy}
              onChange={(event) => patch({ role: event.target.value as Role }, "Perfil atualizado")}
            >
              <option value="member">Membro</option>
              <option value="admin">Admin</option>
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 text-ink-3 peer-aria-disabled:opacity-60" aria-hidden="true" />
          </dd>
        </div>
      </dl>

      {demoMode && (
        <p id={DEMO_NOTE_ID} className="mt-3 rounded-xl bg-surface-2 p-3 text-[13px] text-ink-2">
          Demonstração somente leitura: alterar perfil, desativar e excluir contas está desabilitado.
        </p>
      )}

      {checking && !demoMode && (
        <p id={CHECKING_NOTE_ID} className="mt-3 text-[13px] text-ink-3" role="status">
          Verificando permissões… as ações ficam disponíveis em instantes.
        </p>
      )}
      {isSelf && (
        <p id={SELF_NOTE_ID} className="mt-3 text-[13px] text-ink-3">
          Esta é a sua conta: o próprio perfil de acesso não pode ser alterado.
        </p>
      )}

      <div className={isSelf ? "" : "mb-7"}>
      <h3 className="mb-3 mt-6 text-[13px] font-medium text-ink-2">Histórico de assinaturas</h3>
      {customer.subscriptions.length === 0 && <p className="text-sm text-ink-3">Nenhuma assinatura registrada.</p>}
      <ol className="relative space-y-4 border-l border-line pl-4">
        {customer.subscriptions.map((subscription) => (
          <li key={subscription.id} className="relative text-sm">
            <span
              className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-surface ${subscription.status === "active" ? "bg-good" : "bg-ink-3"}`}
            />
            <p className="font-medium">
              {PLAN_LABELS[subscription.plan]} · {formatCurrency(subscription.monthly_amount)}/mês
            </p>
            <p className="text-[13px] text-ink-3">
              Desde {formatDate(subscription.started_at)}
              {subscription.canceled_at && `, cancelada em ${formatDate(subscription.canceled_at)}`}
            </p>
          </li>
        ))}
      </ol>
      </div>

      {!isSelf && (
        <div className="mt-auto flex gap-2 border-t border-line pt-4">
          <button
            type="button"
            className="btn-secondary flex-1"
            aria-disabled={locked}
            aria-describedby={lockedBy}
            onClick={() => patch({ is_active: !customer.is_active }, customer.is_active ? "Conta desativada" : "Conta reativada")}
          >
            {customer.is_active ? "Desativar conta" : "Reativar conta"}
          </button>
          <button
            type="button"
            className="btn-secondary !px-3 text-bad"
            aria-label={deleting ? "Excluindo cliente…" : "Excluir cliente"}
            aria-describedby={lockedBy}
            aria-disabled={locked}
            aria-busy={deleting}
            onClick={() => !locked && onRemove(customer)}
          >
            {deleting ? <RefreshCw size={16} className="animate-spin" /> : <Trash2 size={16} />}
          </button>
        </div>
      )}
    </motion.div>,
  );
}

export default function Customers() {
  const notify = useToast();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<UserPage | null>(null);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [plan, setPlan] = useState<PlanFilter>("all");
  const [state, setState] = useState<StateFilter>("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [removing, setRemoving] = useState<UserDetail | null>(null);

  const [deletingIds, setDeletingIds] = useState<number[]>([]);

  const selectedId = Number(params.get("id")) || null;
  const openId = useRef(selectedId);
  openId.current = selectedId;
  const focusContent = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Depois de uma exclusão a linha que abriu o painel some da lista: o foco passa ao conteúdo
  useEffect(() => {
    if (!focusContent.current) return;
    focusContent.current = false;
    // Só resgata o foco perdido: se o usuário já o levou a outro lugar, ele fica onde está
    if (document.activeElement && document.activeElement !== document.body) return;
    document.getElementById("conteudo")?.focus({ preventScroll: true });
  }, [data]);

  // Espera a digitação parar antes de consultar a API
  useEffect(() => {
    const next = search.trim();
    if (next === term) return undefined;
    const timer = setTimeout(() => {
      setTerm(next);
      setPage(1);
    }, 260);
    return () => clearTimeout(timer);
  }, [search, term]);

  // Cada nova consulta cancela a anterior: resposta lenta não sobrescreve o filtro atual
  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
    if (term) query.set("search", term);
    if (plan !== "all") query.set("plan", plan);
    if (state !== "all") query.set("state", state);

    setLoading(true);
    setError("");
    api<UserPage>(`/api/users?${query}`, { signal: controller.signal })
      .then((result) => {
        const lastPage = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
        // A página deixou de existir (ex.: excluiu o último item dela)
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setData(result);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (controller.signal.aborted) return;
        setData(null);
        setError(err.message);
        setLoading(false);
      });
    return () => controller.abort();
  }, [page, term, plan, state, version]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  const openCustomer = (id: number) => setParams({ id: String(id) });
  const closeCustomer = useCallback(() => setParams({}), [setParams]);

  async function confirmRemoval() {
    if (!removing) return;
    const { id, name } = removing;
    setRemoving(null);
    setDeletingIds((current) => [...current, id]);
    try {
      await api(`/api/users/${id}`, { method: "DELETE" });
      // Quem saiu da página com a exclusão pendente não é trazido de volta
      if (mounted.current && openId.current === id) {
        focusContent.current = true;
        closeCustomer();
      }
      notify(`${name} foi excluído`);
      reload();
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setDeletingIds((current) => current.filter((item) => item !== id));
    }
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const number = (value: number) => value.toLocaleString("pt-BR");
  const count = data ? `${number(data.total)} contas` : "";
  const range = data?.total ? `${number((page - 1) * PAGE_SIZE + 1)}–${number(Math.min(page * PAGE_SIZE, data.total))} de ${number(data.total)}` : "0 de 0";
  // Vazio durante a consulta: o resultado é anunciado de novo mesmo quando o texto se repete
  let announcement = "";
  if (loading && !data) announcement = "Carregando clientes";
  else if (!loading && data) announcement = data.items.length === 0 ? "Nenhum cliente encontrado." : `${count}. Página ${page} de ${totalPages}.`;

  return (
    <>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Clientes</h1>
          <p className="mt-0.5 text-sm text-ink-3">{data ? count : error ? "Lista indisponível" : "Carregando…"}</p>
        </div>
      </header>

      <p className="sr-only" role="status">
        {announcement}
      </p>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative w-full sm:w-72">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
          <input
            className="input !py-2 pl-10"
            placeholder="Nome, e-mail ou empresa"
            aria-label="Buscar clientes"
            maxLength={100}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <div className="flex max-w-full flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-xs text-ink-3" aria-hidden="true">
            Plano
          </span>
          <Segmented
            label="Filtrar por plano"
            options={PLAN_OPTIONS}
            value={plan}
            onChange={(value) => {
              setPlan(value);
              setPage(1);
            }}
          />
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-xs text-ink-3" aria-hidden="true">
            Status
          </span>
          <Segmented
            label="Filtrar por status"
            options={STATE_OPTIONS}
            value={state}
            onChange={(value) => {
              setState(value);
              setPage(1);
            }}
          />
        </div>
      </div>

      <div className="card overflow-hidden" aria-busy={loading}>
        <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Lista de clientes">
          <table className={`w-full text-left text-sm transition-opacity duration-200 md:min-w-[760px] ${loading && data ? "opacity-50" : ""}`}>
            <thead className="border-b border-line bg-surface-2 text-[13px] text-ink-3">
              <tr>
                <th scope="col" className="px-3 py-3 font-medium md:px-5">Cliente</th>
                <th scope="col" className="hidden px-5 py-3 font-medium md:table-cell">Empresa</th>
                <th scope="col" className="hidden px-5 py-3 font-medium md:table-cell">Plano</th>
                <th scope="col" className="hidden px-5 py-3 text-right font-medium md:table-cell">MRR</th>
                <th scope="col" className="hidden px-5 py-3 font-medium md:table-cell">Status</th>
                <th scope="col" className="hidden px-5 py-3 font-medium md:table-cell">Desde</th>
                <th scope="col" className="px-3 py-3 md:hidden">
                  <span className="sr-only">Resumo</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {!data &&
                !error &&
                Array.from({ length: 8 }, (_, index) => (
                  <tr key={index}>
                    <td colSpan={6} className="px-5 py-3">
                      <Skeleton className="h-8" />
                    </td>
                  </tr>
                ))}
              {data?.items.map((customer, index) => (
                <motion.tr
                  key={customer.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.018, duration: 0.25 }}
                  onClick={(event) => {
                    // Foca o botão da linha para o foco voltar a ela quando o painel fechar
                    event.currentTarget.querySelector("button")?.focus({ preventScroll: true });
                    openCustomer(customer.id);
                  }}
                  className="cursor-pointer transition-colors hover:bg-surface-2"
                >
                  {/* max-w-0 no celular: a coluna do cliente fica com a sobra e trunca em vez de alargar a tabela */}
                  <td className="w-full max-w-0 py-3 pl-3 pr-2 md:w-auto md:max-w-none md:px-5 md:py-2.5">
                    <div className="flex items-center gap-3">
                      <span className="hidden min-[360px]:block">
                        <Avatar name={customer.name} />
                      </span>
                      <div className="min-w-0">
                        <button
                          type="button"
                          className="block max-w-full truncate text-left font-medium md:max-w-[220px]"
                          onClick={(event) => {
                            event.stopPropagation();
                            openCustomer(customer.id);
                          }}
                        >
                          {customer.name}
                        </button>
                        <p className="hidden max-w-[220px] truncate text-[13px] text-ink-3 md:block">{customer.email}</p>
                        <p className="truncate text-[13px] text-ink-3 md:hidden">{customer.company ?? "—"}</p>
                      </div>
                    </div>
                  </td>
                  <td className="hidden px-5 py-2.5 text-ink-2 md:table-cell">{customer.company ?? "—"}</td>
                  <td className="hidden px-5 py-2.5 md:table-cell">
                    <PlanBadge plan={customer.plan} />
                  </td>
                  <td className="hidden px-5 py-2.5 text-right tabular-nums md:table-cell">{customer.mrr ? formatCurrency(customer.mrr) : "—"}</td>
                  <td className="hidden px-5 py-2.5 md:table-cell">
                    <StatusBadge active={customer.is_active} />
                  </td>
                  <td className="hidden whitespace-nowrap px-5 py-2.5 text-[13px] tabular-nums text-ink-3 md:table-cell">{formatDate(customer.created_at)}</td>
                  <td className="whitespace-nowrap py-3 pr-3 text-right md:hidden">
                    <p className="font-medium tabular-nums">{customer.mrr ? formatCurrency(customer.mrr) : "—"}</p>
                    <div className="mt-0.5 flex items-center justify-end gap-1.5">
                      <PlanBadge plan={customer.plan} />
                      <StatusBadge active={customer.is_active} />
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
        {error && <LoadError message={error} onRetry={reload} />}
        {data?.items.length === 0 && (
          <div className="px-6 py-14 text-center">
            <p className="font-medium">Nenhum cliente encontrado</p>
            <p className="mt-1 text-sm text-ink-3">Ajuste a busca ou os filtros para ver mais resultados.</p>
          </div>
        )}
      </div>

      {data && (
        <footer className="mt-4 flex items-center justify-between gap-3 text-sm text-ink-3">
          <span className="tabular-nums">
            {range} · página {page} de {totalPages}
          </span>
          <div className="flex gap-2">
            {/* aria-disabled: no limite da paginação o botão focado continua com o foco */}
            <button type="button" className="btn-secondary !px-3 !py-2" aria-label="Página anterior" aria-disabled={page <= 1} onClick={() => page > 1 && setPage(page - 1)}>
              <ArrowLeft size={15} />
            </button>
            <button type="button" className="btn-secondary !px-3 !py-2" aria-label="Próxima página" aria-disabled={page >= totalPages} onClick={() => page < totalPages && setPage(page + 1)}>
              <ArrowRight size={15} />
            </button>
          </div>
        </footer>
      )}

      <Drawer open={selectedId !== null} title="Detalhes do cliente" onClose={closeCustomer}>
        {selectedId !== null && <CustomerPanel key={selectedId} id={selectedId} onChanged={reload} onRemove={setRemoving} deleting={deletingIds.includes(selectedId)} />}
      </Drawer>

      <ConfirmDialog
        open={removing !== null}
        title={`Excluir ${removing?.name ?? ""}?`}
        description="O cliente e todo o histórico de assinaturas serão apagados. Essa ação não pode ser desfeita."
        confirmLabel="Excluir"
        onConfirm={confirmRemoval}
        onCancel={() => setRemoving(null)}
      />
    </>
  );
}
