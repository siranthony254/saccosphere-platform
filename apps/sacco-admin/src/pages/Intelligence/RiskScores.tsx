import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { intelligence, type RiskVersion } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { formatMoney } from '@saccosphere/config'
import { errorMessage } from '../../hooks/apiErrors'
import { usePermission } from '../../hooks/useCapabilities'

const button = 'rounded bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-50'
const quiet = 'rounded border px-3 py-2 text-sm disabled:opacity-50'
const card = 'rounded-xl border border-border bg-surface p-4 shadow-sm'
type Band = 'HIGH' | 'MEDIUM' | 'LOW'
const BAND_TONE: Record<Band, string> = { HIGH: 'bg-red-50 text-red-700', MEDIUM: 'bg-amber-50 text-amber-700', LOW: 'bg-emerald-50 text-emerald-700' }

const WEIGHT_WORDS: Record<string, string> = {
  late_1_30: '1 to 30 days late', late_31_60: '31 to 60 days late', late_61_90: '61 to 90 days late',
  late_over_90: 'Over 90 days late', missed_each: 'Each missed or late payment (last 6 months)',
  missed_cap: 'Most points for missed payments', savings_falling: 'Deposits fell by half',
  guarantor_cover_below_half: 'Guarantors cover under half', savings_cover_below_quarter: 'Savings cover under a quarter',
}

/** Loans by risk score, each with the reasons behind it. Staff decide what to do. */
export function RiskScores() {
  const [band, setBand] = useState<Band | undefined>('HIGH')
  const [offset, setOffset] = useState(0)
  const data = useQuery({ queryKey: ['intelligence', 'risk-scores', band, offset], queryFn: () => intelligence.riskScores(band, offset), retry: false })
  const [open, setOpen] = useState<string | null>(null)
  return <div className={card + ' grid gap-3'}>
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Loans by risk</h2>
      <div className="flex gap-2">{([undefined, 'HIGH', 'MEDIUM', 'LOW'] as (Band | undefined)[]).map(b =>
        <button key={b ?? 'all'} className={b === band ? button : quiet} onClick={() => { setBand(b); setOffset(0) }}>{b ? b[0] + b.slice(1).toLowerCase() : 'All'}</button>)}</div></div>
    {data.isLoading && <p className="text-sm">Loading…</p>}
    {data.error && <p role="alert" className="text-sm text-red-700">{errorMessage(data.error)}</p>}
    {data.data && data.data.results.length === 0 && <p className="text-sm text-ink-muted">No loans in this group.</p>}
    {data.data && data.data.results.length > 0 && <ul className="grid gap-2">{data.data.results.map(row => <li key={row.loan_id} className="rounded border p-2">
      <button className="flex w-full flex-wrap items-center gap-3 text-left text-sm" aria-expanded={open === row.loan_id}
        onClick={() => setOpen(open === row.loan_id ? null : row.loan_id)}>
        <span className={'rounded-full px-2 py-0.5 text-xs ' + BAND_TONE[row.band]}>{row.score}</span>
        <span className="font-medium">{row.member_name || row.member_number}</span>
        <span className="text-ink-muted">{row.member_number}{row.branch ? ' · ' + row.branch : ''}</span>
        <span className="ml-auto">{formatMoney(row.balance)}</span>
      </button>
      {open === row.loan_id && <ul className="mt-2 list-disc pl-5 text-sm">{row.reasons.length === 0
        ? <li>No warning signs.</li>
        : row.reasons.map((r, i) => <li key={i}>{r.reason}{r.points != null ? ` (+${r.points})` : ''}</li>)}</ul>}
    </li>)}</ul>}
    {data.data && data.data.count > 100 && <div className="flex items-center gap-2 text-sm">
      <button className={quiet} disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 100))}>Previous</button>
      <span>{offset + 1}–{Math.min(offset + 100, data.data.count)} of {data.data.count}</span>
      <button className={quiet} disabled={offset + 100 >= data.data.count} onClick={() => setOffset(offset + 100)}>Next</button></div>}
  </div>
}

