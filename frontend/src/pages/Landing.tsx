import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, Command, GitBranch, Lock, Radio, Search, ShieldCheck } from "lucide-react";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import Aurora from "../components/landing/Aurora";
import ProductPreview from "../components/landing/ProductPreview";
import Logo from "../components/Logo";
import MotionToggle from "../components/ui/MotionToggle";
import { useAuth } from "../context/AuthContext";
import { useMeta } from "../context/MetaContext";
import { DEMO_CREDENTIALS } from "../lib/demo";
import { useMotionPaused } from "../lib/motionPause";

const STACK = ["React 18", "TypeScript", "Tailwind CSS", "Framer Motion", "Recharts", "Python 3.12", "FastAPI", "SQLAlchemy 2", "PostgreSQL", "JWT", "pytest", "GitHub Actions"];

const COHORT = [
  [100, 92, 88, 84, 81, 79],
  [100, 94, 90, 86, 83],
  [100, 91, 87, 85],
  [100, 95, 91],
  [100, 93],
  [100],
];
const FLOW = [
  [44, 12],
  [58, 16],
  [52, 10],
  [72, 18],
  [66, 14],
  [84, 20],
  [92, 16],
];

const inView = {
  initial: { opacity: 0, y: 22 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] },
} as const;

function Bento({ title, text, className = "", children }: { title: string; text: string; className?: string; children: ReactNode }) {
  return (
    <motion.article
      {...inView}
      className={`group relative flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] p-7 transition-colors duration-300 hover:border-white/20 ${className}`}
    >
      <h3 className="text-lg font-semibold tracking-tight text-white">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[15px] leading-relaxed text-white/60">{text}</p>
      <div className="mt-7 flex flex-1 flex-col justify-end">{children}</div>
    </motion.article>
  );
}

function CohortDemo() {
  return (
    <div className="space-y-1" aria-hidden="true">
      {COHORT.map((row, rowIndex) => (
        <div key={rowIndex} className="grid grid-cols-6 gap-1">
          {row.map((value, index) => (
            <motion.span
              key={index}
              className="grid h-9 place-items-center rounded-md text-[11px] tabular-nums text-white"
              style={{ background: `color-mix(in srgb, #5f7cff ${Math.round(((value - 70) / 30) * 75)}%, #101728)` }}
              initial={{ opacity: 0, scale: 0.6 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: (rowIndex + index) * 0.05, type: "spring", stiffness: 300, damping: 22 }}
            >
              {value}%
            </motion.span>
          ))}
        </div>
      ))}
    </div>
  );
}

