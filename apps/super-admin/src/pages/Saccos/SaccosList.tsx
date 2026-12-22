import { organisationTypes, type OrganisationType } from '@saccosphere/schemas'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAllSaccos } from '../../hooks/usePlatformData'
import { PageHeader } from '../../components/ui/PageHeader'
import { DataTable } from '../../components/ui/DataTable'
import { SaccoAvatar, SaccoHealthDot, SaccoStatusBadge } from '../../components/saccos'
import type { SuperAdminSacco } from '@saccosphere/schemas'

export function SaccosList() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const pageSize = 25

  const [type, setType] = useState<OrganisationType | ''>('')
  const { data, isLoading } = useAllSaccos(type || undefined)

  const rows = useMemo(() => {
    const all: SuperAdminSacco[] = data?.results ?? []
    const q = search.trim().toLowerCase()
    return all.filter((s) => {
      if (type && s.organisation_type !== type) return false
      if (q && !s.name.toLowerCase().includes(q)) return false
      if (status === 'active' && !s.is_active) return false
      if (status === 'suspended' && s.is_active) return false
      return true
    })
  }, [data, search, status, type])

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize))
  const visibleRows = rows.slice((page - 1) * pageSize, page * pageSize)

  return (
    <div className="p-5">
      <PageHeader
        title="All SACCOs"
        subtitle={`${rows.length} of ${data?.count ?? 0} SACCOs on the platform`}
        info="Every SACCO using SaccoSphere. Open one to see its details, members and settings, or act on its behalf."
      />

      <div className="flex gap-2.5 mb-4">
        <input
          className="flex-1 py-2 px-3 border border-mid rounded-lg text-[13px] outline-none"
          placeholder="Search SACCO name..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1) }}
        />
        <select aria-label="Organisation type" className="border rounded-lg px-3 text-sm" value={type}
          onChange={e => { setType(e.target.value as typeof type); setPage(1) }}>
          <option value="">All organisation types</option>
          {organisationTypes.map(code => <option key={code}>{code}</option>)}
        </select>
        <select
          className="py-2 px-3 border border-mid rounded-lg text-[13px] outline-none bg-surface"
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1) }}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <DataTable
        columns={[
          {
            key: 'sacco',
            header: 'SACCO',
            render: (row: SuperAdminSacco) => (
              <div className="flex items-center gap-2.5">
                <SaccoAvatar name={row.name} initials={row.name.slice(0, 2).toUpperCase()} />
                <div>
                  <div className="font-medium">{row.name}</div>
                  <div className="text-[10px] text-ink-faint">Active since {row.created_at ? new Date(row.created_at).getFullYear() : '—'}</div>
                </div>
              </div>
            ),
          },
          {
            key: 'organisation_type', header: 'Type', render: (row: SuperAdminSacco) => row.organisation_type ?? 'SACCO',
          },
          {
            key: 'member_count',
            header: 'Members',
            render: (row: SuperAdminSacco) => row.member_count.toLocaleString(),
          },
          {
            key: 'status',
            header: 'Status',
            render: (row: SuperAdminSacco) => <SaccoStatusBadge isActive={row.is_active} />,
          },
          {
            key: 'health',
            header: 'Health',
            render: (row: SuperAdminSacco) => <SaccoHealthDot status={row.health_status} />,
          },
          {
            key: 'last_transaction_at',
            header: 'Last transaction',
            render: (row: SuperAdminSacco) =>
              row.last_transaction_at ? new Date(row.last_transaction_at).toLocaleDateString() : '—',
          },
        ]}
        data={visibleRows}
        loading={isLoading}
        emptyMessage={search || status !== 'all' ? "No SACCOs match your filters." : "No SACCOs registered on the platform yet."}
        keyExtractor={(row: SuperAdminSacco) => row.id}
        onRowClick={(row: SuperAdminSacco) => navigate(`/saccos/${row.id}`)}
        page={page}
        pageSize={pageSize}
        totalItems={rows.length}
        onPageChange={(nextPage) => setPage(Math.min(pageCount, Math.max(1, nextPage)))}
      />
    </div>
  )
}
