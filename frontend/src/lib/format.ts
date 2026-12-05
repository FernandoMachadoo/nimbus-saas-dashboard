import type { Plan } from "./types";

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});
const compactNumber = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
const relative = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });

export const PLAN_LABELS: Record<Plan, string> = { starter: "Starter", pro: "Pro", enterprise: "Enterprise" };

export const formatCurrency = (value: number) => currency.format(value);
// Eixos sem "R$" (o cartão informa a unidade). Espaço não separável: "36 mil" não quebra em duas linhas
export const formatAxis = (value: number) => compactNumber.format(value).replace(/\s/g, "\u00a0");
export const formatDate = (value: string) => date.format(new Date(value));
export const formatPercent = (value: number) => `${value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
export const formatInteger = (value: number) => Math.round(value).toLocaleString("pt-BR");

export function timeAgo(value: string): string {
  const minutes = Math.round((new Date(value).getTime() - Date.now()) / 60000);
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, "hour");
  return relative.format(Math.round(hours / 24), "day");
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "?";
  return (first + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** Matiz estável por nome: a mesma pessoa mantém a mesma cor em toda a interface. */
export function hueFor(name: string): number {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return hash;
}
