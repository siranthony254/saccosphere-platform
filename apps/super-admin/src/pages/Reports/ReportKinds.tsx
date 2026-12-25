import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { reportArchive, type KindInput, type ReportKind } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'

const input = 'rounded border p-2 text-sm'
const button = 'rounded bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-50'
const message = (e: unknown) => (e as Error | null)?.message ?? ''
const size = (bytes: number) => bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.round(bytes / 1024) + ' KB'
type Choice = { code: string; label: string }

/** F-19: the shared kinds of past report SACCOs can keep, and how many each SACCO keeps (never the files). */
export function ReportKinds() {
  const cache = useQueryClient()
  const kinds = useQuery({ queryKey: ['report-kinds'], queryFn: reportArchive.platform.kinds })
  const summary = useQuery({ queryKey: ['report-kinds', 'summary'], queryFn: reportArchive.platform.summary })
  const refresh = () => cache.invalidateQueries({ queryKey: ['report-kinds'] })
  const [editing, setEditing] = useState<string | null>(null)

  return <section className="grid gap-5 p-6">
    <header className="grid gap-1">
      <h1 className="text-xl font-semibold">Past report kinds</h1>
      <p className="text-sm text-ink-muted">SACCOs keep the reports they made before SaccoSphere in their own archive. Here you choose the kinds they pick from, who each kind is offered to and which headline figures they may note. Every change is sent to the SACCO admins it concerns.</p>
    </header>
    {(kinds.data?.warnings ?? []).map(w => <RedWarning key={w}>{w}</RedWarning>)}
    <RedWarning>The regulators' report formats are not public and may change. Kinds and figures here are labels for filing, not the official formats.</RedWarning>
    {kinds.error && <p role="alert" className="text-sm text-red-700">{message(kinds.error)}</p>}

    {kinds.data && <section className="grid gap-2 rounded border bg-white p-4 text-sm">
      <h2 className="font-semibold">Shared kinds</h2>
      <ul className="grid divide-y">
        {kinds.data.kinds.map(k => <li key={k.id} className="py-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-medium">{k.name}</span>{!k.active && <span className="ml-2 text-red-700">hidden</span>}
              <div className="text-xs text-ink-muted">
                {k.recipient ? `Goes to ${k.recipient}. ` : ''}
                Offered to {who(k, kinds.data.organisation_types, kinds.data.sectors)}.
                {k.figures.length ? ` Figures: ${k.figures.map(f => f.label).join(', ')}.` : ''}
              </div>
            </div>
            <button className="underline" onClick={() => setEditing(editing === k.id ? null : k.id)}>{editing === k.id ? 'Close' : 'Change'}</button>
          </div>
          {editing === k.id && <KindForm kind={k} orgTypes={kinds.data.organisation_types} sectors={kinds.data.sectors}
            onSave={body => reportArchive.platform.changeKind(k.id, body)} onDone={() => { setEditing(null); refresh() }} />}
        </li>)}
      </ul>
      <details className="mt-2">
        <summary className="cursor-pointer font-medium">Add a shared kind</summary>
        <KindForm orgTypes={kinds.data.organisation_types} sectors={kinds.data.sectors}
          onSave={body => reportArchive.platform.addKind(body)} onDone={refresh} />
      </details>
    </section>}

    {kinds.data && kinds.data.sacco_kinds.length > 0 && <section className="grid gap-2 rounded border bg-white p-4 text-sm">
      <h2 className="font-semibold">Kinds SACCOs added for themselves</h2>
      <p className="text-ink-muted">If several SACCOs add the same kind, consider making it a shared kind.</p>
      <ul className="list-disc pl-5">
        {kinds.data.sacco_kinds.map(k => <li key={k.id}>{k.name} · {k.sacco_name}{k.active ? '' : ' (hidden)'}</li>)}
      </ul>
    </section>}

    <section className="grid gap-2 rounded border bg-white p-4 text-sm">
      <h2 className="font-semibold">What SACCOs keep</h2>
      <p className="text-ink-muted">Counts only. SaccoSphere staff cannot open a SACCO's past reports.</p>
      {summary.data && summary.data.saccos.length === 0 && <p>No SACCO has kept a past report yet.</p>}
      {summary.data && summary.data.saccos.length > 0 && <div className="overflow-x-auto"><table className="w-full text-left">
        <thead className="text-xs uppercase text-ink-muted"><tr><th className="p-2">SACCO</th><th className="p-2">Reports</th><th className="p-2">By kind</th><th className="p-2">Latest period</th><th className="p-2">Space</th></tr></thead>
        <tbody>{summary.data.saccos.map(s => <tr key={s.sacco_id} className="border-t align-top">
          <td className="p-2">{s.sacco_name}</td><td className="p-2">{s.reports}</td>
          <td className="p-2 text-xs">{Object.entries(s.by_kind).map(([name, n]) => <div key={name}>{name}: {n}</div>)}</td>
          <td className="p-2">{s.latest_period_end ?? ''}</td><td className="p-2">{size(s.size_bytes)}</td>
        </tr>)}</tbody>
      </table></div>}
    </section>
  </section>
}

