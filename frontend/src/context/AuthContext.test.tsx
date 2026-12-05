import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { api, tokenStore } from "../lib/api";
import { deferred, mockApi } from "../test/api";
import type { Reply } from "../test/api";
import { admin, meta } from "../test/fixtures";
import { renderApp } from "../test/render";
import { useAuth } from "./AuthContext";

function Probe() {
  const { user, loading, restoreError, retryRestore, login, register, logout } = useAuth();
  return (
    <>
      <p data-testid="state">{loading ? "carregando" : (user?.name ?? "anônimo")}</p>
      <p data-testid="error">{restoreError}</p>
      <button onClick={retryRestore}>repetir</button>
      <button onClick={() => login("a@b.dev", "senha123")}>entrar</button>
      <button onClick={() => register({ name: "Ana", email: "a@b.dev", password: "senha123" })}>cadastrar</button>
      <button onClick={logout}>sair</button>
      <button onClick={() => api("/api/users").catch(() => {})}>consultar</button>
    </>
  );
}

const state = () => screen.getByTestId("state");
const routes = (me: Reply = { body: admin }) => ({ "GET /api/meta": { body: meta() }, "GET /api/auth/me": me });

describe("AuthContext: boot", () => {
  it("sem token não consulta a API", async () => {
    const server = mockApi(routes());
    renderApp(<Probe />, { token: null });
    expect(state()).toHaveTextContent("anônimo");
    await waitFor(() => expect(server.count("GET /api/meta")).toBe(1));
    expect(server.count("GET /api/auth/me")).toBe(0);
  });

  it("restaura a sessão salva", async () => {
    mockApi(routes());
    renderApp(<Probe />);
    expect(state()).toHaveTextContent("carregando");
    await waitFor(() => expect(state()).toHaveTextContent("Ana Admin"));
  });

  it.each([401, 403])("descarta o token recusado com %i, sem erro de restauração", async (status) => {
    mockApi(routes({ status, body: { detail: "recusado" } }));
    renderApp(<Probe />);
    await waitFor(() => expect(state()).toHaveTextContent("anônimo"));
    expect(tokenStore.get()).toBeNull();
    expect(screen.getByTestId("error")).toBeEmptyDOMElement();
  });

  it("preserva o token em falha do servidor e permite repetir", async () => {
    const server = mockApi(routes({ status: 503, body: { detail: "Indisponível." } }));
    const { user } = renderApp(<Probe />);
    await waitFor(() => expect(screen.getByTestId("error")).toHaveTextContent("Indisponível."));
    expect(tokenStore.get()).toBe("token-teste");
    server.routes["GET /api/auth/me"] = { body: admin };
    await user.click(screen.getByText("repetir"));
    await waitFor(() => expect(state()).toHaveTextContent("Ana Admin"));
    expect(screen.getByTestId("error")).toBeEmptyDOMElement();
  });

  it("quem sai durante o boot não volta a ficar logado", async () => {
    const pending = deferred();
    mockApi({ ...routes(), "GET /api/auth/me": () => pending.promise });
    const { user } = renderApp(<Probe />);
    await user.click(screen.getByText("sair"));
    pending.resolve({ body: admin });
    await waitFor(() => expect(state()).toHaveTextContent("anônimo"));
    expect(tokenStore.get()).toBeNull();
  });
});

describe("AuthContext: sessão", () => {
  it.each([
    ["entrar", "/api/auth/login", { email: "a@b.dev", password: "senha123" }],
    ["cadastrar", "/api/auth/register", { name: "Ana", email: "a@b.dev", password: "senha123" }],
  ])("%s guarda o token e carrega o usuário; sair limpa", async (label, path, body) => {
    const server = mockApi({ ...routes(), [`POST ${path}`]: { body: { access_token: "novo" } } });
    const { user } = renderApp(<Probe />, { token: null });
    await user.click(screen.getByText(label));
    await waitFor(() => expect(state()).toHaveTextContent("Ana Admin"));
    expect(tokenStore.get()).toBe("novo");
    expect(server.calls.find((call) => call.path === path)?.body).toEqual(body);
    await user.click(screen.getByText("sair"));
    expect(state()).toHaveTextContent("anônimo");
    expect(tokenStore.get()).toBeNull();
  });

  it("401 durante o uso encerra a sessão e avisa", async () => {
    mockApi({ ...routes(), "GET /api/users": { status: 401, body: {} } });
    const { user } = renderApp(<Probe />);
    await waitFor(() => expect(state()).toHaveTextContent("Ana Admin"));
    await user.click(screen.getByText("consultar"));
    expect(await screen.findByText("Sua sessão expirou. Entre novamente.")).toBeInTheDocument();
    expect(state()).toHaveTextContent("anônimo");
  });
});
