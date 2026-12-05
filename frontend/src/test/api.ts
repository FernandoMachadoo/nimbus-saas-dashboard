// Mocks da API derivados de .ai/contracts/api-contract.md (v1.1.0); usados somente em testes
import { vi } from "vitest";

export interface Call {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: Headers;
  body: unknown;
  signal: AbortSignal | null | undefined;
}

export interface Reply {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

type Handler = Reply | ((call: Call) => Reply | Promise<Reply>);

let unhandled: string[] = [];

export function takeUnhandled(): string[] {
  const found = unhandled;
  unhandled = [];
  return found;
}

export function reply({ status = 200, body, headers }: Reply): Response {
  return new Response(status === 204 || body === undefined ? null : JSON.stringify(body), { status, headers });
}

/** Substitui o fetch. Chaves no formato "GET /api/users" (sem query string). */
export function mockApi(routes: Record<string, Handler>) {
  const calls: Call[] = [];
  const fetchMock = vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(String(input));
    const call: Call = {
      method: init.method ?? "GET",
      path: url.pathname,
      query: url.searchParams,
      headers: new Headers(init.headers),
      body: typeof init.body === "string" ? JSON.parse(init.body) : undefined,
      signal: init.signal,
    };
    calls.push(call);
    const key = `${call.method} ${call.path}`;
    const handler = routes[key];
    if (!handler) {
      unhandled.push(key);
      return reply({ status: 500, body: { detail: `sem mock: ${key}` } });
    }
    return reply(typeof handler === "function" ? await handler(call) : handler);
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    calls,
    routes,
    fetch: fetchMock,
    count: (key: string) => calls.filter((call) => `${call.method} ${call.path}` === key).length,
  };
}

export function deferred<T = Reply>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((ok, fail) => {
    resolve = ok;
    reject = fail;
  });
  return { promise, resolve, reject };
}
