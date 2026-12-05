import { trackRequest } from "./slowRequests";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8001").replace(/\/+$/, "");
const TOKEN_KEY = "nimbus.token";
// Rotas sem sessão: um 401 nelas é credencial errada, não sessão expirada
const PUBLIC_PATHS = ["/api/auth/login", "/api/auth/register", "/api/meta"];

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

const expiryListeners = new Set<() => void>();

export function onSessionExpired(listener: () => void): () => void {
  expiryListeners.add(listener);
  return () => {
    expiryListeners.delete(listener);
  };
}

function errorMessage(detail: unknown): string {
  if (typeof detail === "string") return detail;
  // Erros de validação do FastAPI chegam como lista
  if (Array.isArray(detail)) return "Confira os dados informados.";
  return "Não foi possível concluir a operação.";
}

function rateLimitMessage(detail: unknown, retryAfter: string | null): string {
  const message = typeof detail === "string" ? detail : "Muitas tentativas. Aguarde um pouco e tente novamente.";
  const seconds = Number(retryAfter);
  if (/\d/.test(message) || !Number.isFinite(seconds) || seconds <= 0) return message;
  const wait = seconds < 60 ? `${Math.ceil(seconds)} s` : `${Math.ceil(seconds / 60)} min`;
  // O prazo exato substitui o "aguarde um pouco" que a API já envia
  const base = message.replace(/\s*Aguarde[^.]*tente novamente\.?/i, "").trim();
  return `${base} Tente novamente em ${wait}.`.trim();
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = PUBLIC_PATHS.includes(path) ? null : tokenStore.get();
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const done = trackRequest();
  try {
    let response: Response;
    try {
      response = await fetch(`${API_URL}${path}`, { ...options, headers });
    } catch (error) {
      // Cancelamento não é falha do servidor
      if (options.signal?.aborted) throw error;
      throw new ApiError("Servidor indisponível. Tente novamente em instantes.", 0);
    }

    if (response.status === 204) return undefined as T;

    const body = await response.json().catch(() => null);
    options.signal?.throwIfAborted();

    if (!response.ok) {
      // Só encerra se o token recusado ainda for o atual: resposta atrasada não derruba um login novo
      if (response.status === 401 && token && tokenStore.get() === token) {
        tokenStore.clear();
        expiryListeners.forEach((listener) => listener());
      }
      if (response.status === 429) throw new ApiError(rateLimitMessage(body?.detail, response.headers.get("Retry-After")), 429);
      throw new ApiError(errorMessage(body?.detail), response.status);
    }
    if (body === null) throw new ApiError("Resposta inesperada do servidor.", response.status);
    return body as T;
  } finally {
    done();
  }
}
