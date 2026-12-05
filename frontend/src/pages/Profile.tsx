import { LogOut, Moon, Sun } from "lucide-react";
import Avatar from "../components/ui/Avatar";
import Segmented from "../components/ui/Segmented";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { formatDate } from "../lib/format";

const THEMES = [
  { value: "light", label: "Claro" },
  { value: "dark", label: "Escuro" },
];

export default function Profile() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  if (!user) return null;

  const rows = [
    ["Empresa", user.company ?? "—"],
    ["Perfil", user.role === "admin" ? "Administrador" : "Membro"],
    ["Cliente desde", formatDate(user.created_at)],
  ];

  return (
    <>
      <header className="mb-6 w-full max-w-3xl lg:mx-auto">
        <h1 className="text-2xl font-semibold tracking-tight">Meu perfil</h1>
      </header>
      <div className="grid max-w-3xl gap-4 lg:mx-auto">
        <section className="card overflow-hidden">
          <div className="brand-banner h-24" />
          <div className="px-5 pb-5">
            <span className="relative -mt-8 inline-block rounded-full ring-4 ring-surface">
              <Avatar name={user.name} size="lg" />
            </span>
            <div className="mt-3 min-w-0">
              <p className="truncate text-lg font-semibold tracking-tight">{user.name}</p>
              <p className="truncate text-sm text-ink-3">{user.email}</p>
            </div>
            <dl className="mt-4 divide-y divide-line text-sm">
              {rows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-ink-3">{label}</dt>
                  <dd className="min-w-0 truncate font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="card flex flex-wrap items-center justify-between gap-3 p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-surface-2 text-ink-2">{theme === "dark" ? <Moon size={16} /> : <Sun size={16} />}</span>
            <div>
              <h2 className="text-sm font-medium">Aparência</h2>
              <p className="text-[13px] text-ink-3">Vale para este navegador.</p>
            </div>
          </div>
          <Segmented label="Tema" options={THEMES} value={theme} onChange={(next) => next !== theme && toggle()} />
        </section>

        {/* No celular a saída fica aqui, longe do botão de tema do cabeçalho */}
        <button type="button" className="btn-secondary md:hidden" onClick={logout}>
          <LogOut size={15} aria-hidden="true" />
          Sair
        </button>
      </div>
    </>
  );
}
