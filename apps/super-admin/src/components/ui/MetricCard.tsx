import { useCountUp } from '@saccosphere/ui'

interface MetricCardProps {
  label: string
  value: string
  /** With format, the figure rolls up from zero when the card first shows. */
  count?: number
  format?: (n: number) => string
  delta?: string
  accent?: boolean
  className?: string
}

export function MetricCard({ label, value, count, format, delta, accent = false, className = '' }: MetricCardProps) {
  const rolled = useCountUp(count ?? 0)
  const display = count != null && format ? format(rolled) : value
  return (
    <div
      className={`rounded-[10px] py-[14px] px-4 ${
        accent
          ? 'border-none shadow-lg'
          : 'bg-surface border border-mid'
      } ${className}`}
      style={accent ? { background: 'linear-gradient(135deg, rgb(var(--accent-500)), rgb(var(--accent-700)))' } : undefined}
    >
      <div
        className={`text-[10px] mb-1.5 uppercase tracking-[0.04em] font-medium ${
          accent ? 'text-white/60' : 'text-ink-muted'
        }`}
      >
        {label}
      </div>
      <div className={`text-[22px] font-semibold leading-none mb-1 tabular-nums ${accent ? 'text-white' : 'text-ink'}`} aria-label={value}>
        <span aria-hidden="true">{display}</span>
      </div>
      {delta && (
        <div className={`text-[11px] ${accent ? 'text-mint-300' : 'text-mint-700'}`}>{delta}</div>
      )}
    </div>
  )
}
