/** Decorative vertical strokes taken from the Sawa logo. */
const heights = [38, 52, 44, 66, 58, 80, 72, 92];

export function Bars({ animated = false, className = "" }: { animated?: boolean; className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none flex items-end gap-3 ${className}`}>
      {heights.map((h, i) => (
        <span
          key={i}
          className={`block w-3 rounded-full bg-white/[0.07] sm:w-4 ${animated ? "rise-bar" : ""}`}
          style={{ height: `${h}%`, ["--i" as string]: i }}
        />
      ))}
    </div>
  );
}
