/** Fundo da marca: manchas de luz em movimento lento sobre azul-marinho, animadas só com transform. */
export default function Aurora({ grid = true }: { grid?: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute -left-[12%] -top-[28%] h-[70%] w-[60%] animate-drift rounded-full bg-[#2b4bf2] opacity-60 blur-[110px]" />
      <div className="absolute -right-[10%] -top-[18%] h-[62%] w-[52%] animate-drift-alt rounded-full bg-[#14b8c9] opacity-40 blur-[120px]" />
      <div className="absolute left-[28%] top-[6%] h-[46%] w-[40%] animate-drift rounded-full bg-[#7c4dff] opacity-35 blur-[120px] [animation-delay:-7s]" />
      {grid && (
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            maskImage: "radial-gradient(ellipse 72% 58% at 50% 0%, #000 30%, transparent 100%)",
            WebkitMaskImage: "radial-gradient(ellipse 72% 58% at 50% 0%, #000 30%, transparent 100%)",
          }}
        />
      )}
    </div>
  );
}