function who(k: ReportKind, orgTypes: Choice[], sectors: Choice[]) {
  const label = (list: Choice[], codes: string[]) => codes.map(c => list.find(x => x.code === c)?.label ?? c).join(', ')
  const parts = [
    k.organisation_types.length ? label(orgTypes, k.organisation_types) : 'every organisation type',
    k.sectors.length ? `in ${label(sectors, k.sectors)}` : '',
  ]
  return parts.filter(Boolean).join(' ')
}

function KindForm({ kind, orgTypes, sectors, onSave, onDone }: {
  kind?: ReportKind; orgTypes: Choice[]; sectors: Choice[]; onSave: (body: KindInput) => Promise<unknown>; onDone: () => void
}) {
  const [name, setName] = useState(kind?.name ?? '')
  const [recipient, setRecipient] = useState(kind?.recipient ?? '')
  const [description, setDescription] = useState(kind?.description ?? '')
  const [types, setTypes] = useState<string[]>(kind?.organisation_types ?? [])
  const [sectorList, setSectorList] = useState<string[]>(kind?.sectors ?? [])
  const [figures, setFigures] = useState(kind?.figures.map(f => f.label).join(', ') ?? '')
  const [active, setActive] = useState(kind?.active ?? true)
  const save = useMutation({
    mutationFn: () => {
      const labels = figures.split(',').map(s => s.trim()).filter(Boolean)
      // Keep existing keys for figures whose label is unchanged, so saved values still match.
      const body: KindInput = {
        name, recipient, description, organisation_types: types, sectors: sectorList, active,
        figures: labels.map(label => ({ label, key: kind?.figures.find(f => f.label === label)?.key })),
      }
      return onSave(body)
    },
    onSuccess: onDone,
  })
  const flip = (list: string[], code: string) => list.includes(code) ? list.filter(c => c !== code) : [...list, code]

  return <div className="mt-2 grid gap-2 rounded bg-gray-50 p-3">
    <div className="grid gap-2 md:grid-cols-2">
      <label className="grid gap-1">Name<input className={input} value={name} onChange={e => setName(e.target.value)} /></label>
      <label className="grid gap-1">Usually goes to (optional)<input className={input} placeholder="For example: SASRA" value={recipient} onChange={e => setRecipient(e.target.value)} /></label>
    </div>
    <label className="grid gap-1">What it holds<input className={input} value={description} onChange={e => setDescription(e.target.value)} /></label>
    <label className="grid gap-1">Headline figures, separated by commas (optional)
      <input className={input} placeholder="For example: Total assets (KES), Members" value={figures} onChange={e => setFigures(e.target.value)} />
    </label>
    <fieldset className="flex flex-wrap gap-3"><legend className="mb-1">Organisation types (none ticked = all)</legend>
      {orgTypes.map(t => <label key={t.code} className="flex items-center gap-1"><input type="checkbox" checked={types.includes(t.code)} onChange={() => setTypes(v => flip(v, t.code))} />{t.label}</label>)}
    </fieldset>
    <fieldset className="flex flex-wrap gap-3"><legend className="mb-1">Sectors (none ticked = all)</legend>
      {sectors.map(t => <label key={t.code} className="flex items-center gap-1"><input type="checkbox" checked={sectorList.includes(t.code)} onChange={() => setSectorList(v => flip(v, t.code))} />{t.label}</label>)}
    </fieldset>
    {kind && <label className="flex items-center gap-2"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} />Offered for new uploads (reports already kept stay either way)</label>}
    {save.isError && <p className="text-red-700">{message(save.error)}</p>}
    <div><button className={button} disabled={name.trim().length < 3 || save.isPending} onClick={() => save.mutate()}>{kind ? 'Save changes' : 'Add kind'}</button></div>
  </div>
}
