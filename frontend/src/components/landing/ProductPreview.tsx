import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, LayoutDashboard, Search, Users } from "lucide-react";
import { useEffect, useState } from "react";
import AnimatedNumber from "../ui/AnimatedNumber";
import { formatCurrency, formatInteger } from "../../lib/format";
import { useMotionPaused } from "../../lib/motionPause";

// Cena ilustrativa da página inicial; os números reais ficam na demonstração
const LINE = "M0 118 C 40 112, 60 104, 96 100 S 150 92, 188 78 S 250 72, 286 56 S 350 44, 386 34 S 450 20, 500 10";
const AREA = `${LINE} L500 150 L0 150 Z`;
const BARS = [34, 46, 40, 58, 52, 70, 64, 82, 76, 92];

const EVENTS = [
  { who: "Marina Lima", plan: "Pro", amount: "+R$ 149" },
  { who: "Delta Seguros", plan: "Enterprise", amount: "+R$ 499" },
  { who: "Lucas Moreira", plan: "Starter", amount: "+R$ 49" },
  { who: "Kairos Labs", plan: "Pro", amount: "+R$ 149" },
];

export default function ProductPreview() {
  const [tick, setTick] = useState(0);

  const paused = useMotionPaused();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (paused || reduced) return undefined;
    const timer = setInterval(() => setTick((current) => current + 1), 2600);
    return () => clearInterval(timer);
  }, [paused, reduced]);

  const event = EVENTS[tick % EVENTS.length];

  return (
    <div className="relative" role="img" aria-label="Prévia ilustrativa do painel do Nimbus">
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0c1120]/90 shadow-[0_40px_120px_-20px_rgba(43,75,242,0.55)] backdrop-blur">
        <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="ml-3 flex items-center gap-2 rounded-md bg-white/5 px-3 py-1 text-[11px] text-white/50">
            <Search size={11} />
            app.nimbus.dev
          </span>
        </div>

        <div className="grid grid-cols-[148px_1fr] max-md:grid-cols-1">
          <div className="space-y-1 border-r border-white/10 p-3 text-[13px] text-white/60 max-md:hidden">
            <p className="flex items-center gap-2 rounded-lg bg-white/10 px-2.5 py-2 text-white">
              <LayoutDashboard size={14} />
              Visão geral
            </p>
            <p className="flex items-center gap-2 px-2.5 py-2">
              <Users size={14} />
              Clientes
            </p>
          </div>

          <div className="min-w-0 p-4 text-left text-white sm:p-5">
            <p className="text-[13px] text-white/60">Receita recorrente mensal</p>
            <div className="mt-1 flex flex-wrap items-end gap-x-3">
              <AnimatedNumber value={84250 + tick * 149} format={formatCurrency} className="text-4xl font-semibold tracking-tight" />
              <span className="mb-1 inline-flex items-center text-[13px] font-medium text-emerald-400">
                <ArrowUpRight size={15} />
                18,4%
              </span>
            </div>

            <svg viewBox="0 0 500 150" className="mt-4 h-36 w-full" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="preview-wash" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6d8bff" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#6d8bff" stopOpacity="0" />
                </linearGradient>
              </defs>
              <motion.path d={AREA} fill="url(#preview-wash)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2, duration: 0.7 }} />
              <motion.path
                d={LINE}
                fill="none"
                stroke="#8ea2ff"
                strokeWidth="1.75"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.3, ease: "easeInOut", delay: 0.2 }}
              />
            </svg>

            <div className="mt-4 grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="text-[11px] text-white/50">Clientes ativos</p>
                <AnimatedNumber value={1284 + tick} format={formatInteger} className="mt-1 block text-lg font-semibold" />
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="text-[11px] text-white/50">Churn</p>
                <p className="mt-1 text-lg font-semibold">0,93%</p>
              </div>
              <div className="flex items-end gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                {BARS.map((height, index) => (
                  <motion.span
                    key={index}
                    className="flex-1 rounded-t-sm bg-[#8ea2ff]"
                    initial={{ height: 0 }}
                    animate={{ height: `${height * 0.42}px` }}
                    transition={{ delay: 0.5 + index * 0.05, type: "spring", stiffness: 200, damping: 20 }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -right-3 top-16 hidden w-60 lg:block xl:-right-10">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={tick}
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 300, damping: 26 }}
            className="rounded-xl border border-white/15 bg-white/10 p-3 text-left text-white shadow-2xl backdrop-blur-xl"
          >
            <p className="text-[11px] uppercase tracking-wider text-white/50">Nova assinatura</p>
            <div className="mt-1 flex items-center justify-between gap-2 text-sm">
              <span className="truncate font-medium">{event.who}</span>
              <span className="font-medium text-emerald-300">{event.amount}</span>
            </div>
            <p className="text-xs text-white/50">Plano {event.plan}</p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
