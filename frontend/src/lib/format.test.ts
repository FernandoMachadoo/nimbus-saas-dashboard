import { describe, expect, it, vi } from "vitest";
import { formatAxis, formatCurrency, formatDate, formatInteger, formatPercent, hueFor, initials, PLAN_LABELS, timeAgo } from "./format";

const plain = (value: string) => value.replace(/\s/g, " ");

describe("format", () => {
  it("formata moeda sem centavos", () => {
    expect(plain(formatCurrency(84250.4))).toBe("R$ 84.250");
  });

  it("formata o eixo compacto, sem prefixo e com espaços não separáveis", () => {
    const text = formatAxis(22500);
    expect(plain(text)).toBe("22,5 mil");
    expect(text).not.toContain(" ");
  });

  it("formata data, percentual e inteiro em pt-BR", () => {
    expect(formatDate("2025-06-15T12:00:00Z")).toBe("15 de jun. de 2025");
    expect(formatPercent(0.934)).toBe("0,93%");
    expect(formatInteger(1283.6)).toBe("1.284");
  });

  it.each([
    [-5 * 60_000, "há 5 minutos"],
    [-3 * 3_600_000, "há 3 horas"],
    [-2 * 86_400_000, "anteontem"],
    [10 * 86_400_000, "em 10 dias"],
  ])("descreve o tempo relativo (%i ms)", (offset, text) => {
    vi.useFakeTimers({ now: new Date("2026-06-15T12:00:00Z") });
    expect(timeAgo(new Date(Date.now() + offset).toISOString())).toBe(text);
  });

  it("extrai iniciais", () => {
    expect(initials("  maria clara souza ")).toBe("MS");
    expect(initials("Nimbus")).toBe("N");
    expect(initials("")).toBe("?");
  });

  it("gera matiz estável entre 0 e 359", () => {
    expect(hueFor("Delta Seguros")).toBe(hueFor("Delta Seguros"));
    expect(hueFor("Delta Seguros")).toBeGreaterThanOrEqual(0);
    expect(hueFor("Delta Seguros")).toBeLessThan(360);
    expect(hueFor("")).toBe(0);
  });

  it("rotula os planos", () => {
    expect(PLAN_LABELS).toEqual({ starter: "Starter", pro: "Pro", enterprise: "Enterprise" });
  });
});
