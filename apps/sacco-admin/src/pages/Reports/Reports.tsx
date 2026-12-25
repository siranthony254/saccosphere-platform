import { Intelligence } from '../../components/Intelligence'
import { useFeature } from '../../hooks/useCapabilities'
import { useQuery } from '@tanstack/react-query'
import { api, getSaccoId } from '@saccosphere/api-client'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { useSaccoAdminDashboard } from '../../hooks/useSaccoAdminDashboard'
import { useDownloadReport } from '../../hooks/useReports'
import { InfoTip } from '@saccosphere/ui'
import { currencyCode } from '@saccosphere/config'

export function Reports() {
  const sasra = useFeature('SASRA_RETURNS').enabled
  const { data: analytics, isLoading } = useSaccoAdminDashboard()
  const downloadReport = useDownloadReport()
  const [reportType, setReportType] = useState<'loans' | 'contributions' | 'members'>('contributions')

  const [from,setFrom] = useState('')
  const [to,setTo] = useState('')
  const params = {type:reportType,from_date:from||undefined,to_date:to||undefined}
  const valid = !from || !to || from<=to
  const report=useQuery({
    queryKey:['operational-report',getSaccoId(),params],
    queryFn:()=>api.saccoAdmin.getReports(params),enabled:valid,retry:false,
  })
  const figures=Object.entries(report.data?.data ?? {})
  const breakdown=figures.find(([,value])=>Array.isArray(value))?.[1] as Record<string,string|number>[] | undefined
  const fmt = (n: number) =>
    n >= 1e9 ? `${currencyCode()} ${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${currencyCode()} ${(n / 1e6).toFixed(1)}M` : `${currencyCode()} ${n.toLocaleString()}`

  const handleDownload = async () => {
    try {
      const { blob, filename } = await downloadReport.mutateAsync(params)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to download report. Please try again.')
    }
  }

  return (
    <div className="p-5">
      <Intelligence />
      <div className="flex flex-wrap gap-3 justify-between items-center mb-5">
        <div>
          <div className="text-lg font-semibold text-ink flex items-center gap-1.5">
            Reports
            <InfoTip text="Downloadable summaries of this SACCO's performance — growth, loans, savings and more." label="About Reports" />
          </div>
          <div className="text-xs text-ink-muted">Financial & membership analytics</div>
        </div>
        <div className="flex flex-wrap items-end gap-2 text-xs">
          <label>From<input type="date" className="block rounded border p-2" value={from} onChange={e=>setFrom(e.target.value)}/></label>
          <label>To<input type="date" className="block rounded border p-2" value={to} onChange={e=>setTo(e.target.value)}/></label>
          <select
            className="px-3 py-1.5 border border-ink-faint rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            value={reportType}
            onChange={e => setReportType(e.target.value as 'loans' | 'contributions' | 'members')}
          >
            <option value="contributions">Contributions</option>
            <option value="loans">Loans</option>
            <option value="members">Members</option>
          </select>
          <button
            onClick={handleDownload}
            disabled={downloadReport.isPending || !valid || !report.isSuccess}
            className="px-4 py-1.5 rounded-lg border-none bg-mint-600 text-white text-sm font-semibold cursor-pointer hover:bg-mint-700 transition-colors disabled:opacity-50"
          >
            {downloadReport.isPending ? 'Exporting…' : 'Export CSV'}
          </button>
        </div>
      </div>

      <section className="mb-4 space-y-3 rounded-xl border bg-white p-4 text-sm">
        {!valid ? <p role="alert">Start date must be on or before end date.</p> : report.isError ?
          <p role="alert">{report.error.message} <button className="underline" onClick={()=>report.refetch()}>Retry</button></p> :
          report.data ? <>
            <h2 className="font-semibold capitalize">{reportType} · {report.data.from_date} – {report.data.to_date}</h2>
            {reportType==='contributions' && <p>Completed deposits linked to M-Pesa savings transactions.</p>}
            {reportType==='members' && <p>Total members includes all currently approved memberships. Other counts cover applications created in the selected period.</p>}
            <dl className="grid gap-2 sm:grid-cols-3">{figures.filter(([,v])=>!Array.isArray(v)).map(([k,v])=>
              <div key={k}><dt className="capitalize text-ink-muted">{k.replace(/_/g,' ')}</dt><dd>{k.includes('amount')?`${currencyCode()} `:''}{String(v)}</dd></div>)}</dl>
            {breakdown?.length ? <div className="overflow-auto"><table className="w-full text-left text-xs">
              <thead><tr>{Object.keys(breakdown[0]).map(k=><th key={k} className="capitalize">{k.replace(/_/g,' ')}</th>)}</tr></thead>
              <tbody>{breakdown.map((row,i)=><tr key={i} className="border-t">{Object.entries(row).map(([k,v])=><td className="py-2" key={k}>{v}</td>)}</tr>)}</tbody>
            </table></div> : <p>No activity during this period.</p>}
          </> : 'Loading report…'}
      </section>
      <h2 className="mb-2 font-semibold">Current SACCO overview</h2>
      <div className="grid grid-cols-4 gap-3 mb-5">
        {[
          { label: 'Total members', value: analytics?.total_members ?? null },
          { label: 'Total savings', value: analytics?.total_savings_kes ?? null },
          { label: 'Active loans', value: analytics?.active_loans_kes ?? null },
          { label: 'Monthly contributions', value: analytics?.contributions_mtd_kes ?? null },
        ].map((m) => (
          <div key={m.label} className="bg-white border border-[#e5ede9] rounded-[10px] p-[14px_16px]">
            <div className="text-[10px] text-ink-muted mb-1.5 uppercase tracking-widest font-medium">{m.label}</div>
            <div className="text-xl font-semibold text-ink mb-0.5">
              {isLoading ? '...' : typeof m.value === 'number' ? (m.label==='Total members'?m.value.toLocaleString():fmt(m.value)) : '—'}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Pending actions */}
        <div className="bg-white border border-[#e5ede9] rounded-[10px] p-4">
          <div className="font-semibold text-sm text-ink mb-3.5">Pending actions</div>
          {isLoading ? (
            <div className="text-sm text-ink-muted py-4">Loading...</div>
          ) : (
            <div className="space-y-2">
              <div className="flex justify-between py-2 border-b border-surface-3">
                <span className="text-xs text-ink-muted">Membership applications</span>
                <span className="text-xs font-semibold text-ink">{analytics?.pending_applications ?? '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-surface-3">
                <span className="text-xs text-ink-muted">Loan approvals</span>
                <span className="text-xs font-semibold text-ink">{analytics?.pending_loan_approvals ?? '—'}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-xs text-ink-muted">Members in arrears</span>
                <span className="text-xs font-semibold text-ink">{analytics?.members_in_arrears ?? '—'}</span>
              </div>
            </div>
          )}
        </div>

        {sasra && (
        <div className="bg-white border border-[#e5ede9] rounded-[10px] p-4">
          <div className="font-semibold text-sm text-ink mb-1">SASRA Regulatory Returns</div>
          <div className="text-xs text-ink-muted mb-3.5">
            Portfolio at Risk, Statement of Financial Position and Membership returns, with XLSX export.
          </div>
          <Link
            to="/reports/sasra"
            className="inline-block px-3 py-1.5 rounded bg-violet-600 text-white text-xs font-medium hover:bg-violet-700"
          >
            Open SASRA Returns
          </Link>
        </div>)}
      </div>
    </div>
  )
}
