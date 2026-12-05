import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { tokenStore } from "../lib/api";
import { deferred, mockApi } from "../test/api";
import { admin, member, meta } from "../test/fixtures";
import { renderApp } from "../test/render";
import Login from "./Login";
import Profile from "./Profile";
import Register from "./Register";

const routes = (extra: Parameters<typeof mockApi>[0] = {}) => ({ "GET /api/meta": { body: meta() }, "GET /api/auth/me": { body: admin }, ...extra });
const anonymous = { token: null };

describe("Login", () => {
  it("mostra o erro da API e libera nova tentativa", async () => {
    mockApi(routes({ "POST /api/auth/login": { status: 401, body: { detail: "E-mail ou senha inválidos." } } }));
    const { user } = renderApp(<Login />, anonymous);
    await user.type(screen.getByLabelText("E-mail"), "a@b.dev");
    await user.type(screen.getByLabelText("Senha"), "errada123");
    await user.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("E-mail ou senha inválidos.");
    expect(screen.getByRole("button", { name: "Entrar" })).toHaveAttribute("aria-disabled", "false");
    expect(screen.getByRole("button", { name: "Entrar" })).toHaveFocus();
  });

  it("durante o envio o botão mantém o foco e ignora novos cliques", async () => {
    const pending = deferred();
    const server = mockApi(routes({ "POST /api/auth/login": () => pending.promise }));
    const { user } = renderApp(<Login />, anonymous);
    const demo = screen.getByRole("button", { name: /Usar conta de demonstração/ });
    await user.click(demo);
    expect(demo).toHaveAttribute("aria-disabled", "true");
    expect(demo).toHaveFocus();
    await user.click(demo);
    expect(server.count("POST /api/auth/login")).toBe(1);
    await act(async () => pending.resolve({ status: 401, body: { detail: "E-mail ou senha inválidos." } }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(demo).toHaveFocus();
  });

  it("entra com a conta de demonstração", async () => {
    const server = mockApi(routes({ "POST /api/auth/login": { body: { access_token: "demo" } } }));
    const { user } = renderApp(<Login />, anonymous);
    await user.click(screen.getByRole("button", { name: /Usar conta de demonstração/ }));
    await waitFor(() => expect(server.count("GET /api/auth/me")).toBe(1));
    expect(tokenStore.get()).toBe("demo");
    expect(server.calls.find((call) => call.method === "POST")?.body).toEqual({ email: "demo@nimbus.dev", password: "demo1234" });
  });

  it("com cadastro fechado não oferece criar conta", async () => {
    mockApi(routes({ "GET /api/meta": { body: meta({ registration_open: false }) } }));
    renderApp(<Login />, anonymous);
    expect(await screen.findByText(/Cadastro fechado nesta demonstração/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Criar conta" })).not.toBeInTheDocument();
  });
});

describe("Register", () => {
  async function form(extra: Parameters<typeof mockApi>[0] = {}) {
    const server = mockApi(routes({ "POST /api/auth/register": { status: 201, body: { access_token: "novo" } }, ...extra }));
    const view = renderApp(<Register />, anonymous);
    const submit = await screen.findByRole("button", { name: "Criar conta" });
    await view.user.type(screen.getByLabelText("Nome"), "Ana");
    await view.user.type(screen.getByLabelText("E-mail"), "ana@b.dev");
    const password = screen.getByLabelText("Senha");
    const type = (value: string) => fireEvent.change(password, { target: { value } });
    return { server, submit, password, type, ...view };
  }

  it.each([
    ["72 caracteres ASCII", "a".repeat(72)],
    ["36 letras acentuadas", "é".repeat(36)],
    ["18 emojis", "\u{1F600}".repeat(18)],
  ])("aceita exatamente 72 bytes: %s", async (_, value) => {
    const { server, submit, password, type, user } = await form();
    type(value);
    expect(password).toHaveAttribute("aria-invalid", "false");
    await user.click(submit);
    await waitFor(() => expect(server.count("GET /api/auth/me")).toBe(1));
    expect(server.calls.find((call) => call.method === "POST")?.body).toEqual({ name: "Ana", email: "ana@b.dev", password: value });
  });

  it.each([
    ["73 caracteres ASCII", "a".repeat(73)],
    ["37 letras acentuadas", "é".repeat(37)],
    ["19 emojis", "\u{1F600}".repeat(19)],
  ])("recusa mais de 72 bytes: %s", async (_, value) => {
    const { server, submit, password, type, user } = await form();
    type(value);
    expect(password).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("o limite é de 72 bytes");
    expect(password).toHaveAccessibleDescription(/Senha longa demais/);
    await user.click(submit);
    expect(password).toHaveFocus();
    expect(server.count("POST /api/auth/register")).toBe(0);
  });

  it("mostra o erro de e-mail duplicado e envia a empresa", async () => {
    const { server, submit, type, user } = await form({ "POST /api/auth/register": { status: 409, body: { detail: "E-mail já cadastrado." } } });
    await user.type(screen.getByLabelText(/Empresa/), "Delta");
    type("senha-boa-123");
    await user.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent("E-mail já cadastrado.");
    expect(server.calls.find((call) => call.method === "POST")?.body).toMatchObject({ company: "Delta" });
  });

  it("aguarda a verificação antes de permitir o envio", () => {
    const server = mockApi(routes({ "GET /api/meta": () => new Promise(() => {}) }));
    const view = renderApp(<Register />, anonymous);
    const submit = screen.getByRole("button", { name: "Verificando disponibilidade…" });
    expect(submit).toHaveAttribute("aria-disabled", "true");
    fireEvent.submit(view.container.querySelector("form")!);
    expect(server.count("POST /api/auth/register")).toBe(0);
  });

  it("quando a API recusa, o foco fica no botão; nome e empresa têm autocomplete", async () => {
    const { submit, type, user } = await form({ "POST /api/auth/register": { status: 409, body: { detail: "E-mail já cadastrado." } } });
    expect(screen.getByLabelText("Nome")).toHaveAttribute("autocomplete", "name");
    expect(screen.getByLabelText(/Empresa/)).toHaveAttribute("autocomplete", "organization");
    type("senha-boa-123");
    await user.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent("E-mail já cadastrado.");
    expect(submit).toHaveFocus();
  });

  it("cadastro fechado", async () => {
    mockApi(routes({ "GET /api/meta": { body: meta({ registration_open: false }) } }));
    renderApp(<Register />, anonymous);
    expect(await screen.findByRole("heading", { name: "Cadastro fechado" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Senha")).not.toBeInTheDocument();
  });
});

describe("Profile", () => {
  it("não renderiza sem usuário", () => {
    mockApi(routes());
    renderApp(<Profile />, anonymous);
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  it("oferece sair no fim da tela", async () => {
    mockApi(routes({ "GET /api/auth/me": { body: member } }));
    const { user } = renderApp(<Profile />);
    await user.click(await screen.findByRole("button", { name: "Sair" }));
    expect(tokenStore.get()).toBeNull();
  });

  it("mostra os dados e troca o tema", async () => {
    mockApi(routes({ "GET /api/auth/me": { body: member } }));
    const { user } = renderApp(<Profile />);
    expect(await screen.findByText("Membro")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Escuro" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    await user.click(screen.getByRole("radio", { name: "Escuro" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});
