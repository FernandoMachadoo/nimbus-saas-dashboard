// Dados de exemplo no formato dos schemas do contrato (src/lib/types.ts)
import type { Meta, Summary, User, UserDetail, UserPage, UserRow } from "../lib/types";

export const admin: User = {
  id: 1,
  name: "Ana Admin",
  email: "ana@nimbus.dev",
  role: "admin",
  is_active: true,
  company: "Nimbus",
  created_at: "2025-03-10T12:00:00Z",
};

export const member: User = { ...admin, id: 9, name: "Mauro Membro", email: "mauro@nimbus.dev", role: "member", company: null };

export const row = (id: number, name: string, extra: Partial<UserRow> = {}): UserRow => ({
  id,
  name,
  email: `cliente${id}@exemplo.com`,
  role: "member",
  is_active: true,
  company: `Empresa ${id}`,
  created_at: "2025-06-15T12:00:00Z",
  plan: "pro",
  mrr: 149,
  ...extra,
});

export const detail = (base: UserRow, extra: Partial<UserDetail> = {}): UserDetail => ({
  ...base,
  lifetime_value: 1490,
  subscriptions: [
    { id: 1, plan: "pro", status: "active", monthly_amount: 149, started_at: "2025-06-15T12:00:00Z", canceled_at: null },
    { id: 2, plan: "starter", status: "canceled", monthly_amount: 49, started_at: "2025-01-15T12:00:00Z", canceled_at: "2025-06-10T12:00:00Z" },
  ],
  ...extra,
});

export const page = (items: UserRow[], extra: Partial<UserPage> = {}): UserPage => ({
  items,
  total: items.length,
  page: 1,
  page_size: 12,
  ...extra,
});

export const meta = (extra: Partial<Meta> = {}): Meta => ({ demo_mode: false, registration_open: true, ...extra });

const kpi = (value: number, change_pct: number | null = 5) => ({ value, change_pct, trend: [1, 2, 3] });

export const summary: Summary = {
  mrr: kpi(84250, 18.4),
  active_customers: kpi(320),
  new_signups: kpi(12, null),
  churn_rate: kpi(0.93, -2),
};
