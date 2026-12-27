import type { ReactNode } from 'react'

/**
 * A grey block standing in for content that is still loading. It pulses
 * gently (still for people who ask their device for less motion) and is
 * hidden from screen readers; put one "Loading…" status near a group of them.
 */
export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden className={`block rounded-md bg-ink-faint/25 animate-pulse motion-reduce:animate-none ${className}`} />
}

/** Rows of placeholder bars for a table that is loading. */
export function SkeletonRows({ columns, rows = 4 }: { columns: number; rows?: number }) {
  return <>
    {Array.from({ length: rows }, (_, r) => (
      <tr key={r} aria-hidden>
        {Array.from({ length: columns }, (_, c) => (
          <td key={c} className="px-3 py-3">
            <Skeleton className={`h-3 ${c === 0 ? 'w-3/4' : (r + c) % 3 === 0 ? 'w-1/3' : 'w-1/2'}`} />
          </td>
        ))}
      </tr>
    ))}
  </>
}

/**
 * What a list or table shows when it has nothing in it: a small drawing, the
 * message, and an optional next step. The drawing is decoration only.
 */
export function EmptyState({ title, hint, action, compact = false }: {
  title: string
  hint?: string
  action?: ReactNode
  compact?: boolean
}) {
  return (
    <div className={`flex flex-col items-center text-center ${compact ? 'gap-1.5 py-5' : 'gap-2 py-8'}`}>
      <svg aria-hidden width={compact ? 56 : 72} height={compact ? 44 : 56} viewBox="0 0 72 56" fill="none">
        <rect className="empty-art-tint" x="10" y="14" width="52" height="34" rx="8" fill="rgb(var(--accent-100))" />
        <rect x="16" y="8" width="40" height="30" rx="6" className="empty-art-paper" fill="white" stroke="rgb(var(--accent-300))" strokeWidth="1.5" />
        <rect x="22" y="15" width="20" height="3" rx="1.5" fill="rgb(var(--accent-300))" />
        <rect className="empty-art-tint" x="22" y="22" width="28" height="3" rx="1.5" fill="rgb(var(--accent-200))" />
        <rect className="empty-art-tint" x="22" y="29" width="14" height="3" rx="1.5" fill="rgb(var(--accent-200))" />
        <path className="empty-art-tint" d="M10 34h16l3 5h14l3-5h16v6a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8v-6Z" fill="rgb(var(--accent-200))" />
        <circle cx="61" cy="9" r="2" fill="rgb(var(--accent-400))" />
        <circle cx="66" cy="16" r="1.2" fill="rgb(var(--accent-300))" />
      </svg>
      <div className="text-sm font-medium text-ink">{title}</div>
      {hint && <div className="max-w-sm text-xs text-ink-muted">{hint}</div>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  )
}

/**
 * A short stack of placeholder bars for a card or section that is loading,
 * with one hidden "Loading…" status so screen readers still hear it.
 */
export function LoadingBlock({ lines = 3, className = '' }: { lines?: number; className?: string }) {
  const widths = ['w-2/3', 'w-11/12', 'w-1/2', 'w-5/6', 'w-1/3']
  return (
    <div role="status" className={`space-y-2.5 py-2 ${className}`}>
      <span className="sr-only">Loading…</span>
      {Array.from({ length: lines }, (_, i) => <Skeleton key={i} className={`h-3 ${widths[i % widths.length]}`} />)}
    </div>
  )
}