/** Rule points and the statistical model. Every change waits for a second person. */
export function RiskSettings() {
  const client = useQueryClient()
  const canView = usePermission('INTELLIGENCE_VIEW')
  const data = useQuery({ queryKey: ['intelligence', 'risk-model'], queryFn: intelligence.riskModel, retry: false, enabled: canView })
  const [weights, setWeights] = useState<Record<string, number> | null>(null)
  const [share, setShare] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const propose = useMutation({
    mutationFn: (action: 'TRAIN' | 'WEIGHTS') => intelligence.proposeRisk(action === 'TRAIN' ? { action, reason }
      : { action, reason, rule_weights: weights ?? undefined, blend_model_share: share ?? undefined }),
    onSuccess: () => { setWeights(null); setShare(null); setReason(''); client.invalidateQueries({ queryKey: ['intelligence', 'risk-model'] }) },
  })
  if (!data.data) return data.error ? <p role="alert" className="text-sm text-red-700">{errorMessage(data.error)}</p> : null
  const model = data.data
  const inForce = model.in_force
  const current = weights ?? inForce?.rule_weights ?? model.default_rule_weights
  const pending = model.versions.find(v => v.status === 'PENDING_APPROVAL')
  return <div className={card + ' grid gap-3'}>
    <h2 className="font-semibold">How scores are worked out</h2>
    <RedWarning>{model.warning}</RedWarning>
    <p className="text-sm">{inForce ? `Version ${inForce.number} is in use${inForce.has_model ? ', with the statistical model' : ', rule points only'}. ` : 'The default rule points are in use. '}
      Bands: {model.bands.map(b => `${b.band.toLowerCase()} from ${b.from}`).join(', ')}.
      The model needs {model.min_sample} past observations, with at least {model.min_each_outcome} loans that fell behind.</p>
    {inForce && <TrainingSummary version={inForce} />}
    {pending && <p className="rounded bg-amber-50 p-2 text-sm text-amber-800">Version {pending.number} is waiting for a second person in Maker-Checker: {pending.reason}</p>}
    {model.can_manage && !pending && <>
      <div className="grid gap-2 md:grid-cols-2">{Object.entries(current).map(([key, value]) =>
        <label key={key} className="grid grid-cols-[1fr_80px] items-center gap-2 text-sm"><span>{WEIGHT_WORDS[key] ?? key}</span>
          <input className="rounded border p-1.5" type="number" min={0} max={100} value={value}
            onChange={e => setWeights({ ...current, [key]: Number(e.target.value) })} /></label>)}
        <label className="grid grid-cols-[1fr_80px] items-center gap-2 text-sm"><span>Model share of the score (0 to 1)</span>
          <input className="rounded border p-1.5" inputMode="decimal" value={share ?? inForce?.blend_model_share ?? '0.50'} onChange={e => setShare(e.target.value)} /></label>
      </div>
      <input className="rounded border p-2 text-sm" placeholder="Why (required)" value={reason} onChange={e => setReason(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <button className={button} disabled={!reason.trim() || (!weights && !share) || propose.isPending} onClick={() => propose.mutate('WEIGHTS')}>Ask to change the points</button>
        <button className={quiet} disabled={!reason.trim() || propose.isPending} onClick={() => propose.mutate('TRAIN')}>Retrain the model on our history</button>
      </div>
    </>}
    {propose.error && <p role="alert" className="text-sm text-red-700">{errorMessage(propose.error)}</p>}
    {propose.data && <TrainingSummary version={propose.data} />}
  </div>
}

function TrainingSummary({ version }: { version: RiskVersion }) {
  const t = version.training as { observations?: number; fell_behind?: number; holdout_auc?: number | null; usable?: boolean; reason?: string }
  if (t.observations == null) return null
  return <p className="text-xs text-ink-muted">Trained on {t.observations} observations ({t.fell_behind} fell behind).
    {t.usable ? ` Accuracy on held-back loans (AUC): ${t.holdout_auc ?? '—'}.` : ' ' + (t.reason ?? 'Not enough history yet.')}</p>
}
