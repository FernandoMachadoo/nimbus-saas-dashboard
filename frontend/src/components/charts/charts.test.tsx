import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AccountBars from "./AccountBars";
import ChartTooltip from "./ChartTooltip";
import MovementsChart from "./MovementsChart";
import PlanMix from "./PlanMix";
import RetentionHeatmap from "./RetentionHeatmap";
import RevenueChart from "./RevenueChart";

describe("PlanMix", () => {
  it.each([
    ["sem planos", []],
    ["com receita zerada", [{ plan: "pro" as const, customers: 0, revenue: 0 }]],
  ])("mostra estado vazio %s", (_, plans) => {
    render(<PlanMix plans={plans} />);
    expect(screen.getByText("Sem assinaturas ativas")).toBeInTheDocument();
    expect(screen.getByText("A divisão por plano aparece com a primeira assinatura.")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("resume participação, receita por cliente e plano líder", () => {
    render(
      <PlanMix
        plans={[
          { plan: "starter", customers: 5, revenue: 250 },
          { plan: "pro", customers: 5, revenue: 750 },
          { plan: "enterprise", customers: 0, revenue: 0 },
        ]}
      />,
    );
    expect(screen.getByRole("img")).toHaveAccessibleName("Starter: 25% da receita, Pro: 75% da receita, Enterprise: 0% da receita");
    expect(screen.getByText("Plano líder").nextElementSibling).toHaveTextContent("Pro");
    expect(screen.getByText("Receita por cliente").nextElementSibling).toHaveTextContent(/R\$\s100/);
    expect(screen.getByRole("img").children).toHaveLength(2);
  });
});

describe("estados vazios dos gráficos", () => {
  it("receita, movimentação, contas e retenção", () => {
    render(
      <>
        <RevenueChart data={[{ month: "jan", revenue: 0, subscriptions: 0 }]} />
        <MovementsChart data={[]} />
        <AccountBars accounts={[]} />
        <RetentionHeatmap rows={[{ cohort: "jan", size: 0, retention: [] }]} />
      </>,
    );
    for (const title of ["Ainda não há receita registrada", "Sem movimentação no período", "Nenhuma conta com receita ativa", "Ainda não há safras para comparar"]) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
  });
});

describe("gráficos com dados", () => {
  it("mapa de retenção marca mês parcial e sem dados", () => {
    render(
      <RetentionHeatmap
        rows={[
          { cohort: "jan/26", size: 10, retention: [100, null, 40] },
          { cohort: "fev/26", size: 4, retention: [100] },
        ]}
      />,
    );
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("sem dados")).toBeInTheDocument();
    expect(screen.getByTitle("jan/26, mês 2: 40% seguem ativos (mês em curso, parcial)")).toBeInTheDocument();
    expect(screen.getByTitle("jan/26, mês 0: 100% seguem ativos")).toBeInTheDocument();
  });

  it("lista as maiores contas", () => {
    render(<AccountBars accounts={[{ company: "Delta", mrr: 499, customers: 1 }]} />);
    expect(screen.getByRole("listitem")).toHaveTextContent(/Delta.*499/);
  });

  it("movimentação mostra a legenda", () => {
    render(<MovementsChart data={[{ month: "jan", new: 100, churned: 20, net: 80 }]} />);
    expect(screen.getByText("Novas assinaturas")).toBeInTheDocument();
    expect(screen.getByText("Cancelamentos")).toBeInTheDocument();
  });

  it("dica do gráfico mostra o valor absoluto e some quando inativa", () => {
    const props = { format: (value: number) => `v${value}`, names: { lost: "cancelamentos" }, label: "jan" };
    const view = render(<ChartTooltip {...props} active={false} />);
    expect(view.container).toBeEmptyDOMElement();
    view.rerender(<ChartTooltip {...props} active payload={[{ dataKey: "lost", value: -20 }]} />);
    expect(screen.getByText("v20")).toBeInTheDocument();
    expect(screen.getByText("cancelamentos")).toBeInTheDocument();
  });
});
