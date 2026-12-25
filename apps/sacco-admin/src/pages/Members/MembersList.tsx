import { getBranchId } from '@saccosphere/api-client'
import { useTerms, useFeature } from '../../hooks/useCapabilities'
import { useCapabilities, useMultipleBranches } from '../../hooks/useCapabilities'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { Icon, InfoTip } from '@saccosphere/ui'
import { useMembers, uiToBackendStatus } from '../../hooks/useMembers'
import { useQuery } from '@tanstack/react-query'
import { api, nairobiToday } from '@saccosphere/api-client'
import type { AdminMember } from '@saccosphere/schemas'
import { currencyCode } from '@saccosphere/config'


const statusColors: Record<string, { bg: string; color: string }> = {
  active: { bg: 'bg-mint-50', color: 'text-mint-700' },
  under_review: { bg: 'bg-blue-50', color: 'text-blue-700' },
  applied: { bg: 'bg-amber-50', color: 'text-amber-700' },
  suspended: { bg: 'bg-red-50', color: 'text-red-700' },
}

export function MembersList() {
  const multiple = useMultipleBranches()
  const { data: access, hasAdminPermission } = useCapabilities()
  const scope = access?.branch_scope
  const details = hasAdminPermission('MEMBER_DETAIL_VIEW')
  const review = hasAdminPermission('MEMBERSHIP_APPLICATION_REVIEW')
  const branch = scope?.branches.find(b=>b.id===getBranchId())
  const exportScope = multiple ? (branch?.name ?? 'permitted-branches').toLowerCase().replace(/[^a-z0-9]+/g,'-') + '_' : ''
  const terms = useTerms()
  const showSavings = useFeature('SAVINGS').enabled
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  
  const [page, setPage] = useState(1)
  const [exporting, setExporting] = useState(false)
  const [showFigures, setShowFigures] = useState(false)
  const params = { search: search || undefined, status: uiToBackendStatus[status] }
  const { data, isLoading, error } = useMembers({ ...params, page })
  const figures = useQuery({
    queryKey: ['admin-members', 'figures', params, page, data?.results.map(m => m.id)],
    queryFn: () => api.saccoAdmin.directoryMembers(params, data!.results),
    enabled: details && showFigures && !!data?.results.length,
    retry: false,
    staleTime: 30_000,
  })
  const savings = (m: AdminMember) => m.bosa_balance == null || m.fosa_balance == null
    ? null : Math.round((m.bosa_balance + m.fosa_balance) * 100) / 100

  const handleExportCSV = async () => {
    if (!details || !data?.results || data.results.length === 0) {
      toast.error('No members to export')
      return
    }

    setExporting(true)
    try {
      const records = await api.saccoAdmin.directoryMembers(params)
      const headers = ['First Name', 'Last Name', terms.member+' number', ...(multiple ? ['Home branch'] : []), 'Email', 'Phone', ...(showSavings ? [`Active BOSA + FOSA (${currencyCode()})`] : []), 'Active Loans', `Outstanding (${currencyCode()})`, ...(showSavings ? ['Deposits (30 days)'] : []), 'KYC Status', 'Membership Status']
      const rows = records.map(m => [
        m.first_name, m.last_name, m.member_number, ...(multiple ? [m.home_branch?.name ?? ''] : []), m.email, m.phone,
        ...(showSavings ? [savings(m)] : []), m.active_loans_count, m.active_loans_kes, ...(showSavings ? [m.monthly_contribution] : []), m.kyc_status, m.membership_status,
      ])
      const csvContent = [headers, ...rows].map(row => row.map(value => {
        const text = String(value ?? '')
        const safe = typeof value === 'string' && /^\s*[=+@-]/.test(text) ? "'" + text : text
        return '"' + safe.replace(/"/g, '""') + '"'
      }).join(',')).join('\r\n')
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `members_${exportScope}${nairobiToday()}.csv`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch {
      toast.error('Could not verify all member records. No file was exported.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="p-5">
      <div className="flex justify-between items-center mb-5">
        <div>
          <div className="text-lg font-semibold text-ink flex items-center gap-1.5">
            {terms.member.charAt(0).toUpperCase()+terms.member.slice(1)} directory
            <InfoTip text="Search, view and manage everyone who belongs to this SACCO." label="About the Member directory" />
          </div>
          <div className="text-xs text-ink-muted">
            {data?.count ?? '—'} matching members
          </div>
        </div>
        <div className="flex gap-2">
          {details && <><button className="text-sm text-violet-700" disabled={figures.isFetching} onClick={() => figures.isError ? figures.refetch() : setShowFigures(!showFigures)}>
            {figures.isFetching ? 'Loading details…' : figures.isError ? 'Retry details' : showFigures ? 'Hide details' : 'Load financial details'}
          </button>
          <button disabled={exporting || !data?.results.length} onClick={handleExportCSV} className="px-3.5 py-1.5 rounded-lg border border-ink-faint bg-white text-sm cursor-pointer hover:bg-surface-2 transition-colors">{exporting ? 'Exporting…' : 'Export all matches'}</button></>}
          {hasAdminPermission('MEMBER_IMPORT_CREATE') && <button onClick={() => navigate('/members/add')} className="px-3.5 py-1.5 rounded-lg border border-mint-600 bg-mint-600 text-white text-sm cursor-pointer hover:bg-mint-700 transition-colors">+ Add member</button>}
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2.5 mb-4">
        <div className="flex-1 relative">
          <input
            className="w-full pl-8 pr-3 py-2 border border-ink-faint rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            placeholder="Search email, member number..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); setShowFigures(false) }}
          />
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint"><Icon name="search" size={13} /></span>
        </div>
        <select
          className="px-3 py-2 border border-ink-faint rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white cursor-pointer"
          value={status}
          onChange={e => { setStatus(e.target.value); setPage(1); setShowFigures(false) }}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="under_review">Under review</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <p className="mb-3 text-xs text-ink-muted">{figures.isError ? 'Financial details unavailable.' : 'A dash means the value is unavailable. Export loads details for all matching members.'}</p>
      {/* Table */}
      <div className="bg-white border border-[#e5ede9] rounded-[10px] overflow-hidden">
        {error ? (
          <div className="p-10 text-center">
            <div className="text-red-600 font-medium mb-1">Failed to load members</div>
            <div className="text-xs text-ink-muted">{(error as any)?.message || 'Check your connection or backend alignment.'}</div>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface-2 border-b border-[#e5ede9]">
                {[terms.member, terms.member+' No.', ...(multiple ? ['Home branch'] : []), ...(showSavings ? [`BOSA + FOSA (${currencyCode()})`] : []), 'Active loans', ...(showSavings ? ['Deposits (30 days)'] : []), 'KYC', 'Status', ''].map(h => (
                  <th key={h} className="text-left px-3 py-2 text-[11px] text-ink-muted font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                [1,2,3].map(i => (
                  <tr key={i}><td colSpan={8 + Number(multiple) - (showSavings ? 0 : 2)} className="p-5"><div className="h-5 bg-ink-faint rounded-[4px]" /></td></tr>
                ))
              ) : (data?.results ?? []).length === 0 ? (
                <tr>
                  <td colSpan={8 + Number(multiple) - (showSavings ? 0 : 2)} className="p-10 text-center text-ink-muted italic">No members found.</td>
                </tr>
              ) : (
                ((details && showFigures && !figures.isError && figures.data) || data?.results || []).map((m: AdminMember, ri: number) => {
                  const sc = statusColors[m.membership_status] ?? { bg: 'bg-surface-2', color: 'text-ink-muted' }
                  const isPending = m.membership_status === 'applied' || m.membership_status === 'under_review'

                  return (
                    <tr key={m.id} className={`${ri % 2 === 0 ? 'bg-white' : 'bg-surface-2'} border-b border-surface-3 cursor-pointer hover:bg-violet-50/30 transition-colors`}
                      onClick={() => details && navigate(`/members/${m.id}`)}>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-mint-600 flex items-center justify-center text-[10px] font-bold text-white shrink-0">
                            {(m.first_name?.[0] || 'M')}{(m.last_name?.[0] || '')}
                          </div>
                          <div>
                            <div className="font-medium text-ink">{m.first_name} {m.last_name}</div>
                            <div className="text-[10px] text-ink-muted">{m.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-ink-muted font-mono">{m.member_number || '—'}</td>
                      {multiple && <td>{m.home_branch?.name ?? '—'}</td>}
                      {showSavings && <td className="px-3 py-2.5">{savings(m)?.toLocaleString() ?? '—'}</td>}
                      <td className="px-3 py-2.5">{m.active_loans_count ?? '—'}{m.active_loans_kes != null && m.active_loans_count ? ` · ${currencyCode()} ` + m.active_loans_kes.toLocaleString() : ''}</td>
                      {showSavings && <td className="px-3 py-2.5">{m.monthly_contribution == null ? '—' : currencyCode() + ' ' + m.monthly_contribution.toLocaleString()}</td>}
                      <td className="px-3 py-2.5">
                        <span className={`${m.kyc_status === 'verified' ? 'bg-mint-50 text-mint-700' : 'bg-amber-50 text-amber-700'} px-2 py-0.5 rounded-full text-[11px] font-semibold`}>
                          {m.kyc_status === 'verified' ? 'Verified' : m.kyc_status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`${sc.bg} ${sc.color} px-2 py-0.5 rounded-full text-[11px] font-semibold`}>
                          {m.membership_status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        {isPending && review ? (
                          <button
                            className="px-2 py-1 rounded bg-violet-600 text-white text-[10px] font-bold uppercase hover:bg-violet-700"
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/applications?user=${m.user_id}`)
                            }}
                          >
                            Review App
                          </button>
                        ) : (
                          <span className="text-mint-600 font-medium text-xs">{details ? 'Details' : ''}</span>
                        )}
                      </td>
                    </tr>
                  )
                })

              )}
            </tbody>
          </table>
        )}
      </div>
      <div className="flex gap-4 justify-end text-sm mt-4">
        <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page}</span>
        <button disabled={!data?.next} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </div>
  )
}