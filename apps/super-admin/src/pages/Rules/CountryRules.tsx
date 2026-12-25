import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { RedWarning, RuleBookView, RuleChangeHistory, ruleValue, type RuleBookRule } from '@saccosphere/ui'
import { countries, rulebook, type RuleCountry } from '@saccosphere/api-client'
import { useAllSaccos } from '../../hooks/usePlatformData'

function SaccoValues({ rule, country }: { rule: RuleBookRule; country: string }) {
  const [open, setOpen] = useState(false)
  const list = useQuery({
    queryKey: ['rulebook', 'saccos', country, rule.code],
    queryFn: () => rulebook.country.saccos(rule.code, country), enabled: open,
  })
  if (!rule.saccos_with_own_value) return null
  return <details className="text-sm" onToggle={e => setOpen((e.target as HTMLDetailsElement).open)}>
    <summary className="cursor-pointer">See SACCOs with their own value</summary>
    {list.error && <p role="alert">{list.error.message}</p>}
    {list.data?.saccos.map(s => <p key={s.sacco_id + s.effective_from} className={s.ignored ? 'text-red-700' : ''}>
      {s.sacco_name}: {ruleValue(s.value, rule.unit)} from {s.effective_from}{s.ignored ? ' (looser than the country rule, so ignored)' : ''}
    </p>)}
  </details>
}

function OwnValueNote({ rule, info }: { rule: RuleBookRule; info: RuleCountry }) {
  if (rule.country_has_own_value !== false || info.code === 'KE') return null
  return <p className={'text-sm ' + (rule.subject_to_legal_confirmation ? 'font-semibold text-red-700' : 'text-gray-600')}>
    {info.name} has no value of its own yet; the starting value shown is Kenya&apos;s.
    {rule.subject_to_legal_confirmation ? ` Set ${info.name}'s legal value before it can open.` : ''}
  </p>
}

function StartFromAnother({ info, options, onDone }: {
  info: RuleCountry; options: { code: string; name: string }[]; onDone: () => Promise<void>
}) {
  const [from, setFrom] = useState(options.find(o => o.code !== info.code)?.code ?? '')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  if (!info.can_copy_into) return null
  return <section className="grid gap-2 rounded-xl border bg-white p-4">
    <h2 className="text-base font-semibold">Start {info.name} from another country&apos;s values</h2>
    <p className="text-sm">{info.name} is a draft with no SACCOs, so values copied here reach no one yet. You then change the values that differ.</p>
    <RedWarning>Copied legal values are another country&apos;s law. Check each one with a lawyer in {info.name} before the country opens.</RedWarning>
    <div className="flex flex-wrap items-end gap-2 text-sm">
      <label className="grid gap-1">Copy from
        <select className="rounded border p-2" value={from} onChange={e => setFrom(e.target.value)}>
          {options.filter(o => o.code !== info.code).map(o => <option key={o.code} value={o.code}>{o.name}</option>)}
        </select>
      </label>
      <label className="grid flex-1 gap-1">Reason
        <input className="rounded border p-2" value={reason} onChange={e => setReason(e.target.value)} placeholder="Why these values are the starting point" />
      </label>
      <button type="button" className="rounded bg-emerald-700 px-3 py-2 text-white disabled:opacity-50" disabled={busy || !from || !reason.trim()}
        onClick={async () => {
          setBusy(true); setMessage(null)
          try {
            const result = await rulebook.country.copy(from, info.code, reason)
            setMessage(result.copied ? `${result.copied} values copied.` : 'Nothing to copy: the values already match.')
            setReason('')
            await onDone()
          } catch (error) {
            setMessage(error instanceof Error ? error.message : String((error as { message?: string })?.message ?? 'Could not copy.'))
          } finally { setBusy(false) }
        }}>Copy values</button>
    </div>
    {message && <p role="status" className="text-sm">{message}</p>}
  </section>
}