function FlowDemo() {
  return (
    <div className="flex h-44 flex-col justify-center" aria-hidden="true">
      <div className="flex h-28 items-end gap-2">
        {FLOW.map(([gain], index) => (
          <motion.span
            key={index}
            className="flex-1 rounded-t bg-[#6d8bff]"
            initial={{ height: 0 }}
            whileInView={{ height: `${gain}%` }}
            viewport={{ once: true }}
            transition={{ delay: index * 0.06, type: "spring", stiffness: 120, damping: 16 }}
          />
        ))}
      </div>
      <div className="h-px bg-white/25" />
      <div className="flex h-10 items-start gap-2">
        {FLOW.map(([, loss], index) => (
          <motion.span
            key={index}
            className="flex-1 rounded-b bg-[#f08a5d]"
            initial={{ height: 0 }}
            whileInView={{ height: `${loss * 2.4}%` }}
            viewport={{ once: true }}
            transition={{ delay: 0.3 + index * 0.06, type: "spring", stiffness: 120, damping: 16 }}
          />
        ))}
      </div>
      <div className="mt-2 flex gap-4 text-xs text-white/60">
        {[
          ["Ganhos", "bg-[#6d8bff]"],
          ["Perdas", "bg-[#f08a5d]"],
        ].map(([label, color]) => (
          <span key={label} className="flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-[3px] ${color}`} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

function CommandDemo() {
  const rows = ["Delta Seguros", "Abrir clientes", "Mudar para tema escuro"];
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0c1120] p-2 text-left text-sm text-white shadow-2xl" aria-hidden="true">
      <div className="flex items-center gap-2 border-b border-white/10 px-3 pb-2.5 pt-1.5 text-white/50">
        <Search size={14} />
        Busque qualquer coisa
        <span className="ml-auto rounded border border-white/15 px-1.5 text-[11px]">Ctrl K</span>
      </div>
      {rows.map((row, index) => (
        <motion.p
          key={row}
          className={`mt-1 rounded-lg px-3 py-2 ${index === 0 ? "bg-white/10" : "text-white/60"}`}
          initial={{ opacity: 0, x: -10 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 + index * 0.1 }}
        >
          {row}
        </motion.p>
      ))}
    </div>
  );
}

function Pipeline() {
  const nodes = [
    { icon: Radio, name: "React", detail: "SPA com TypeScript" },
    { icon: Lock, name: "FastAPI", detail: "JWT e perfis de acesso" },
    { icon: ShieldCheck, name: "PostgreSQL", detail: "SQLAlchemy 2" },
  ];
  const paused = useMotionPaused();
  const reduced = useReducedMotion();
  return (
    <div className="relative grid gap-4 md:grid-cols-3">
      <div className="absolute left-[16%] right-[16%] top-1/2 hidden h-px overflow-hidden bg-white/10 md:block">
        {!paused && !reduced && (
          <motion.span
            className="absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-[#8ea2ff] to-transparent"
            animate={{ x: ["-100%", "900%"] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "linear" }}
          />
        )}
      </div>
      {nodes.map(({ icon: Icon, name, detail }, index) => (
        <motion.div key={name} {...inView} transition={{ ...inView.transition, delay: index * 0.1 }} className="relative rounded-2xl border border-white/10 bg-[#0c1120] p-5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/5 text-[#a9b8ff]">
            <Icon size={17} />
          </span>
          <p className="mt-3 font-semibold text-white">{name}</p>
          <p className="text-sm text-white/55">{detail}</p>
        </motion.div>
      ))}
    </div>
  );
}

export default function Landing() {
  const { user, login } = useAuth();
  const { registrationOpen } = useMeta();
  const navigate = useNavigate();
  const [entering, setEntering] = useState(false);
  const [error, setError] = useState("");
  const hero = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const rotateX = useTransform(scrollYProgress, [0, 0.5], [14, 0]);
  const scale = useTransform(scrollYProgress, [0, 0.5], [0.94, 1]);
  const reduced = useReducedMotion();

  async function openDemo() {
    if (entering) return;
    if (user) {
      navigate("/app");
      return;
    }
    setEntering(true);
    setError("");
    try {
      await login(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password);
      navigate("/app");
    } catch (err) {
      setError((err as Error).message);
      setEntering(false);
    }
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#060a18] text-white">
      <div className="relative">
        <header className="absolute inset-x-0 top-0 z-20 mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <Logo tone="light" />
          <nav className="hidden items-center gap-7 text-sm text-white/70 md:flex" aria-label="Seções">
            <a href="#produto" className="transition hover:text-white">
              Produto
            </a>
            <a href="#engenharia" className="transition hover:text-white">
              Engenharia
            </a>
          </nav>
          <Link to={user ? "/app" : "/login"} className="rounded-full border border-white/20 px-4 py-1.5 text-sm font-medium transition hover:bg-white/10">
            {user ? "Abrir painel" : "Entrar"}
          </Link>
        </header>

        <main id="conteudo" tabIndex={-1}>
          <div ref={hero} className="relative">
            <Aurora />
            <section className="relative z-10 mx-auto max-w-6xl px-5 pb-20 pt-32 text-center md:pt-40">
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-[13px] text-white/75 backdrop-blur"
              >
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                Demonstração ao vivo com dados fictícios
              </motion.p>

              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
                className="mx-auto mt-6 max-w-4xl text-balance text-[44px] font-semibold leading-[1.04] tracking-[-0.035em] md:text-7xl"
              >
                Saiba para onde a sua receita está indo.
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
                className="mx-auto mt-5 max-w-xl text-balance text-lg leading-relaxed text-white/65"
              >
                MRR, churn, retenção por coorte e cada cliente da sua SaaS em um único painel.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="mt-8 flex flex-wrap items-center justify-center gap-3"
              >
                <button
                  onClick={openDemo}
                  aria-disabled={entering}
                  className="group inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-[15px] font-medium text-[#0b1020] transition hover:bg-white/90 active:scale-[0.98] aria-disabled:cursor-default aria-disabled:opacity-70 aria-disabled:active:scale-100"
                >
                  {entering ? "Abrindo…" : "Explorar a demonstração"}
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </button>
                {registrationOpen && (
                  <Link to="/cadastro" className="rounded-full border border-white/20 px-6 py-3 text-[15px] font-medium transition hover:bg-white/10">
                    Criar conta
                  </Link>
                )}
              </motion.div>
              {!registrationOpen && <p className="mt-3 text-sm text-white/65">Demonstração somente leitura, com cadastro fechado.</p>}
              {error && (
                <p className="mt-3 text-sm text-rose-300" role="alert">
                  {error}
                </p>
              )}

              <motion.div
                initial={{ opacity: 0, y: 48 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="mx-auto mt-16 max-w-5xl [perspective:1600px]"
              >
                <motion.div style={reduced ? undefined : { rotateX, scale, transformOrigin: "50% 0%" }}>
                  <ProductPreview />
                </motion.div>
              </motion.div>
            </section>
          </div>

          <section className="border-y border-white/10 py-5" aria-label="Tecnologias usadas">
            <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_12%,#000_88%,transparent)]">
              <div className="flex w-max animate-marquee gap-12 pr-12 text-sm text-white/60 motion-reduce:w-auto motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-x-6 motion-reduce:gap-y-2 motion-reduce:px-12">
                {/* A segunda cópia só fecha o ciclo da esteira */}
                {[...STACK, ...STACK].map((item, index) => (
                  <span key={index} aria-hidden={index >= STACK.length} className={`whitespace-nowrap ${index >= STACK.length ? "motion-reduce:hidden" : ""}`}>
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </section>

          <section id="produto" className="mx-auto max-w-6xl scroll-mt-8 px-5 py-24">
            <motion.div {...inView} className="max-w-2xl">
              <p className="text-sm font-medium text-[#a9b8ff]">Produto</p>
              <h2 className="mt-2 text-balance text-4xl font-semibold tracking-[-0.03em] md:text-5xl">Cada número leva à decisão seguinte.</h2>
            </motion.div>

            <div className="mt-12 grid gap-4 md:grid-cols-5">
              <Bento className="md:col-span-3" title="Retenção por coorte" text="Compare safras de clientes mês a mês e veja onde a base começa a enfraquecer.">
                <CohortDemo />
              </Bento>
              <Bento className="md:col-span-2" title="Movimentação de receita" text="Ganhos e perdas na mesma escala, mês a mês.">
                <FlowDemo />
              </Bento>
              <Bento className="md:col-span-2" title="Tudo a um atalho" text="Encontre clientes e execute ações sem tirar as mãos do teclado.">
                <CommandDemo />
              </Bento>
              <Bento className="md:col-span-3" title="Acesso sob controle" text="Autenticação JWT, senhas com bcrypt e perfis validados na API, não só na interface.">
                <div className="grid gap-2 sm:grid-cols-3">
                  {[
                    { icon: ShieldCheck, label: "Perfis de acesso" },
                    { icon: Lock, label: "Senhas com bcrypt" },
                    { icon: Command, label: "Sessão com JWT" },
                  ].map(({ icon: Icon, label }) => (
                    <div key={label} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0c1120] p-4 text-sm text-white/75 sm:block">
                      <Icon size={17} className="shrink-0 text-[#a9b8ff] sm:mb-3" />
                      {label}
                    </div>
                  ))}
                </div>
              </Bento>
            </div>
          </section>

          <section id="engenharia" className="scroll-mt-8 border-t border-white/10 bg-[#080d1e]">
            <div className="mx-auto max-w-6xl px-5 py-24">
              <motion.div {...inView} className="max-w-2xl">
                <p className="text-sm font-medium text-[#a9b8ff]">Engenharia</p>
                <h2 className="mt-2 text-balance text-4xl font-semibold tracking-[-0.03em] md:text-5xl">Feito como software de produção.</h2>
                <p className="mt-4 text-lg leading-relaxed text-white/60">
                  Regras de acesso testadas na API, schema versionado em SQL e integração contínua a cada commit.
                </p>
              </motion.div>
              <div className="mt-12">
                <Pipeline />
              </div>
              <motion.div {...inView} className="mt-14 flex flex-col items-center gap-5 rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-transparent px-6 py-14 text-center">
                <GitBranch className="text-[#a9b8ff]" />
                <h2 className="max-w-xl text-balance text-3xl font-semibold tracking-[-0.03em] md:text-4xl">Veja funcionando com 320 clientes de exemplo.</h2>
                <button
                  onClick={openDemo}
                  aria-disabled={entering}
                  className="group inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-[15px] font-medium text-[#0b1020] transition hover:bg-white/90 active:scale-[0.98] aria-disabled:cursor-default aria-disabled:opacity-70 aria-disabled:active:scale-100"
                >
                  {entering ? "Abrindo…" : "Explorar a demonstração"}
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </button>
              </motion.div>
            </div>
          </section>
        </main>
      </div>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 pb-20 text-sm text-white/60">
          <Logo tone="light" />
          <span>Projeto de portfólio. Os dados exibidos são fictícios.</span>
        </div>
      </footer>
      <MotionToggle className="fixed bottom-4 left-4" />
    </div>
  );
}
