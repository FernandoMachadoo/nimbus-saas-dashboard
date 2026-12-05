import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { Link, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { deferred, mockApi } from "../test/api";
import { admin, detail, meta, page, row } from "../test/fixtures";
import { renderApp } from "../test/render";
import Customers from "./Customers";

const bia = row(5, "Bia Souza");
const caio = row(6, "Caio Lima", { plan: null, mrr: 0, is_active: false, company: null });

const routes = (extra: Parameters<typeof mockApi>[0] = {}) => ({
  "GET /api/meta": { body: meta() },
  "GET /api/auth/me": { body: admin },
  "GET /api/users": { body: page([bia, caio]) },
  "GET /api/users/5": { body: detail(bia) },
  ...extra,
});

const App = () => (
  <main id="conteudo" tabIndex={-1}>
    <Link to="/app/perfil">ir ao perfil</Link>
    <Routes>
      <Route path="/app/clientes" element={<Customers />} />
      <Route path="/app/perfil" element={<p>tela de perfil</p>} />
    </Routes>
  </main>
);

const mount = (route = "/app/clientes") => renderApp(<App />, { route });
const location = () => screen.getByTestId("location").textContent;
const drawer = () => screen.findByRole("dialog", { name: "Detalhes do cliente" });
const flush = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

describe("Customers: lista", () => {
  it("mostra carregamento e depois as contas", async () => {
    mockApi(routes());
    mount();
    expect(screen.getByText("Carregando…")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Bia Souza" })).toBeInTheDocument();
    expect(screen.getByText("2 contas")).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Caio Lima/ })).toHaveTextContent("Inativo");
    expect(screen.getByText("1–2 de 2 · página 1 de 1")).toBeInTheDocument();
  });

  it("estado vazio", async () => {
    mockApi(routes({ "GET /api/users": { body: page([]) } }));
    mount();
    expect(await screen.findByText("Nenhum cliente encontrado")).toBeInTheDocument();
  });

  it("estado de erro com nova tentativa", async () => {
    const server = mockApi(routes({ "GET /api/users": { status: 500, body: { detail: "Falha ao listar." } } }));
    const { user } = mount();
    expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao listar.");
    expect(screen.getByText("Lista indisponível")).toBeInTheDocument();
    server.routes["GET /api/users"] = { body: page([bia]) };
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByRole("button", { name: "Bia Souza" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("envia busca, filtros e paginação à API", async () => {
    const server = mockApi(routes({ "GET /api/users": { body: page([bia], { total: 30 }) } }));
    const { user } = mount();
    await screen.findByRole("button", { name: "Bia Souza" });
    const last = () => Object.fromEntries(server.calls.filter((call) => call.path === "/api/users").at(-1)!.query);
    await user.click(screen.getByRole("button", { name: "Próxima página" }));
    await waitFor(() => expect(last()).toEqual({ page: "2", page_size: "12" }));
    await user.click(await screen.findByRole("button", { name: "Página anterior" }));
    await waitFor(() => expect(last()).toEqual({ page: "1", page_size: "12" }));
    await user.click(screen.getByRole("button", { name: "Próxima página" }));
    await user.click(screen.getByRole("radio", { name: "Pro" }));
    await waitFor(() => expect(last()).toEqual({ page: "1", page_size: "12", plan: "pro" }));
    await user.click(screen.getByRole("radio", { name: "Inativos" }));
    await user.type(screen.getByRole("textbox", { name: "Buscar clientes" }), " bia ");
    await waitFor(() => expect(last()).toEqual({ page: "1", page_size: "12", plan: "pro", state: "inactive", search: "bia" }));
  });

  it("volta à última página que ainda existe", async () => {
    const server = mockApi(
      routes({ "GET /api/users": (call) => ({ body: page([bia], { total: call.query.get("page") === "1" && server.count("GET /api/users") === 1 ? 24 : 12 }) }) }),
    );
    const { user } = mount();
    await screen.findByRole("button", { name: "Bia Souza" });
    await user.click(screen.getByRole("button", { name: "Próxima página" }));
    await waitFor(() => expect(screen.getByText(/· página 1 de 1$/)).toBeInTheDocument());
  });
});

describe("Customers: painel", () => {
  it("abre pela linha, mostra o histórico e devolve o foco ao fechar", async () => {
    mockApi(routes());
    const { user } = mount();
    await user.click(await screen.findByText("cliente5@exemplo.com"));
    const panel = await drawer();
    expect(await within(panel).findByText("Histórico de assinaturas")).toBeInTheDocument();
    expect(within(panel).getByText(/cancelada em/)).toBeInTheDocument();
    expect(location()).toBe("/app/clientes?id=5");
    await user.keyboard("{Escape}");
    expect(location()).toBe("/app/clientes");
    expect(screen.getByRole("button", { name: "Bia Souza" })).toHaveFocus();
  });

  it("mostra erro do detalhe e repete", async () => {
    const server = mockApi(routes({ "GET /api/users/5": { status: 404, body: { detail: "Usuário não encontrado." } } }));
    const { user } = mount("/app/clientes?id=5");
    const panel = await drawer();
    expect(await within(panel).findByRole("alert")).toHaveTextContent("Usuário não encontrado.");
    server.routes["GET /api/users/5"] = { body: detail(bia, { subscriptions: [] }) };
    await user.click(within(panel).getByRole("button", { name: "Tentar novamente" }));
    expect(await within(panel).findByText("Nenhuma assinatura registrada.")).toBeInTheDocument();
  });

  it("altera perfil e desativa a conta", async () => {
    const server = mockApi(routes({ "PATCH /api/users/5": { body: bia } }));
    const { user } = mount("/app/clientes?id=5");
    await user.selectOptions(await screen.findByRole("combobox", { name: "Perfil de acesso" }), "admin");
    expect(await screen.findByText("Perfil atualizado")).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Desativar conta" }));
    expect(await screen.findByText("Conta desativada")).toBeInTheDocument();
    expect(server.calls.filter((call) => call.method === "PATCH").map((call) => call.body)).toEqual([{ role: "admin" }, { is_active: false }]);
  });

  it("avisa quando a alteração falha", async () => {
    mockApi(routes({ "PATCH /api/users/5": { status: 400, body: { detail: "Operação recusada." } } }));
    const { user } = mount("/app/clientes?id=5");
    const toggle = await screen.findByRole("button", { name: "Desativar conta" });
    await waitFor(() => expect(toggle).toHaveAttribute("aria-disabled", "false"));
    await user.click(toggle);
    expect(await screen.findByText("Operação recusada.")).toBeInTheDocument();
  });

  it("modo demo bloqueia as ações e explica o motivo", async () => {
    const server = mockApi(routes({ "GET /api/meta": { body: meta({ demo_mode: true }) } }));
    const { user } = mount("/app/clientes?id=5");
    const toggle = await screen.findByRole("button", { name: "Desativar conta" });
    await waitFor(() => expect(toggle).toHaveAccessibleDescription(/Demonstração somente leitura/));
    expect(toggle).toHaveAttribute("aria-disabled", "true");
    await user.click(toggle);
    await user.click(screen.getByRole("button", { name: "Excluir cliente" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(server.calls.every((call) => call.method === "GET")).toBe(true);
  });

  it("a própria conta não tem ações", async () => {
    mockApi(routes({ "GET /api/users/1": { body: detail(row(1, "Ana Admin", { role: "admin" })) } }));
    mount("/app/clientes?id=1");
    expect(await screen.findByText(/Esta é a sua conta/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Excluir cliente" })).not.toBeInTheDocument();
  });
});

describe("Customers: exclusão", () => {
  async function askRemoval(extra: Parameters<typeof mockApi>[0] = {}) {
    const server = mockApi(routes(extra));
    const view = mount();
    await view.user.click(await screen.findByRole("button", { name: "Bia Souza" }));
    const remove = await screen.findByRole("button", { name: "Excluir cliente" });
    await waitFor(() => expect(remove).toHaveAttribute("aria-disabled", "false"));
    await view.user.click(remove);
    const confirm = within(screen.getByRole("alertdialog", { name: "Excluir Bia Souza?" })).getByRole("button", { name: "Excluir" });
    return { server, confirm, ...view };
  }

  it("cancelar não chama a API", async () => {
    const { server, user } = await askRemoval();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(server.count("DELETE /api/users/5")).toBe(0);
  });

  it("exclui, fecha o painel e leva o foco perdido ao conteúdo", async () => {
    const pending = deferred();
    const { server, confirm, user } = await askRemoval({ "DELETE /api/users/5": () => pending.promise });
    await user.click(confirm);
    expect(screen.getByRole("button", { name: "Excluindo cliente…" })).toHaveAttribute("aria-busy", "true");
    server.routes["GET /api/users"] = { body: page([caio]) };
    await act(async () => pending.resolve({ status: 204 }));
    expect(await screen.findByText("Bia Souza foi excluído")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Bia Souza" })).not.toBeInTheDocument());
    expect(location()).toBe("/app/clientes");
    await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
  });

  it("mantém o painel e avisa quando a API recusa", async () => {
    const { confirm, user } = await askRemoval({ "DELETE /api/users/5": { status: 403, body: { detail: "Somente leitura." } } });
    await user.click(confirm);
    expect(await screen.findByText("Somente leitura.")).toBeInTheDocument();
    expect(location()).toBe("/app/clientes?id=5");
    expect(screen.getByRole("button", { name: "Excluir cliente" })).toHaveAttribute("aria-disabled", "false");
  });

  it("duplo clique no confirmar envia um único DELETE", async () => {
    const pending = deferred();
    const { server, confirm } = await askRemoval({ "DELETE /api/users/5": () => pending.promise });
    fireEvent.click(confirm);
    // O diálogo ainda está na tela, em animação de saída
    expect(confirm).toBeInTheDocument();
    fireEvent.click(confirm);
    expect(server.count("DELETE /api/users/5")).toBe(1);
    await act(async () => pending.resolve({ status: 204 }));
    await flush();
  });

  it.each([204, 403])("sair da página com o DELETE pendente não traz o usuário de volta (%i)", async (status) => {
    const pending = deferred();
    const { confirm, user } = await askRemoval({ "DELETE /api/users/5": () => pending.promise });
    await user.click(confirm);
    fireEvent.click(screen.getByRole("link", { name: "ir ao perfil" }));
    expect(location()).toBe("/app/perfil");
    await act(async () => pending.resolve({ status, body: status === 204 ? undefined : { detail: "Somente leitura." } }));
    expect(await screen.findByText(status === 204 ? "Bia Souza foi excluído" : "Somente leitura.")).toBeInTheDocument();
    expect(location()).toBe("/app/perfil");
  });

  it("não rouba o foco se o usuário já o moveu antes de a lista atualizar", async () => {
    const list = deferred();
    const { server, confirm, user } = await askRemoval({ "DELETE /api/users/5": { status: 204 } });
    server.routes["GET /api/users"] = () => list.promise;
    await user.click(confirm);
    expect(await screen.findByText("Bia Souza foi excluído")).toBeInTheDocument();
    const search = screen.getByRole("textbox", { name: "Buscar clientes" });
    await user.click(search);
    expect(search).toHaveFocus();
    await act(async () => list.resolve({ body: page([caio]) }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Bia Souza" })).not.toBeInTheDocument());
    await flush();
    expect(search).toHaveFocus();
  });
});

describe("Customers: anúncios e foco", () => {
  const announced = (text: string) => screen.getAllByRole("status").some((region) => region.textContent === text);

  it("anuncia carregamento, resultado e busca sem resultado na mesma região", async () => {
    const list = deferred();
    const server = mockApi(routes({ "GET /api/users": () => list.promise }));
    const { user } = mount();
    const region = screen.getByText("Carregando clientes");
    expect(region).toHaveAttribute("role", "status");
    await act(async () => list.resolve({ body: page([bia, caio]) }));
    await waitFor(() => expect(region).toHaveTextContent("2 contas. Página 1 de 1."));
    server.routes["GET /api/users"] = { body: page([]) };
    await user.type(screen.getByRole("textbox", { name: "Buscar clientes" }), "zzz");
    await waitFor(() => expect(region).toHaveTextContent("Nenhum cliente encontrado."));
    expect(region).toBeInTheDocument();
  });

  it("anuncia o carregamento do painel e limpa quando o cliente chega", async () => {
    const pending = deferred();
    mockApi(routes({ "GET /api/users/5": () => pending.promise }));
    mount("/app/clientes?id=5");
    const panel = await drawer();
    await waitFor(() => expect(announced("Carregando cliente")).toBe(true));
    await act(async () => pending.resolve({ body: detail(bia) }));
    expect(await within(panel).findByText("Histórico de assinaturas")).toBeInTheDocument();
    expect(announced("Carregando cliente")).toBe(false);
  });

  it("o botão de paginação mantém o foco ao chegar ao limite e não passa dele", async () => {
    const server = mockApi(routes({ "GET /api/users": { body: page([bia], { total: 24 }) } }));
    const { user } = mount();
    await screen.findByRole("button", { name: "Bia Souza" });
    const next = screen.getByRole("button", { name: "Próxima página" });
    expect(screen.getByRole("button", { name: "Página anterior" })).toHaveAttribute("aria-disabled", "true");
    await user.click(next);
    await waitFor(() => expect(next).toHaveAttribute("aria-disabled", "true"));
    expect(next).toHaveFocus();
    expect(next).toBeEnabled();
    await flush();
    const calls = server.count("GET /api/users");
    await user.keyboard("{Enter}");
    await flush();
    expect(server.count("GET /api/users")).toBe(calls);
    expect(screen.getByText("13–24 de 24 · página 2 de 2")).toBeInTheDocument();
  });
});
