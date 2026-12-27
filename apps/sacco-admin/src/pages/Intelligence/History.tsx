import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { intelligence } from '@saccosphere/api-client'
import { availableApis } from '@saccosphere/schemas'
import { RedWarning } from '@saccosphere/ui'
import { formatMoney } from '@saccosphere/config'
import { errorMessage } from '../../hooks/apiErrors'

const card = 'rounded-xl border border-border bg-surface p-4 shadow-sm'
const th = 'px-2 py-1.5 text-left text-xs font-semibold text-ink-muted'
const td = 'px-2 py-1.5 text-sm'
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

type Row = Record<string, unknown>
const list = (value: unknown) => (Array.isArray(value) ? value : []) as Row[]
const money = (value: unknown) => value == null ? '—' : formatMoney(String(value))
const pct = (value: unknown) => value == null ? '—' : `${String(value)}%`

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return <div className="overflow-x-auto"><table className="w-full">
    <thead><tr className="border-b">{head.map(h => <th key={h} className={th}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((row, i) => <tr key={i} className="border-b last:border-0">{row.map((cell, j) => <td key={j} className={td}>{cell}</td>)}</tr>)}</tbody>
  </table></div>
}

function Pattern({ kind, data }: { kind: string; data: Row }) {
  if (kind === 'ARREARS_BY_PRODUCT') return <Table head={['Product', 'Loans', 'Outstanding', 'In arrears', 'Share late']}
    rows={list(data.products).map(p => [String(p.product), String(p.loans), money(p.outstanding), money(p.in_arrears), pct(p.arrears_pct)])} />
  if (kind === 'BOOK_MIX') return <Table head={['Class', 'Loans', 'Outstanding', 'Share']}
    rows={list(data.classes).map(c => [String(c.classification), String(c.loans), money(c.outstanding), pct(c.share_pct)])} />
  if (kind === 'LENDING_SEASON') return <Table head={['Month', 'Years on record', 'Average lent', 'Average repaid']}
    rows={list(data.months).filter(m => Number(m.years_on_record) > 0)
      .map(m => [MONTHS[Number(m.month) - 1], String(m.years_on_record), money(m.average_lent), money(m.average_repaid)])} />
  if (kind === 'CASH_BY_DAY') return <Table head={['Day of month', 'Average deposits', 'Average withdrawals']}
    rows={list(data.days).map(d => [String(d.day), money(d.average_deposits), money(d.average_withdrawals)])} />
  if (kind === 'MEMBERS') return <div className="grid gap-1 text-sm">
    <p>{String(data.members)} members; {String(data.joined_in_month)} joined that month.</p>
    <Table head={['Status', 'Members']} rows={Object.entries((data.by_status ?? {}) as Record<string, number>).map(([s, n]) => [s, String(n)])} />
  </div>
  return null
}

/** F-41: patterns kept from the SACCO's own history. Worked out monthly, without AI. */
export function History() {
  const data = useQuery({ queryKey: ['intelligence', 'patterns'], queryFn: intelligence.patterns, retry: false,
    enabled: !!availableApis.intelligenceHistory })
  if (!availableApis.intelligenceHistory) return null
  return <section className="grid gap-3">
    <header className="grid gap-1">
      <h2 className="font-semibold">Patterns from your history</h2>
      <p className="text-sm text-ink-muted">Worked out once a month from your own records and kept, so they grow richer over time.
        Totals and shares only: any group smaller than {data.data?.min_group ?? 10} is shown as Other.</p>
    </header>
    {data.error && <p role="alert" className="text-sm text-red-700">{errorMessage(data.error)}</p>}
    {data.data && data.data.results.length === 0 && <p className="text-sm text-ink-muted">No patterns yet. The first are worked out early next month.</p>}
    <div className="grid gap-4 md:grid-cols-2">
      {data.data?.results.map(row => <div key={row.kind} className={card + ' grid gap-2'}>
        <h3 className="text-sm font-semibold">{row.label}</h3>
        <p className="text-xs text-ink-muted">Up to {row.month.slice(0, 7)}</p>
        <Pattern kind={row.kind} data={row.data} />
      </div>)}
    </div>
  </section>
}

/** F-41: what happened to the loans scored each month, 90 days later. */
export function RiskProof() {
  const data = useQuery({ queryKey: ['intelligence', 'proof'], queryFn: intelligence.riskProof, retry: false,
    enabled: !!availableApis.intelligenceHistory })
  if (!availableApis.intelligenceHistory) return null
  return <div className={card + ' grid gap-2'}>
    <h2 className="font-semibold">Did the warnings come true?</h2>
    <p className="text-sm text-ink-muted">Loans scored on the first run of each month, and how many were more than 30 days late 90 days later.</p>
    {data.data?.warning && <RedWarning>{data.data.warning}</RedWarning>}
    {data.error && <p role="alert" className="text-sm text-red-700">{errorMessage(data.error)}</p>}
    {data.data && data.data.results.length === 0 && <p className="text-sm text-ink-muted">Nothing kept yet.</p>}
    {data.data && data.data.results.length > 0 && <Table head={['Scored on', 'High: fell behind', 'Medium: fell behind', 'Low: fell behind']}
      rows={data.data.results.map(r => [r.scored_on, ...(['HIGH', 'MEDIUM', 'LOW'] as const).map(band => {
        const cell = r.bands.find(b => b.band === band)
        if (!cell || cell.loans === 0) return '—'
        if (cell.fell_behind === null) return `${cell.loans} loans, waiting`
        return `${cell.fell_behind} of ${cell.loans - cell.waiting} (${cell.fell_behind_pct}%)`
      })])} />}
  </div>
}
