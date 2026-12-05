import { describe, expect, it, vi } from "vitest";
import { mockApi } from "../test/api";
import { api, ApiError, onSessionExpired, tokenStore } from "./api";
import { hasSlowRequests } from "./slowRequests";

const failure = (promise: Promise<unknown>) => promise.then(() => expect.fail("deveria falhar"), (error: ApiError) => error);

describe("api: requisição", () => {
  it("usa a URL base, envia JSON e o token da sessão", async () => {
    const server = mockApi({ "GET /api/users": { body: { ok: true } } });
    tokenStore.set("abc");
    await expect(api("/api/users")).resolves.toEqual({ ok: true });
    expect(server.fetch.mock.calls[0][0]).toBe("http://api.test/api/users");
    expect(server.calls[0].headers.get("Authorization")).toBe("Bearer abc");
    expect(server.calls[0].headers.get("Content-Type")).toBe("application/json");
  });

  it.each(["/api/auth/login", "/api/auth/register", "/api/meta"])("não envia token em rota pública (%s)", async (path) => {
    const server = mockApi({ [`GET ${path}`]: { body: {} } });
    tokenStore.set("abc");
    await api(path);
    expect(server.calls[0].headers.has("Authorization")).toBe(false);
  });

  it("devolve undefined em 204", async () => {
    mockApi({ "DELETE /api/users/2": { status: 204 } });
    await expect(api("/api/users/2", { method: "DELETE" })).resolves.toBeUndefined();
  });
});

describe("api: erros", () => {
  it.each([
    [409, "E-mail já cadastrado.", "E-mail já cadastrado."],
    [422, [{ msg: "x" }], "Confira os dados informados."],
    [500, undefined, "Não foi possível concluir a operação."],
  ])("traduz o status %i", async (status, detail, message) => {
    mockApi({ "GET /api/users": { status, body: { detail } } });
    const error = await failure(api("/api/users"));
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status, message });
  });

  it("rejeita sucesso sem corpo JSON", async () => {
    mockApi({ "GET /api/users": { status: 200 } });
    await expect(api("/api/users")).rejects.toMatchObject({ message: "Resposta inesperada do servidor.", status: 200 });
  });

  it("falha de rede vira status 0", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(api("/api/users")).rejects.toMatchObject({ status: 0, message: "Servidor indisponível. Tente novamente em instantes." });
  });

  it("repassa o cancelamento sem convertê-lo em falha do servidor", async () => {
    const controller = new AbortController();
    controller.abort();
    const abort = new DOMException("cancelado", "AbortError");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(abort));
    await expect(api("/api/users", { signal: controller.signal })).rejects.toBe(abort);
  });

  it("descarta resposta de requisição cancelada durante a leitura", async () => {
    const controller = new AbortController();
    mockApi({
      "GET /api/users": () => {
        controller.abort();
        return { body: {} };
      },
    });
    await expect(api("/api/users", { signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
  });
});

describe("api: sessão expirada", () => {
  it("401 com o token atual limpa a sessão e avisa os ouvintes", async () => {
    mockApi({ "GET /api/users": { status: 401, body: { detail: "Token inválido." } } });
    const listener = vi.fn();
    const unsubscribe = onSessionExpired(listener);
    tokenStore.set("velho");
    await failure(api("/api/users"));
    expect(tokenStore.get()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    tokenStore.set("outro");
    await failure(api("/api/users"));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("401 atrasado não derruba um login novo", async () => {
    mockApi({
      "GET /api/users": () => {
        tokenStore.set("novo");
        return { status: 401, body: {} };
      },
    });
    const listener = vi.fn();
    const unsubscribe = onSessionExpired(listener);
    tokenStore.set("velho");
    await failure(api("/api/users"));
    expect(tokenStore.get()).toBe("novo");
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it("401 no login é credencial errada, não sessão expirada", async () => {
    mockApi({ "POST /api/auth/login": { status: 401, body: { detail: "Credenciais inválidas." } } });
    tokenStore.set("abc");
    await failure(api("/api/auth/login", { method: "POST" }));
    expect(tokenStore.get()).toBe("abc");
  });
});

describe("api: mensagem de limite de tentativas (429)", () => {
  const generic = "Muitas tentativas. Aguarde um pouco e tente novamente.";
  const run = async (detail: unknown, retryAfter?: string) => {
    mockApi({
      "POST /api/auth/login": { status: 429, body: { detail }, headers: retryAfter === undefined ? {} : { "Retry-After": retryAfter } },
    });
    const error = await failure(api("/api/auth/login", { method: "POST" }));
    expect(error.status).toBe(429);
    return error.message;
  };

  it("troca o 'aguarde um pouco' pelo prazo em segundos", async () => {
    await expect(run(generic, "30")).resolves.toBe("Muitas tentativas. Tente novamente em 30 s.");
  });

  it("arredonda para cima em minutos a partir de 60 s", async () => {
    await expect(run(generic, "60")).resolves.toBe("Muitas tentativas. Tente novamente em 1 min.");
    await expect(run(generic, "61")).resolves.toBe("Muitas tentativas. Tente novamente em 2 min.");
  });

  it("usa a mensagem padrão quando o detail não é texto", async () => {
    await expect(run(undefined, "5")).resolves.toBe("Muitas tentativas. Tente novamente em 5 s.");
    await expect(run(undefined)).resolves.toBe(generic);
  });

  it("mantém a mensagem que já informa um número", async () => {
    await expect(run("Aguarde 5 minutos.", "30")).resolves.toBe("Aguarde 5 minutos.");
  });

  it.each(["0", "-3", "amanhã", "Wed, 21 Oct 2026 07:28:00 GMT"])("ignora Retry-After inútil (%s)", async (header) => {
    // Cabeçalhos HTTP aceitam apenas Latin-1; "amanhã" cabe nele
    await expect(run(generic, header)).resolves.toBe(generic);
  });
});

describe("api: servidor lento", () => {
  it("marca a requisição como lenta após 4 s e desmarca ao terminar", async () => {
    vi.useFakeTimers();
    let release!: () => void;
    mockApi({ "GET /health": () => new Promise((resolve) => (release = () => resolve({ body: {} }))) });
    const request = api("/health");
    await vi.advanceTimersByTimeAsync(3999);
    expect(hasSlowRequests()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(hasSlowRequests()).toBe(true);
    release();
    await request;
    expect(hasSlowRequests()).toBe(false);
  });
});
