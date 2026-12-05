import { useId } from "react";

export default function Logo({ tone = "auto" }: { tone?: "auto" | "light" }) {
  // O id é único por instância: um gradiente definido em elemento oculto não pintaria os demais
  const gradient = useId();
  return (
    <span className={`inline-flex items-center gap-2 text-[15px] font-semibold tracking-tight ${tone === "light" ? "text-white" : ""}`}>
      <svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7c93ff" />
            <stop offset="1" stopColor="#2b4bf2" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="8" fill={`url(#${gradient})`} />
        <path d="M10 22V10l12 12V10" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Nimbus
    </span>
  );
}
