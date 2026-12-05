import { AnimatePresence, motion } from "framer-motion";
import { CircleUser, LayoutDashboard, LogOut, Moon, Search, Sun, Users } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { Link, NavLink, useLocation, useOutlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import CommandPalette from "./CommandPalette";
import ErrorBoundary from "./ErrorBoundary";
import Logo from "./Logo";
import Avatar from "./ui/Avatar";
import PageLoader from "./ui/PageLoader";

const NAV = [
  { to: "/app", label: "Visão geral", icon: LayoutDashboard, adminOnly: true },
  { to: "/app/clientes", label: "Clientes", icon: Users, adminOnly: true },
  { to: "/app/perfil", label: "Meu perfil", icon: CircleUser, adminOnly: false },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const location = useLocation();
  const outlet = useOutlet();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const items = NAV.filter((item) => !item.adminOnly || user?.role === "admin");

  useEffect(() => {
    const openPalette = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((current) => !current);
      }
    };
    document.addEventListener("keydown", openPalette);
    return () => document.removeEventListener("keydown", openPalette);
  }, []);

  return (
    <div className="min-h-screen md:grid md:grid-cols-[244px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-surface px-3 py-4 md:flex">
        <Link to="/" className="px-2.5 pb-6 pt-1" aria-label="Página inicial do Nimbus">
          <Logo />
        </Link>

        <nav className="flex flex-1 flex-col gap-0.5" aria-label="Principal">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === "/app"} className="relative">
              {({ isActive }) => (
                <span className={`relative flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors ${isActive ? "text-brand-ink" : "text-ink-2 hover:text-ink"}`}>
                  {isActive && (
                    <motion.span
                      layoutId="nav-active"
                      className="absolute inset-0 rounded-xl bg-brand-soft"
                      transition={{ type: "spring", stiffness: 480, damping: 38 }}
                    />
                  )}
                  <Icon size={17} className="relative" />
                  <span className="relative">{label}</span>
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 rounded-xl border border-line p-2">
          {user && <Avatar name={user.name} size="sm" />}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium">{user?.name}</p>
            <p className="truncate text-xs text-ink-3">{user?.email}</p>
          </div>
          <button type="button" onClick={logout} aria-label="Sair" title="Sair" className="btn-ghost !p-1.5">
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-bg/80 px-4 py-2 backdrop-blur-xl md:px-8 md:py-2.5 [@media(max-height:400px)]:static">
          <span className="md:hidden">
            <Logo />
          </span>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="hidden w-72 items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink-3 transition hover:border-ink-3 md:flex"
          >
            <Search size={15} />
            Buscar
            <span className="kbd ml-auto">Ctrl K</span>
          </button>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setPaletteOpen(true)} aria-label="Buscar" className="btn-ghost h-11 w-11 !p-0 md:hidden">
              <Search size={17} />
            </button>
            <button type="button" onClick={toggle} aria-label={theme === "dark" ? "Usar tema claro" : "Usar tema escuro"} className="btn-ghost h-11 w-11 !p-0 md:h-9 md:w-9">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={theme}
                  initial={{ rotate: -70, opacity: 0, scale: 0.7 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: 70, opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.18 }}
                  className="block"
                >
                  {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </header>

        <main id="conteudo" tabIndex={-1} className="mx-auto w-full max-w-[1320px] flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6 md:px-8 md:pb-10 md:pt-7">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <ErrorBoundary>
              <Suspense fallback={<PageLoader fullScreen={false} />}>{outlet}</Suspense>
            </ErrorBoundary>
          </motion.div>
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] backdrop-blur-xl md:hidden [@media(max-height:400px)]:static"
        aria-label="Principal"
      >
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/app"}
            className={({ isActive }) => `relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${isActive ? "text-brand-ink" : "text-ink-3"}`}
          >
            {({ isActive }) => (
              <>
                {/* Traço no topo: a página atual não depende só da cor */}
                {isActive && <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-brand" aria-hidden="true" />}
                <Icon size={19} aria-hidden="true" />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
