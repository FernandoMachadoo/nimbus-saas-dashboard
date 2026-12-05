import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { api } from "../lib/api";
import { mockApi } from "../test/api";
import { admin, member, meta, page, row } from "../test/fixtures";
import { renderApp } from "../test/render";
import AppLayout from "./AppLayout";
import ColdStartNotice from "./ColdStartNotice";
import ErrorBoundary from "./ErrorBoundary";

const MESSAGE = "Acordando o servidor… a primeira resposta pode levar até um minuto.";

describe("ColdStartNotice", () => {
  it("aparece só enquanto há requisição lenta", async () => {
    vi.useFakeTimers();
    let release!: () => void;
    mockApi({ "GET /health": () => new Promise((resolve) => (release = () => resolve({ body: {} }))) });
    render(<ColdStartNotice />);
    const request = api("/health");
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(4000));
    expect(screen.getByText(MESSAGE)).toBeInTheDocument();
    await act(async () => {
      release();
      await request;
    });
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
  });
});

describe("ErrorBoundary", () => {
  it("troca a tela quebrada por uma saída", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    // O erro é proposital: sem isto o jsdom também o imprime
    const silence = (event: Event) => event.preventDefault();
    window.addEventListener("error", silence);
    const Broken = (): never => {
      throw new Error("quebrou");
    };
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Algo deu errado nesta tela");
    expect(screen.getByRole("button", { name: "Recarregar" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir ao início" })).toHaveAttribute("href", "/");
    window.removeEventListener("error", silence);
  });
});

describe("AppLayout e paleta de comandos", () => {
  const routes = (me = admin) => ({
    "GET /api/meta": { body: meta() },
    "GET /api/auth/me": { body: me },
    "GET /api/users": { body: page([row(5, "Bia Souza")]) },
  });
  const openPalette = () => fireEvent.keyDown(document, { key: "k", ctrlKey: true });

  it("membro não vê navegação administrativa nem busca clientes", async () => {
    const server = mockApi(routes(member));
    const { user } = renderApp(<AppLayout />, { route: "/app/perfil" });
    await screen.findByText("mauro@nimbus.dev");
    expect(screen.queryByRole("link", { name: "Clientes" })).not.toBeInTheDocument();
    openPalette();
    await user.type(screen.getByRole("combobox"), "bia");
    expect(screen.getByText("Nada encontrado para “bia”.")).toBeInTheDocument();
    expect(server.count("GET /api/users")).toBe(0);
  });

  it("admin busca um cliente e navega pelo teclado", async () => {
    const server = mockApi(routes());
    const { user } = renderApp(<AppLayout />, { route: "/app/perfil" });
    await screen.findByText("ana@nimbus.dev");
    openPalette();
    await user.type(screen.getByRole("combobox"), "bia");
    expect(await screen.findByRole("option", { name: /Bia Souza/ })).toHaveAttribute("aria-selected", "true");
    expect(server.calls.find((call) => call.path === "/api/users")?.query.get("search")).toBe("bia");
    expect(screen.getByText("1 resultado").parentElement).toHaveAttribute("role", "status");
    await user.keyboard("{ArrowDown}{ArrowUp}{Enter}");
    expect(screen.getByTestId("location")).toHaveTextContent("/app/clientes?id=5");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("informa falha na busca", async () => {
    mockApi({ ...routes(), "GET /api/users": { status: 500, body: {} } });
    const { user } = renderApp(<AppLayout />);
    await screen.findByText("ana@nimbus.dev");
    await user.click(screen.getAllByRole("button", { name: /Buscar/ })[0]);
    await user.type(screen.getByRole("combobox"), "zzz");
    expect(await screen.findByText("Não foi possível buscar clientes. Altere o termo para tentar de novo.")).toBeInTheDocument();
  });

  it("alterna o tema e executa o logout", async () => {
    mockApi(routes());
    const { user } = renderApp(<AppLayout />);
    await screen.findByText("ana@nimbus.dev");
    await user.click(screen.getByRole("button", { name: "Usar tema escuro" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("nimbus.theme")).toBe("dark");
    await user.click(screen.getAllByRole("button", { name: "Sair" })[0]);
    expect(localStorage.getItem("nimbus.token")).toBeNull();
  });
});
