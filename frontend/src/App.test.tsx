import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App";
import { mockApi } from "./test/api";
import { admin, member, meta, page, row, summary } from "./test/fixtures";
import { renderApp } from "./test/render";

const routes = (extra: Parameters<typeof mockApi>[0] = {}) => ({
  "GET /api/meta": { body: meta() },
  "GET /api/auth/me": { body: admin },
  "GET /api/users": { body: page([row(5, "Bia Souza")]) },
  ...extra,
});
const location = () => screen.getByTestId("location");
const find = (name: string) => screen.findByRole("heading", { name }, { timeout: 5000 });

describe("App: rotas e guardas", () => {
  it("visitante é levado ao login", async () => {
    mockApi(routes());
    renderApp(<App />, { route: "/app/clientes", token: null });
    await find("Que bom ter você de volta");
    expect(location()).toHaveTextContent("/login");
    expect(document.title).toBe("Entrar · Nimbus");
    expect(screen.getByRole("link", { name: "Pular para o conteúdo" })).toHaveAttribute("href", "#conteudo");
  });

  it("administrador abre clientes, com título mesmo com barra final", async () => {
    mockApi(routes());
    renderApp(<App />, { route: "/app/clientes/" });
    await find("Clientes");
    expect(document.title).toBe("Clientes · Nimbus");
  });

  it("membro é redirecionado ao próprio perfil", async () => {
    mockApi(routes({ "GET /api/auth/me": { body: member } }));
    renderApp(<App />, { route: "/app/clientes" });
    await find("Meu perfil");
    expect(location()).toHaveTextContent("/app/perfil");
  });

  it("usuário logado não vê o login", async () => {
    mockApi(routes({ "GET /api/auth/me": { body: member } }));
    renderApp(<App />, { route: "/login" });
    await waitFor(() => expect(location()).toHaveTextContent("/app/perfil"), { timeout: 5000 });
  });

  it("falha ao restaurar a sessão oferece repetir ou sair", async () => {
    const server = mockApi(routes({ "GET /api/auth/me": { status: 500, body: { detail: "Servidor fora." } } }));
    const { user } = renderApp(<App />, { route: "/app/perfil" });
    await find("Não foi possível abrir sua sessão");
    expect(screen.getByRole("alert")).toHaveTextContent("Servidor fora.");
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await find("Não foi possível abrir sua sessão");
    expect(server.count("GET /api/auth/me")).toBe(2);
    await user.click(screen.getByRole("button", { name: "Sair" }));
    await find("Que bom ter você de volta");
  });

  it("rota desconhecida volta à página inicial, que trata falha da demonstração", async () => {
    mockApi(routes({ "POST /api/auth/login": { status: 429, body: { detail: "Muitas tentativas." }, headers: { "Retry-After": "10" } } }));
    const { user } = renderApp(<App />, { route: "/nao-existe", token: null });
    await find("Saiba para onde a sua receita está indo.");
    expect(location()).toHaveTextContent(/^\/$/);
    await user.click(screen.getAllByRole("button", { name: /Explorar a demonstração/ })[0]);
    expect(await screen.findByRole("alert")).toHaveTextContent("Muitas tentativas. Tente novamente em 10 s.");
    const demo = screen.getAllByRole("button", { name: /Explorar a demonstração/ })[0];
    expect(demo).toHaveFocus();
    expect(demo).toHaveAttribute("aria-disabled", "false");
    await user.click(screen.getByRole("button", { name: "Pausar animações" }));
    expect(document.documentElement.dataset.motion).toBe("paused");
  });
});

describe("App: foco na troca de tela", () => {
  const heading = (name: string) => screen.getByRole("heading", { level: 1, name });

  it("pela paleta, o foco vai ao título da nova tela", async () => {
    mockApi(routes());
    const { user } = renderApp(<App />, { route: "/app/perfil" });
    await find("Meu perfil");
    // A carga inicial não puxa o foco
    expect(document.body).toHaveFocus();
    await user.keyboard("{Control>}k{/Control}");
    await user.type(await screen.findByRole("combobox", { name: "Buscar comando" }), "clientes{Enter}");
    await find("Clientes");
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect([heading("Clientes"), screen.getByRole("main")]).toContain(document.activeElement);
  });

  it("pela barra lateral, o foco permanece no link", async () => {
    mockApi(routes());
    const { user } = renderApp(<App />, { route: "/app/perfil" });
    await find("Meu perfil");
    const link = screen.getAllByRole("link", { name: "Clientes" })[0];
    await user.click(link);
    await find("Clientes");
    expect(link).toHaveFocus();
  });

  it("ao entrar na demonstração e ao sair, foca o título", async () => {
    const empty = Object.fromEntries(["revenue", "movements", "retention", "plans", "accounts", "activity"].map((part) => [`GET /api/dashboard/${part}`, { body: [] }]));
    mockApi(routes({ ...empty, "GET /api/dashboard/summary": { body: summary }, "POST /api/auth/login": { body: { access_token: "demo" } } }));
    const { user } = renderApp(<App />, { route: "/", token: null });
    await find("Saiba para onde a sua receita está indo.");
    await user.click(screen.getAllByRole("button", { name: /Explorar a demonstração/ })[0]);
    await waitFor(() => expect(heading("Visão geral")).toHaveFocus(), { timeout: 5000 });
    await user.click(screen.getAllByRole("button", { name: "Sair" })[0]);
    await waitFor(() => expect(heading("Que bom ter você de volta")).toHaveFocus(), { timeout: 5000 });
  });
});
