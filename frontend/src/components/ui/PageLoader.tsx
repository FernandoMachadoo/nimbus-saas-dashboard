export default function PageLoader({ fullScreen = true }: { fullScreen?: boolean }) {
  return (
    <div className={`grid place-items-center text-sm text-ink-3 ${fullScreen ? "min-h-screen bg-bg" : "min-h-[50vh]"}`} role="status">
      Carregando…
    </div>
  );
}