export function CountryRules() {
  const cache = useQueryClient()
  const [params, setParams] = useSearchParams()
  const wanted = (params.get('country') ?? 'KE').toUpperCase()
  const country = /^[A-Z]{2}$/.test(wanted) ? wanted : 'KE'
  const setCountry = (code: string) => setParams(code === 'KE' ? {} : { country: code }, { replace: true })
  const [sacco, setSacco] = useState('')
  const [scope, setScope] = useState<'' | 'COUNTRY' | 'SACCO'>('')
  const list = useQuery({ queryKey: ['countries'], queryFn: countries.list, retry: false })
  const book = useQuery({ queryKey: ['rulebook', 'country', country], queryFn: () => rulebook.country.rules(country), retry: false })
  const saccos = useAllSaccos()
  const history = useQuery({
    queryKey: ['rulebook', 'country-history', country, sacco, scope],
    queryFn: () => rulebook.country.history({ country, sacco: sacco || undefined, scope: scope || undefined }),
    retry: false,
  })
  const options = (list.data ?? []).filter(c => c.status !== 'CLOSED').map(c => ({ code: c.code, name: c.name }))
  const info = book.data?.country
  const refresh = () => cache.invalidateQueries({ queryKey: ['rulebook'] })
  return <section className="grid gap-6 p-6">
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-sm font-medium">Country
        <select className="rounded border p-2" value={country} onChange={e => { setCountry(e.target.value); setSacco('') }}>
          {(options.length ? options : [{ code: 'KE', name: 'Kenya' }]).map(o => <option key={o.code} value={o.code}>{o.name}</option>)}
        </select>
      </label>
      {info && <span className="text-sm text-gray-600">{info.status_label} · {info.saccos} {info.saccos === 1 ? 'SACCO' : 'SACCOs'}</span>}
    </div>
    {list.error && <p role="alert">{list.error.message}</p>}
    {info && info.missing_legal_values.length > 0 && <RedWarning>
      {info.name} cannot open until it has its own value for: {info.missing_legal_values.map(m => m.label).join(', ')}.
      These follow local law; set them with legal advice.
    </RedWarning>}
    {info && <StartFromAnother info={info} options={options} onDone={refresh} />}
    {book.isLoading && <p>Loading the country rule book…</p>}
    {book.error && <p role="alert">{book.error.message}</p>}
    {book.data && info && <RuleBookView
      title={`Rule book: ${info.name}`}
      intro={<>
        <p>These values apply to every organisation in {info.name} unless a SACCO sets a stricter value of its own.</p>
        <p>{info.can_copy_into
          ? `${info.name} is a draft with no SACCOs, so changes apply at once.`
          : `When a change applies, SACCO admins in ${info.name} and affected members are told automatically.`}</p>
      </>}
      asOf={book.data.as_of}
      groups={book.data.groups}
      mode="COUNTRY"
      extra={rule => <><OwnValueNote rule={rule} info={info} /><SaccoValues rule={rule} country={country} /></>}
      onSubmit={async (code, body) => {
        const result = await rulebook.country.change(code, body, country)
        await refresh()
        return result
      }}
    />}
    <section className="grid gap-2">
      <h2 className="text-base font-semibold">Change history{info ? `: ${info.name}` : ''}</h2>
      <div className="flex flex-wrap gap-2 text-sm">
        <select className="rounded border p-2" aria-label="Where" value={scope} onChange={e => setScope(e.target.value as typeof scope)}>
          <option value="">Country and SACCO changes</option><option value="COUNTRY">Country changes</option><option value="SACCO">SACCO changes</option>
        </select>
        <select className="rounded border p-2" aria-label="SACCO" value={sacco} onChange={e => setSacco(e.target.value)}>
          <option value="">All SACCOs</option>
          {saccos.data?.results.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      {history.error && <p role="alert">{history.error.message}</p>}
      {history.data && <RuleChangeHistory rows={history.data} showSacco />}
    </section>
  </section>
}
