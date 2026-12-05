import { AnimatePresence, motion } from "framer-motion";
import { CircleUser, CornerDownLeft, LayoutDashboard, LogOut, Moon, Search, Sun, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import type { KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { api } from "../lib/api";
import { useModal } from "../lib/useModal";
import type { UserPage, UserRow } from "../lib/types";
import Avatar from "./ui/Avatar";

interface Command {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon?: LucideIcon;
  avatar?: string;
  run: () => void;
}

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function CommandPalette({ open, onClose }: Props) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [query, setQuery] = useState("");
  // Os resultados guardam o termo que os gerou: nunca aparecem sob outra busca
  const [search, setSearch] = useState<{ term: string; rows: UserRow[]; failed: boolean } | null>(null);
  const [active, setActive] = useState(0);
  const dialog = useModal(open, onClose);
  const isAdmin = user?.role === "admin";

  const term = query.trim();
  const searchable = open && isAdmin && term.length >= 2;
  const result = searchable && search?.term === term ? search : null;
  const searching = searchable && !result;

  // Limpa ao fechar: ao reabrir, a busca anterior não reaparece nem disputa com o que for digitado
  useEffect(() => {
    if (open) return;
    setQuery("");
    setSearch(null);
    setActive(0);
  }, [open]);

  useEffect(() => {
    if (!searchable) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ search: term, page_size: "5" });
      api<UserPage>(`/api/users?${params}`, { signal: controller.signal })
        .then((page) => setSearch({ term, rows: page.items, failed: false }))
        .catch(() => {
          if (!controller.signal.aborted) setSearch({ term, rows: [], failed: true });
        });
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, searchable]);

  const commands = useMemo<Command[]>(() => {
    const pages: Command[] = [
      ...(isAdmin
        ? [
            { id: "home", group: "Navegação", label: "Visão geral", icon: LayoutDashboard, run: () => navigate("/app") },
            { id: "customers", group: "Navegação", label: "Clientes", icon: Users, run: () => navigate("/app/clientes") },
          ]
        : []),
      { id: "profile", group: "Navegação", label: "Meu perfil", icon: CircleUser, run: () => navigate("/app/perfil") },
      {
        id: "theme",
        group: "Ações",
        label: theme === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro",
        icon: theme === "dark" ? Sun : Moon,
        run: toggle,
      },
      { id: "logout", group: "Ações", label: "Sair da conta", icon: LogOut, run: logout },
    ];
    const people: Command[] = (result?.rows ?? []).map((person) => ({
      id: `user-${person.id}`,
      group: "Clientes",
      label: person.name,
      hint: person.company ?? person.email,
      avatar: person.name,
      run: () => navigate(`/app/clientes?id=${person.id}`),
    }));
    return [...pages.filter((command) => command.label.toLowerCase().includes(term.toLowerCase())), ...people];
  }, [isAdmin, navigate, theme, toggle, logout, term, result]);

  const activeId = commands[active] ? `palette-option-${commands[active].id}` : undefined;
  let status = "";
  if (searching) status = "Buscando clientes…";
  else if (result?.failed) status = "Não foi possível buscar clientes. Altere o termo para tentar de novo.";
  else if (commands.length === 0) status = `Nada encontrado para “${term}”.`;

  // A chegada dos resultados só precisa ser dita ao leitor de tela: na tela a lista já aparece
  const found = !status && term ? `${commands.length} ${commands.length === 1 ? "resultado" : "resultados"}` : "";

  useEffect(() => {
    setActive(0);
  }, [term, result]);

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

  function execute(command: Command | undefined) {
    if (!command) return;
    onClose();
    command.run();
  }

  function handleKey(event: KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((current) => (current + 1) % Math.max(commands.length, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => (current - 1 + Math.max(commands.length, 1)) % Math.max(commands.length, 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      execute(commands[active]);
    }
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          ref={dialog}
          tabIndex={-1}
          className="fixed inset-0 z-[60] flex justify-center px-4 pt-[14vh] outline-none"
          role="dialog"
          aria-modal="true"
          aria-label="Paleta de comandos"
        >
          <motion.div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="relative h-fit w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-pop"
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -6 }}
            transition={{ type: "spring", stiffness: 520, damping: 36 }}
          >
            <div className="flex items-center gap-2.5 border-b border-line px-4">
              <Search size={16} className="text-ink-3" />
              <input
                data-autofocus
                className="w-full min-w-0 bg-transparent py-3.5 text-[15px] text-ink outline-none placeholder:text-ink-3"
                placeholder="Busque clientes, páginas ou ações"
                aria-label="Buscar comando"
                role="combobox"
                aria-expanded={commands.length > 0}
                aria-controls="palette-results"
                aria-autocomplete="list"
                aria-activedescendant={activeId}
                autoComplete="off"
                maxLength={100}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleKey}
              />
              <button type="button" className="kbd" onClick={onClose} aria-label="Esc: fechar paleta">
                Esc
              </button>
            </div>

            <div className="max-h-[min(20rem,60vh)] overflow-y-auto overscroll-contain p-2">
              <ul id="palette-results" role="listbox" aria-label="Resultados">
                {commands.map((command, index) => {
                  const Icon = command.icon;
                  const startsGroup = index === 0 || commands[index - 1].group !== command.group;
                  return (
                    <Fragment key={command.id}>
                      {startsGroup && (
                        <li role="presentation" className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wider text-ink-3">
                          {command.group}
                        </li>
                      )}
                      {/* O teclado é tratado no combobox, via aria-activedescendant */}
                      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events */}
                      <li
                        id={`palette-option-${command.id}`}
                        role="option"
                        aria-selected={index === active}
                        onMouseEnter={() => setActive(index)}
                        // O foco permanece no campo de busca
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => execute(command)}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors duration-75 ${index === active ? "bg-surface-2" : ""}`}
                      >
                        <span className="flex min-w-0 flex-1 items-center gap-3">
                          {command.avatar ? (
                            <Avatar name={command.avatar} size="sm" />
                          ) : (
                            Icon && (
                              <span className="text-ink-3">
                                <Icon size={16} />
                              </span>
                            )
                          )}
                          <span className="truncate">{command.label}</span>
                          {command.hint && <span className="truncate text-ink-3">{command.hint}</span>}
                        </span>
                        {index === active && <CornerDownLeft size={14} className="text-ink-3" />}
                      </li>
                    </Fragment>
                  );
                })}
              </ul>
              <p role="status" className={status ? `px-3 text-center text-sm text-ink-3 ${commands.length ? "py-3" : "py-8"}` : ""}>
                {status}
                {found && <span className="sr-only">{found}</span>}
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
