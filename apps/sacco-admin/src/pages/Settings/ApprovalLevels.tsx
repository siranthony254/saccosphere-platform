import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { approvalPolicies, type ApprovalPolicyRow } from '@saccosphere/api-client'
import { usePermission } from '../../hooks/useCapabilities'

const LEVELS = [
  { value: 'SACCO', label: 'Whole SACCO', hint: 'Only staff who cover the whole SACCO can approve.' },
  { value: 'REGION', label: 'Region', hint: 'Staff who cover the region can approve.' },
  { value: 'BRANCH', label: 'Branch', hint: 'Staff at the branch can approve.' },
]

/** Who may approve each kind of request: the whole SACCO, a region or a branch. */
export function ApprovalLevels() {
  const cache = useQueryClient()
  const canManage = usePermission('APPROVAL_POLICY_MANAGE')
  const [filter, setFilter] = useState('')
  const list = useQuery({ queryKey: ['approval-policies'], queryFn: approvalPolicies.list, retry: false })
  const change = useMutation({
    mutationFn: ({ row, level }: { row: ApprovalPolicyRow; level: string }) => approvalPolicies.setLevel(row.action_type, level),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['approval-policies'] }),
  })
  const rows = (list.data?.policies ?? []).filter(row => row.label.toLowerCase().includes(filter.trim().toLowerCase()))
  const waiting = change.data && 'approval_request_id' in change.data

  return (
    <section className="p-5 text-sm space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-ink">Approval levels</h1>
        <p className="text-xs text-ink-muted">Choose who can approve each kind of request. A stricter level applies at once. A less strict level needs a second person.</p>
      </div>
      {list.data?.warning && (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-700 font-medium">{list.data.warning}</p>
      )}
      {waiting && <p role="status" className="rounded-lg bg-amber-50 p-3 text-amber-800">Sent to a second person for approval. The level changes once they approve.</p>}
      {change.error && <p role="alert" className="text-red-600">{change.error.message}</p>}
      <input
        className="w-full max-w-sm rounded-lg border border-[#e5ede9] p-2"
        placeholder="Find a kind of request"
        aria-label="Find a kind of request"
        value={filter}
        onChange={e => setFilter(e.target.value)}
      />
      {list.isLoading && <p>Loading approval levels…</p>}
      {list.error && <p role="alert" className="text-red-600">{list.error.message}</p>}
      {list.data && (
        <table className="w-full text-left border-collapse bg-white rounded-lg">
          <thead>
            <tr className="border-b border-[#e5ede9] text-xs text-ink-muted">
              <th className="p-2.5">Kind of request</th>
              <th className="p-2.5">Who can approve</th>
              <th className="p-2.5">Approvals needed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e5ede9]">
            {rows.map(row => (
              <tr key={row.action_type}>
                <td className="p-2.5">{row.label}</td>
                <td className="p-2.5">
                  {row.fixed || !canManage ? (
                    <span title={row.fixed ? 'Always approved by someone who covers the whole SACCO.' : undefined}>
                      {row.approver_level_label}{row.fixed ? ' (fixed)' : ''}
                    </span>
                  ) : (
                    <select
                      aria-label={`Who can approve: ${row.label}`}
                      className="rounded border border-[#e5ede9] p-1.5"
                      value={row.approver_level}
                      disabled={change.isPending}
                      onChange={e => { change.reset(); change.mutate({ row, level: e.target.value }) }}
                    >
                      {LEVELS.map(level => <option key={level.value} value={level.value} title={level.hint}>{level.label}</option>)}
                    </select>
                  )}
                </td>
                <td className="p-2.5">{row.required_approvals}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={3} className="p-4 text-center text-ink-muted">No kinds of request match.</td></tr>}
          </tbody>
        </table>
      )}
    </section>
  )
}
