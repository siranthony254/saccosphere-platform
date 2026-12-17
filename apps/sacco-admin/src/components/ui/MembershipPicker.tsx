import { useState } from 'react'
import { useMembers } from '../../hooks/useMembers'

// Use membership IDs, not user IDs. Search and pagination stay SACCO-scoped.
export function MembershipPicker({ value, onChange, required = false }: {
  value: string
  onChange: (id: string) => void
  required?: boolean
}) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const { data, isLoading, isError } = useMembers({ page, search: search.trim() || undefined })
  return (
    <div className="space-y-2 text-xs">
      <label className="block">Membership{required ? '' : ' (optional)'}
        <input type="search" className="mt-1 w-full rounded border p-2" placeholder="Member number or email"
          value={search} onChange={e => { setSearch(e.target.value); setPage(1); onChange('') }} />
      </label>
      <select className="w-full rounded border bg-white p-2" aria-label="Select membership" required={required || !!search.trim()}
        value={value} onChange={e => onChange(e.target.value)}>
        <option value="">{isLoading ? 'Loading members…' : required || search.trim() ? 'Select member' : 'No linked membership'}</option>
        {data?.results.map(m => <option key={m.id} value={m.id}>{m.member_number || m.email} · {m.first_name} {m.last_name}</option>)}
      </select>
      {isError && <p role="alert">Members unavailable. Retry the search.</p>}
      {data && !data.results.length && <p>No matching memberships.</p>}
      {data && (data.previous || data.next) && <div className="flex justify-between">
        <button type="button" disabled={!data.previous} onClick={() => { onChange(''); setPage(page - 1) }}>Previous</button>
        <span>Page {page}</span>
        <button type="button" disabled={!data.next} onClick={() => { onChange(''); setPage(page + 1) }}>Next</button>
      </div>}
    </div>
  )
}
