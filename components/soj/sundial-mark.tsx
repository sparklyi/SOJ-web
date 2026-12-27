const arc = "M8 67C-5 22 60 -17 87 21C43 -2 11 60 52 66C25 70 17 55 19 37Z";

export function SundialMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" width={size} height={size} aria-hidden fill="var(--color-soj-text)">
      <g transform="rotate(-8 50 50)">
        <path d={arc} />
        <path d={arc} transform="rotate(180 50 50)" />
        <circle cx="50" cy="50" r="9" fill="var(--color-soj-solar)" />
      </g>
    </svg>
  );
}
