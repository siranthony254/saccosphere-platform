import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'

export function MissingGroupCounts() {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const groups = useQuery({
    queryKey: ['billing', 'missing-group-counts'],
    queryFn: api.superAdmin.missingMemberCounts,
    enabled: open,
  })
  const term = search.trim().toLowerCase()
  const rows = groups.data?.filter((row) =>
    [row.sacco_name, row.member_number, row.user_email, row.id].some((value) =>
      value?.toLowerCase().includes(term)
    )
  )
  return (
    <details
      className="mb-5 rounded-lg border border-mid bg-surface p-4 text-sm"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer font-semibold">
        Groups missing member counts across all SACCOs
      </summary>
      <p className="my-2 text-xs text-ink-muted">
        Each eligible group without a declared count contributes one member to billing. Ask the platform
        administrator to update the group’s declared member count in Django, then refresh.
      </p>
      <input
        aria-label="Find group"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full max-w-sm rounded border bg-surface p-2"
        placeholder="SACCO, number, email or membership ID"
      />
      <button
        disabled={groups.isFetching}
        onClick={() => groups.refetch()}
        className="ml-2 rounded border px-3 py-2"
      >
        Refresh
      </button>
      {groups.isError ? (
        <p role="alert">Unable to load group records.</p>
      ) : groups.isLoading ? (
        <p>Loading groups…</p>
      ) : (
        rows && (
          <>
            <p className="my-2 text-xs">
              {rows.length} of {groups.data?.length} groups
            </p>
            <div className="max-h-80 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr>
                    {['SACCO', 'Member number', 'Email', 'Status', 'Applied', 'Membership ID'].map((h) => (
                      <th key={h} className="p-2">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr className="border-t" key={r.id}>
                      {[
                        r.sacco_name,
                        r.member_number || 'Unassigned',
                        r.user_email || 'Unavailable',
                        r.status,
                        new Date(r.application_date).toLocaleDateString('en-KE', {
                          timeZone: 'Africa/Nairobi',
                        }),
                        r.id,
                      ].map((v, i) => (
                        <td key={i} className="p-2">
                          {v}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )
      )}
    </details>
  )
}
