import { Icon, useCountUp, type IconName } from '@saccosphere/ui'

interface MetricCardProps {
  label: string
  value: string
  /** With format, the figure rolls up from zero when the card first shows. */
  count?: number
  format?: (n: number) => string
  delta?: string
  /** A small coloured chip beside the label, so each figure is found at a glance. */
  icon?: IconName
  /** The one strong-coloured card on a screen. */
  accent?: boolean
  className?: string
}

export function MetricCard({ label, value, count, format, delta, icon, accent = false, className = '' }: MetricCardProps) {
  const rolled = useCountUp(count ?? 0)
  const display = count != null && format ? format(rolled) : value
  return (
    <div
      className={`rounded-[10px] py-[14px] px-4 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
        accent
          ? 'border-none shadow-lg hover:shadow-xl'
          : 'glass-card bg-surface border border-mid hover:shadow-md'
      } ${className}`}
      style={accent ? { background: 'linear-gradient(135deg, rgb(var(--accent-500)), rgb(var(--accent-700)))' } : undefined}
    >
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <div
          className={`text-[10px] uppercase tracking-[0.04em] font-medium ${
            accent ? 'text-white/60' : 'text-ink-muted'
          }`}
        >
          {label}
        </div>
        {icon && (
          <span aria-hidden="true"
            className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${accent ? 'bg-white/15 text-white' : 'bg-violet-50 text-violet-700'}`}>
            <Icon name={icon} size={15} />
          </span>
        )}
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
