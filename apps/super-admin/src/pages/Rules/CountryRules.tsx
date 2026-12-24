import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { RuleBookView, RuleChangeHistory, ruleValue, type RuleBookRule } from '@saccosphere/ui'
import { rulebook } from '@saccosphere/api-client'
import { useAllSaccos } from '../../hooks/usePlatformData'

function SaccoValues({ rule }: { rule: RuleBookRule }) {
  const [open, setOpen] = useState(false)
  const list = useQuery({ queryKey: ['rulebook', 'saccos', rule.code], queryFn: () => rulebook.country.saccos(rule.code), enabled: open })
  if (!rule.saccos_with_own_value) return null
  return <details className="text-sm" onToggle={e => setOpen((e.target as HTMLDetailsElement).open)}>
    <summary className="cursor-pointer">See SACCOs with their own value</summary>
    {list.error && <p role="alert">{list.error.message}</p>}
    {list.data?.saccos.map(s => <p key={s.sacco_id + s.effective_from} className={s.ignored ? 'text-red-700' : ''}>
      {s.sacco_name}: {ruleValue(s.value, rule.unit)} from {s.effective_from}{s.ignored ? ' (looser than the country rule, so ignored)' : ''}
    </p>)}
  </details>
}

export function CountryRules() {
  const cache = useQueryClient()
  const [sacco, setSacco] = useState('')
  const [scope, setScope] = useState<'' | 'COUNTRY' | 'SACCO'>('')
  const book = useQuery({ queryKey: ['rulebook', 'country'], queryFn: rulebook.country.rules, retry: false })
  const saccos = useAllSaccos()
  const history = useQuery({
    queryKey: ['rulebook', 'country-history', sacco, scope],
    queryFn: () => rulebook.country.history({ sacco: sacco || undefined, scope: scope || undefined }),
    retry: false,
  })
  return <section className="grid gap-6 p-6">
    {book.isLoading && <p>Loading the country rule book…</p>}
    {book.error && <p role="alert">{book.error.message}</p>}
    {book.data && <RuleBookView
      title="Country rule book"
      intro={<>
        <p>These values apply to every organisation in the country unless a SACCO sets a stricter value of its own.</p>
        <p>When a change applies, SACCO admins and affected members are told automatically.</p>
      </>}
      asOf={book.data.as_of}
      groups={book.data.groups}
      mode="COUNTRY"
      extra={rule => <SaccoValues rule={rule} />}
      onSubmit={async (code, body) => {
        const result = await rulebook.country.change(code, body)
        await cache.invalidateQueries({ queryKey: ['rulebook'] })
        return result
      }}
    />}
    <section className="grid gap-2">
      <h2 className="text-base font-semibold">Change history</h2>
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
