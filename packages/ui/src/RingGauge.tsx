import { useEffect, useState } from 'react'

const TONES = {
  good: { stroke: '#059669', track: 'rgba(5,150,105,0.14)' },
  warn: { stroke: '#D97706', track: 'rgba(217,119,6,0.14)' },
  bad: { stroke: '#DC2626', track: 'rgba(220,38,38,0.14)' },
} as const

export type RingTone = keyof typeof TONES

/**
 * A ring that fills to a percentage, with the figure in the middle. The ring
 * eases to its value when it first shows (instantly for people who ask their
 * device for less motion). Screen readers get the label and figure as text.
 */
export function RingGauge({ percent, label, tone = 'good', size = 76, display }: {
  percent: number
  label: string
  tone?: RingTone
  size?: number
  /** Text in the middle; defaults to the rounded percentage. */
  display?: string
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0))
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(clamped))
    return () => cancelAnimationFrame(frame)
  }, [clamped])
  const stroke = 7
  const r = (size - stroke) / 2
  const circumference = 2 * Math.PI * r
  const colours = TONES[tone]
  const text = display ?? `${Math.round(clamped)}%`
  return (
    <div className="ring-gauge relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${text}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colours.track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={colours.stroke}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - shown / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="motion-safe:transition-[stroke-dashoffset] motion-safe:duration-1000 motion-safe:ease-out"
        />
      </svg>
      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-[13px] font-semibold text-ink tabular-nums">
        {text}
      </span>
    </div>
  )
}

/** A thin bar showing how far one amount is towards another. */
export function ProgressBar({ percent, label, tone = 'good' }: { percent: number; label: string; tone?: RingTone }) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0))
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(clamped))
    return () => cancelAnimationFrame(frame)
  }, [clamped])
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped)}
      className="h-2 w-full overflow-hidden rounded-full" style={{ background: TONES[tone].track }}>
      <div className="h-full rounded-full motion-safe:transition-[width] motion-safe:duration-1000 motion-safe:ease-out"
        style={{ width: `${shown}%`, background: TONES[tone].stroke }} />
    </div>
  )
}
