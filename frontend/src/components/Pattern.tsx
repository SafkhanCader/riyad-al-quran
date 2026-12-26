import { useId } from "react";
import { cx } from "./ui";

/** Eight-point star (khatam) tiling. `density` changes the star size, so each age group has its own tile. */
export function Pattern({ className, density = 72, stroke = 1.25 }: { className?: string; density?: number; stroke?: number }) {
  const id = useId();
  const c = 36, r = 17;
  return (
    <svg aria-hidden className={cx("pointer-events-none absolute inset-0 size-full", className)}>
      <defs>
        <pattern id={id} width={density} height={density} patternUnits="userSpaceOnUse" viewBox="0 0 72 72">
          <g fill="none" stroke="currentColor" strokeWidth={stroke}>
            <rect x={c - r} y={c - r} width={r * 2} height={r * 2} />
            <rect x={c - r} y={c - r} width={r * 2} height={r * 2} transform={`rotate(45 ${c} ${c})`} />
            <path d="M36 0v12M36 60v12M0 36h12M60 36h12M0 0l19 19M72 0L53 19M0 72l19-19M72 72L53 53" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

export const Star = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden>
    <g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round">
      <rect x="11" y="11" width="26" height="26" /><rect x="11" y="11" width="26" height="26" transform="rotate(45 24 24)" />
    </g>
    <circle cx="24" cy="24" r="4" fill="currentColor" />
  </svg>
);
