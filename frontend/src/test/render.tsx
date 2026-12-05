import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext";
import { MetaProvider } from "../context/MetaContext";
import { ThemeProvider } from "../context/ThemeContext";
import { ToastProvider } from "../context/ToastContext";
import { tokenStore } from "../lib/api";

function LocationProbe() {
  const { pathname, search } = useLocation();
  return <output data-testid="location">{pathname + search}</output>;
}

interface Options {
  route?: string;
  token?: string | null;
}

/** Monta a interface com os mesmos provedores de main.tsx, em um roteador de memória. */
export function renderApp(ui: ReactNode, { route = "/", token = "token-teste" }: Options = {}) {
  if (token) tokenStore.set(token);
  const user = userEvent.setup();
  const view = render(
    <MemoryRouter initialEntries={[route]}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <MetaProvider>
              {ui}
              <LocationProbe />
            </MetaProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
  return { user, ...view };
}
