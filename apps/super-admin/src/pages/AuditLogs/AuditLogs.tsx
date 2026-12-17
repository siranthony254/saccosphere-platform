import { api } from '@saccosphere/api-client'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { useAuditLogs } from '../../hooks/useAuditLogs'
import { PageHeader } from '../../components/ui/PageHeader'

export function AuditLogs() {
  const [action, setAction] = useState('')
  const [resourceType, setResourceType] = useState('')

  const [user,setUser]=useState('')
  const [page,setPage]=useState(1)
  const filters={action:action.trim()||undefined,resource_type:resourceType.trim()||undefined,user:user.trim()||undefined}
  const {data:logsData,isLoading,isError,refetch}=useAuditLogs({...filters,page})
  const download=useMutation({
    mutationFn:()=>api.saccoAdmin.exportAuditLogs(filters),
    onSuccess:blob=>{
      const url=URL.createObjectURL(blob)
      const link=document.createElement('a')
      link.href=url
      link.download='audit_log_summary.csv'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(url),1000)
    },
  })
  const logs = logsData?.results ?? []

  return (
    <div className="p-5">
      <PageHeader
        title="System Audit Logs"
        subtitle="Platform-wide audit trail (SUPER_ADMIN only)"
        info="A permanent, unchangeable record of who did what and when across the whole platform — use it to investigate anything unusual."
      />

      {/* Filters */}
      <div className="flex gap-2.5 mb-4">
        <input
          className="flex-1 py-2 px-3 border border-mid rounded-lg text-[13px] outline-none"
          placeholder="Filter by action..."
          value={action}
          onChange={e => {setAction(e.target.value);setPage(1)}}
        />
        <input
          className="flex-1 py-2 px-3 border border-mid rounded-lg text-[13px] outline-none"
          placeholder="Filter by resource type..."
          value={resourceType}
          onChange={e => {setResourceType(e.target.value);setPage(1)}}
        />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <input className="rounded border p-2" placeholder="Filter by email" value={user} onChange={e=>{setUser(e.target.value);setPage(1)}}/>
        <button disabled={page<=1 || isLoading} onClick={()=>setPage(page-1)}>Previous</button>
        <span>Page {page} · {logsData?.count ?? '—'} entries</span>
        <button disabled={!logsData?.next || isLoading} onClick={()=>setPage(page+1)}>Next</button>
        <button className="rounded bg-violet-600 p-2 text-white disabled:opacity-50" disabled={!logs.length || isError || download.isPending} onClick={()=>download.mutate()}>
          {download.isPending?'Preparing…':'Export all matching summaries (CSV)'}
        </button>
        {download.isError && <p role="alert">{download.error.message}</p>}
      </div>
      <div className="bg-surface border border-mid rounded-[10px] overflow-hidden">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="bg-surface-2">
              {['Timestamp', 'User', 'Action', 'Resource', 'Details'].map(h => (
                <th key={h} className="text-left py-2 px-3 text-[11px] text-ink-muted font-medium border-b border-mid">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-ink-muted">Loading audit logs...</td>
              </tr>
            ) : isError ? <tr><td colSpan={5} role="alert">Audit logs unavailable. <button onClick={()=>refetch()}>Retry</button></td></tr> : !logs || logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-ink-muted">No audit logs found.</td>
              </tr>
            ) : (
              logs.map((log: any) => (
                <tr key={log.id} className="border-b border-surface-2 hover:bg-surface-2 transition-colors">
                  <td className="py-2.5 px-3 text-ink-muted text-[11px] font-mono">
                    {log.created_at ? new Date(log.created_at).toLocaleString('en-KE') : '—'}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-xs">{log.user_email || 'System'}</div>
                    <div className="text-[9px] text-ink-faint font-mono">{log.ip_address}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded bg-violet-100 text-violet-700 text-[10px] font-bold uppercase tracking-wider">
                      {log.action}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-ink-soft text-xs">
                    {log.resource_type}
                    <span className="text-[9px] text-ink-faint block font-mono">{log.resource_id}</span>
                  </td>
                  <td className="max-w-xs p-2 text-xs">
                    <details><summary>View changes</summary>
                      <pre className="overflow-auto">{JSON.stringify({before:log.old_values,after:log.new_values},null,2)}</pre>
                    </details>
                  </td>
                </tr>
              ))
            )}

          </tbody>
        </table>
      </div>
    </div>
  )
}
