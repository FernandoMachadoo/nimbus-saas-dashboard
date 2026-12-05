import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mockApi } from "../test/api";
import { admin, meta, summary } from "../test/fixtures";
import { renderApp } from "../test/render";
import Dashboard from "./Dashboard";

const PARTS = ["revenue", "movements", "retention", "plans", "accounts", "activity"] as const;

const routes = (data: Partial<Record<(typeof PARTS)[number], unknown[]>> = {}) => ({
  "GET /api/meta": { body: meta() },
  "GET /api/auth/me": { body: admin },
  "GET /api/dashboard/summary": { body: summary },
  ...Object.fromEntries(PARTS.map((part) => [`GET /api/dashboard/${part}`, { body: data[part] ?? [] }])),
});

const filled = {
  revenue: [
    { month: "jan/26", revenue: 1000, subscriptions: 4 },
    { month: "fev/26", revenue: 1500, subscriptions: 6 },
  ],
  movements: [{ month: "fev/26", new: 600, churned: 100, net: 500 }],
  plans: [{ plan: "pro", customers: 6, revenue: 1500 }],
  accounts: [{ company: "Delta Seguros", mrr: 499, customers: 1 }],
  activity: [
    { type: "subscribed", at: "2026-06-01T12:00:00Z", user_id: 5, customer: "Bia Souza", company: null, plan: "pro", amount: 149 },
    { type: "canceled", at: "2026-06-02T12:00:00Z", user_id: 6, customer: "Caio Lima", company: null, plan: "starter", amount: 49 },
  ],
};

// O Blob do jsdom não implementa text()
const readText = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });

describe("Dashboard", () => {
  it("mostra o esqueleto e depois os estados vazios", async () => {
    mockApi(routes());
    renderApp(<Dashboard />);
    expect(screen.getByText("Carregando métricas")).toBeInTheDocument();
    for (const title of [
      "Ainda não há receita registrada",
      "Sem movimentação no período",
      "Sem assinaturas ativas",
      "Nenhuma conta com receita ativa",
      "Ainda não há safras para comparar",
      "Nenhuma atividade recente",
    ]) {
      expect(await screen.findByText(title)).toBeInTheDocument();
    }
  });

  it("mostra erro, desabilita a exportação e recupera ao repetir", async () => {
    const server = mockApi({ ...routes(), "GET /api/dashboard/revenue": { status: 500, body: { detail: "Falha no painel." } } });
    const { user } = renderApp(<Dashboard />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Falha no painel.");
    expect(screen.queryByText("Carregando métricas")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Exportar" })).toBeDisabled();
    server.routes["GET /api/dashboard/revenue"] = { body: [] };
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("Ainda não há receita registrada")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("troca o período do resumo e mantém o quadro em caso de falha", async () => {
    const server = mockApi(routes(filled));
    const { user } = renderApp(<Dashboard />);
    expect(await screen.findByText("Bia Souza")).toBeInTheDocument();
    expect(screen.getAllByText(/vs\. 30 dias anteriores/).length).toBeGreaterThan(0);
    await user.click(screen.getByRole("radio", { name: "90 dias" }));
    await waitFor(() => expect(screen.getAllByText(/vs\. 90 dias anteriores/).length).toBeGreaterThan(0));
    expect(server.calls.filter((call) => call.path.endsWith("summary")).at(-1)?.query.get("days")).toBe("90");
    server.routes["GET /api/dashboard/summary"] = { status: 500, body: { detail: "Resumo indisponível." } };
    await user.click(screen.getByRole("radio", { name: "7 dias" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Resumo indisponível.");
    expect(screen.getAllByText(/vs\. 90 dias anteriores/).length).toBeGreaterThan(0);
  });

  it("exporta o CSV da receita", async () => {
    mockApi(routes(filled));
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((value: Blob | MediaSource) => {
      blobs.push(value as Blob);
      return "blob:teste";
    });
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const { user } = renderApp(<Dashboard />);
    await screen.findByText("Bia Souza");
    await user.click(screen.getByRole("button", { name: "Exportar" }));
    expect(click).toHaveBeenCalledTimes(1);
    expect(await readText(blobs[0])).toContain("mes,receita,assinaturas\r\njan/26,1000,4\r\nfev/26,1500,6");
    expect(await screen.findByText("Relatório de receita exportado")).toBeInTheDocument();
  });
});
