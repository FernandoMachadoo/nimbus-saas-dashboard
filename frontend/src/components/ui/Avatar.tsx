import { hueFor, initials } from "../../lib/format";

const SIZES = { sm: "h-7 w-7 text-[10px]", md: "h-9 w-9 text-xs", lg: "h-14 w-14 text-lg" };

export default function Avatar({ name, size = "md" }: { name: string; size?: keyof typeof SIZES }) {
  const hue = hueFor(name);
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full font-semibold text-white ${SIZES[size]}`}
      style={{ background: `linear-gradient(135deg, hsl(${hue} 55% 31%), hsl(${(hue + 42) % 360} 60% 23%))` }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
