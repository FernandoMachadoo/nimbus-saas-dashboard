export default function EmptyState({ title, hint, className = "" }: { title: string; hint?: string; className?: string }) {
  return (
    <div className={`grid h-full min-h-40 place-items-center rounded-xl border border-dashed border-line px-4 py-8 text-center ${className}`}>
      <div>
        <p className="text-sm font-medium">{title}</p>
        {hint && <p className="mt-1 text-[13px] text-ink-3">{hint}</p>}
      </div>
    </div>
  );
}
