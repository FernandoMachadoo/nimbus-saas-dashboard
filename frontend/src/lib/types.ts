export interface Meta {
  demo_mode: boolean;
  registration_open: boolean;
}

export type Role = "admin" | "member";
export type Plan = "starter" | "pro" | "enterprise";

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  is_active: boolean;
  company: string | null;
  created_at: string;
}

export interface UserRow extends User {
  plan: Plan | null;
  mrr: number;
}

export interface SubscriptionRecord {
  id: number;
  plan: Plan;
  status: "active" | "canceled";
  monthly_amount: number;
  started_at: string;
  canceled_at: string | null;
}

export interface UserDetail extends UserRow {
  lifetime_value: number;
  subscriptions: SubscriptionRecord[];
}

export interface UserPage {
  items: UserRow[];
  total: number;
  page: number;
  page_size: number;
}

export interface Kpi {
  value: number;
  change_pct: number | null;
  trend: number[];
}

export interface Summary {
  mrr: Kpi;
  active_customers: Kpi;
  new_signups: Kpi;
  churn_rate: Kpi;
}

export interface RevenuePoint {
  month: string;
  revenue: number;
  subscriptions: number;
}

export interface MovementPoint {
  month: string;
  new: number;
  churned: number;
  net: number;
}

export interface CohortRow {
  cohort: string;
  size: number;
  retention: (number | null)[];
}

export interface PlanSlice {
  plan: Plan;
  customers: number;
  revenue: number;
}

export interface AccountSlice {
  company: string;
  mrr: number;
  customers: number;
}

export interface ActivityEvent {
  type: "subscribed" | "canceled";
  at: string;
  user_id: number;
  customer: string;
  company: string | null;
  plan: Plan;
  amount: number;
}
