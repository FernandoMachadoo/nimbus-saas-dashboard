import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Delta } from "../StatTile";
import ChartCard, { DataTable } from "./ChartCard";
import ConfirmDialog from "./ConfirmDialog";
import Drawer from "./Drawer";
import Sparkline from "./Sparkline";

describe("ConfirmDialog", () => {
  const props = { title: "Excluir Bia?", description: "Não pode ser desfeita.", confirmLabel: "Excluir" };

  it("é um alertdialog descrito, com foco inicial em Cancelar", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(<ConfirmDialog {...props} open onConfirm={onConfirm} onCancel={onCancel} />);
    expect(screen.getByRole("alertdialog", { name: "Excluir Bia?" })).toHaveAccessibleDescription("Não pode ser desfeita.");
    expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Excluir" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await user.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("ignora o confirmar durante a animação de saída", async () => {
    const onConfirm = vi.fn();
    const view = render(<ConfirmDialog {...props} open onConfirm={onConfirm} onCancel={() => {}} />);
    view.rerender(<ConfirmDialog {...props} open={false} onConfirm={onConfirm} onCancel={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    expect(onConfirm).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });
});

describe("Drawer", () => {
  it("fecha pelo botão e não renderiza fechado", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    const view = render(
      <Drawer open title="Detalhes" onClose={onClose}>
        conteúdo
      </Drawer>,
    );
    expect(screen.getByRole("dialog", { name: "Detalhes" })).toHaveTextContent("conteúdo");
    await user.click(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    view.rerender(
      <Drawer open={false} title="Detalhes" onClose={onClose}>
        conteúdo
      </Drawer>,
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("ChartCard", () => {
  it("alterna entre gráfico e tabela", async () => {
    const user = userEvent.setup();
    render(<ChartCard title="Receita" chart={<p>gráfico</p>} table={<DataTable headers={["Mês", "Valor"]} rows={[["jan", 10]]} />} />);
    expect(screen.getByText("gráfico")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ver tabela de Receita" }));
    expect(await screen.findByRole("rowheader", { name: "jan" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ver gráfico de Receita" })).toBeInTheDocument();
  });

  it("tabela sem linhas mostra estado vazio", () => {
    render(<DataTable headers={["Mês"]} rows={[]} />);
    expect(screen.getByText("Sem dados para exibir")).toBeInTheDocument();
  });
});

describe("indicadores", () => {
  it.each([
    [5, false, "text-good"],
    [-5, false, "text-bad"],
    [5, true, "text-bad"],
    [-5, true, "text-good"],
  ])("Delta %i (menor é melhor: %s) usa %s", (change, lowerIsBetter, tone) => {
    render(<Delta change={change} period="30 dias" lowerIsBetter={lowerIsBetter} />);
    expect(screen.getByText("5%")).toHaveClass(tone);
  });

  it.each([
    [38, "alta de 38% vs. 30 dias anteriores"],
    [-38, "queda de 38% vs. 30 dias anteriores"],
    [0, "variação de 0% vs. 30 dias anteriores"],
  ])("Delta %i diz a direção em texto", (change, text) => {
    const { container } = render(<Delta change={change} period="30 dias" />);
    expect(container).toHaveTextContent(text);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("Delta sem período anterior", () => {
    render(<Delta change={null} period="30 dias" />);
    expect(screen.getByText("Sem período anterior")).toBeInTheDocument();
  });

  it("Sparkline exige ao menos dois pontos", () => {
    expect(render(<Sparkline values={[1]} />).container).toBeEmptyDOMElement();
    expect(render(<Sparkline values={[2, 2]} />).container.querySelector("svg")).toBeInTheDocument();
  });
});
