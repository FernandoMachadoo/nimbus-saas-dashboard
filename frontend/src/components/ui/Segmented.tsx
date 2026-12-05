import { motion } from "framer-motion";
import { useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

interface Option<T> {
  value: T;
  label: string;
}

interface Props<T> {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

export default function Segmented<T extends string | number>({ options, value, onChange, label }: Props<T>) {
  const buttons = useRef(new Map<T, HTMLButtonElement>());
  const [pill, setPill] = useState({ x: 0, width: 0 });

  // A marca é um elemento só, movido por medida: layoutId travaria a saída de quem estiver em AnimatePresence
  useLayoutEffect(() => {
    const measure = () => {
      const button = buttons.current.get(value);
      if (button) setPill({ x: button.offsetLeft, width: button.offsetWidth });
    };
    measure();
    document.fonts?.ready.then(measure);
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [value]);

  // Padrão de radiogroup: um único ponto de tabulação e setas para escolher
  function handleKey(event: KeyboardEvent, index: number) {
    const last = options.length - 1;
    let next: number;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = index === 0 ? last : index - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else return;
    event.preventDefault();
    onChange(options[next].value);
    buttons.current.get(options[next].value)?.focus();
  }

  return (
    <div role="radiogroup" aria-label={label} className="relative inline-flex max-w-full rounded-xl border border-line bg-surface-2 p-1">
      <motion.span
        className="absolute bottom-1 left-0 top-1 rounded-lg bg-pill shadow-card ring-1 ring-pill-line"
        initial={false}
        animate={pill}
        transition={{ type: "spring", stiffness: 500, damping: 38 }}
      />
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(node) => {
              if (node) buttons.current.set(option.value, node);
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onKeyDown={(event) => handleKey(event, index)}
            onClick={() => onChange(option.value)}
            className={`relative whitespace-nowrap rounded-lg px-2 py-1.5 min-[400px]:px-3 text-[13px] font-medium transition-colors ${
              selected ? "text-ink" : "text-ink-3 hover:text-ink-2"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
