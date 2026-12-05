import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { api } from "../lib/api";
import type { Meta } from "../lib/types";

const RETRY_DELAYS_MS = [3000, 10000, 30000];

interface MetaState {
  demoMode: boolean;
  registrationOpen: boolean;
  checking: boolean;
}

const MetaContext = createContext<MetaState | null>(null);

export function MetaProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    let pending = false;
    let loaded = false;

    const load = (attempt: number) => {
      clearTimeout(timer);
      pending = true;
      api<Meta>("/api/meta", { signal: controller.signal })
        .then((data) => {
          loaded = true;
          setMeta(data);
          setChecking(false);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          // Sem resposta a interface fica liberada: quem impõe o modo demo é a API
          setChecking(false);
          if (attempt < RETRY_DELAYS_MS.length) timer = setTimeout(() => load(attempt + 1), RETRY_DELAYS_MS[attempt]);
        })
        .finally(() => {
          pending = false;
        });
    };
    // Esgotadas as tentativas (ou entre elas), voltar à janela consulta de novo
    const retryOnFocus = () => {
      if (!loaded && !pending) load(0);
    };
    load(0);
    window.addEventListener("focus", retryOnFocus);

    return () => {
      window.removeEventListener("focus", retryOnFocus);
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  const value = useMemo<MetaState>(
    () => ({ demoMode: meta?.demo_mode ?? false, registrationOpen: meta?.registration_open ?? true, checking }),
    [meta, checking],
  );

  return <MetaContext.Provider value={value}>{children}</MetaContext.Provider>;
}

export function useMeta(): MetaState {
  const context = useContext(MetaContext);
  if (!context) throw new Error("useMeta precisa estar dentro de MetaProvider");
  return context;
}
