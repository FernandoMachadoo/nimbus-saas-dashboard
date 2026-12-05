import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { api, ApiError, onSessionExpired, tokenStore } from "../lib/api";
import type { User } from "../lib/types";
import { useToast } from "./ToastContext";

interface RegisterData {
  name: string;
  email: string;
  password: string;
  company?: string;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  /** Há sessão salva, mas não foi possível confirmá-la (rede ou servidor fora) */
  restoreError: string;
  retryRestore: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const notify = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));
  const [restoreError, setRestoreError] = useState("");

  const loadUser = useCallback(async () => {
    const token = tokenStore.get();
    const current = await api<User>("/api/auth/me");
    // Quem saiu enquanto a resposta vinha não volta a ficar logado
    if (tokenStore.get() !== token) return;
    setRestoreError("");
    setUser(current);
  }, []);

  const restore = useCallback(() => {
    const token = tokenStore.get();
    setRestoreError("");
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    loadUser()
      .catch((error: Error) => {
        if (tokenStore.get() !== token) return;
        // Só a recusa da API descarta a sessão; falha de rede ou do servidor preserva o token
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) tokenStore.clear();
        else setRestoreError(error.message);
      })
      .finally(() => setLoading(false));
  }, [loadUser]);

  useEffect(() => {
    restore();
  }, [restore]);

  useEffect(
    () =>
      onSessionExpired(() => {
        setUser(null);
        setRestoreError("");
        notify("Sua sessão expirou. Entre novamente.", "error");
      }),
    [notify],
  );

  const authenticate = useCallback(
    async (path: string, body: object) => {
      const { access_token } = await api<{ access_token: string }>(path, {
        method: "POST",
        body: JSON.stringify(body),
      });
      tokenStore.set(access_token);
      await loadUser();
    },
    [loadUser],
  );

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      restoreError,
      retryRestore: restore,
      login: (email, password) => authenticate("/api/auth/login", { email, password }),
      register: (data) => authenticate("/api/auth/register", data),
      logout: () => {
        tokenStore.clear();
        setRestoreError("");
        setUser(null);
      },
    }),
    [user, loading, restoreError, restore, authenticate],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth precisa estar dentro de AuthProvider");
  return context;
}
