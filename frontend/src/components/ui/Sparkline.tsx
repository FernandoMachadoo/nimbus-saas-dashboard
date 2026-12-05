import { motion } from "framer-motion";

const WIDTH = 120;
const HEIGHT = 36;
const INSET = 4;

export default function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (index: number) => (index / (values.length - 1)) * (WIDTH - INSET * 2) + INSET;
  const y = (value: number) => HEIGHT - INSET - ((value - min) / span) * (HEIGHT - INSET * 2);
  const path = values.map((value, index) => `${index === 0 ? "M" : "L"}${x(index)} ${y(value)}`).join(" ");
  const last = values[values.length - 1];

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-9 w-[88px] shrink-0 overflow-visible sm:w-[120px]" aria-hidden="true">
      <motion.path
        d={path}
        fill="none"
        stroke="var(--series-1)"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
      />
      <motion.circle
        cx={x(values.length - 1)}
        cy={y(last)}
        r={4}
        fill="var(--series-1)"
        stroke="var(--surface)"
        strokeWidth={2}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.9, type: "spring", stiffness: 400, damping: 20 }}
      />
    </svg>
  );
}
