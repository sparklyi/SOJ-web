/** Fine construction lines repeat the arc and solar centre of the Dawn mark. */
export function DraftingArt({ className }: { className?: string }) {
  return (
    <svg aria-hidden className={className} viewBox="0 0 360 162" fill="none">
      <g stroke="currentColor" strokeWidth=".8">
        {Array.from({ length: 18 }, (_, i) => (
          <path
            key={i}
            opacity={0.22 + i * 0.032}
            d={`M${i * 4 - 12} 174 Q${100 - i * 1.75} ${80 - i * 4} ${192 + i * 2} ${122 - i * 4.1} T390 ${13 + i * 4.5}`}
          />
        ))}
        <circle cx="256" cy="70" r="55" strokeDasharray="2 4" opacity=".48" />
        <circle cx="256" cy="70" r="39" opacity=".42" />
        <path d="M256 0v162M188 70h150" strokeDasharray="3 5" opacity=".5" />
      </g>
      <circle cx="256" cy="70" r="15" fill="currentColor" />
      <path d="m206 42 5 0m-2.5-2.5v5m99 47h5m-2.5-2.5v5M70 86h7m-3.5-3.5v7" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}
