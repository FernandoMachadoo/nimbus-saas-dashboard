import { useReducedMotion } from "framer-motion";
import { Pause, Play } from "lucide-react";
import { toggleMotionPause, useMotionPaused } from "../../lib/motionPause";

export default function MotionToggle({ className = "" }: { className?: string }) {
  const paused = useMotionPaused();
  const reduced = useReducedMotion();
  // Com movimento reduzido não há animação contínua para pausar
  if (reduced) return null;
  const label = paused ? "Retomar animações" : "Pausar animações";

  return (
    <button
      type="button"
      onClick={toggleMotionPause}
      aria-label={label}
      title={label}
      className={`z-40 grid h-10 w-10 place-items-center rounded-full border border-white/25 bg-[#0c1120]/90 text-white transition hover:bg-[#1a2238] ${className}`}
    >
      {paused ? <Play size={15} /> : <Pause size={15} />}
    </button>
  );
}
