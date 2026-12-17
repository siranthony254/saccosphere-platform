/** Re-drawn from the Sawa mark. Swap for the original artwork in /public when available. */
export function LogoMark({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Sawa Sacco logo">
      <circle cx="32" cy="32" r="32" fill="#d9282f" />
      {[24, 32, 40].map((x) => (
        <g key={x}>
          <rect x={x - 1.5} y="7" width="3" height="13" rx="1.5" fill="#fff" />
          <rect x={x - 1.5} y="44" width="3" height="13" rx="1.5" fill="#fff" />
        </g>
      ))}
      <text x="32" y="38.5" textAnchor="middle" fontFamily="Figtree Variable, system-ui, sans-serif" fontWeight="800" fontSize="17" fill="#fff" letterSpacing="-0.5">
        sawa
      </text>
    </svg>
  );
}
