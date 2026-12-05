import { animate, useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";

interface Props {
  value: number;
  format: (value: number) => string;
  className?: string;
}

/** Conta do valor anterior até o novo, escrevendo direto no DOM para não re-renderizar a cada frame. */
export default function AnimatedNumber({ value, format, className }: Props) {
  const node = useRef<HTMLSpanElement>(null);
  const previous = useRef(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    const element = node.current;
    if (!element) return undefined;

    if (reduced) {
      element.textContent = format(value);
      previous.current = value;
      return undefined;
    }

    const controls = animate(previous.current, value, {
      duration: 1.1,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        element.textContent = format(latest);
      },
    });
    previous.current = value;
    return () => controls.stop();
  }, [value, format, reduced]);

  return (
    <span ref={node} className={className}>
      {format(0)}
    </span>
  );
}
