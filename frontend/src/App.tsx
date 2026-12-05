import { lazy, Suspense, useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import PageLoader from "./components/ui/PageLoader";
import { useAuth } from "./context/AuthContext";
import { useRouteFocus } from "./lib/useRouteFocus";
import Login from "./pages/Login";
import Register from "./pages/Register";

// Cada área em seu próprio pacote: quem abre a página inicial não baixa os gráficos do painel
const AppLayout = lazy(() => import("./components/AppLayout"));
const Customers = lazy(() => import("./pages/Customers"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Landing = lazy(() => import("./pages/Landing"));
const Profile = lazy(() => import("./pages/Profile"));

const TITLES: Record<string, string> = {
  "/": "Nimbus · Receita recorrente em tempo real",
  "/login": "Entrar · Nimbus",
  "/cadastro": "Criar conta · Nimbus",
  "/app": "Visão geral · Nimbus",
  "/app/clientes": "Clientes · Nimbus",
  "/app/perfil": "Meu perfil · Nimbus",
};

function useDocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = TITLES[pathname.replace(/(.)\/+$/, "$1")] ?? "Nimbus";
  }, [pathname]);
}

function RestoreFailed() {
  const { restoreError, retryRestore, logout } = useAuth();
  return (
    <main id="conteudo" tabIndex={-1} className="grid min-h-screen place-items-center px-5 text-center">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Não foi possível abrir sua sessão</h1>
        <p className="mt-1.5 text-sm text-ink-2" role="alert">
          {restoreError}
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <button type="button" className="btn-primary" onClick={retryRestore}>
            Tentar novamente
          </button>
          <button type="button" className="btn-secondary" onClick={logout}>
            Sair
          </button>
        </div>
      </div>
    </main>
  );
}

function RequireAuth() {
  const { user, loading, restoreError } = useAuth();
  if (loading) return <PageLoader />;
  if (user) return <Outlet />;
  return restoreError ? <RestoreFailed /> : <Navigate to="/login" replace />;
}

function RequireAdmin() {
  const { user } = useAuth();
  return user?.role === "admin" ? <Outlet /> : <Navigate to="/app/perfil" replace />;
}

function GuestOnly() {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  return user ? <Navigate to="/app" replace /> : <Outlet />;
}

export default function App() {
  useDocumentTitle();
  useRouteFocus();
  return (
    <>
      <a href="#conteudo" className="skip-link">
        Pular para o conteúdo
      </a>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route element={<GuestOnly />}>
            <Route path="/login" element={<Login />} />
            <Route path="/cadastro" element={<Register />} />
          </Route>
          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route path="/app/perfil" element={<Profile />} />
              <Route element={<RequireAdmin />}>
                <Route path="/app" element={<Dashboard />} />
                <Route path="/app/clientes" element={<Customers />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}
