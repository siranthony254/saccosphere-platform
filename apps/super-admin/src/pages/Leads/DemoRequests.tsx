import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import type { DemoRequestLead, DemoRequestStatus } from '@saccosphere/api-client'
import { PageHeader } from '../../components/ui/PageHeader'
import { MetricCard } from '../../components/ui/MetricCard'
import { Card } from '../../components/ui/Card'
import { DataTable } from '../../components/ui/DataTable'
import { Badge } from '../../components/ui/Badge'
import { useDemoRequests, useUpdateDemoRequest } from '../../hooks/useDemoRequests'

const STATUSES: DemoRequestStatus[] = ['NEW', 'CONTACTED', 'QUALIFIED', 'CLOSED']
const STATUS_LABEL: Record<DemoRequestStatus, string> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  QUALIFIED: 'Qualified',
  CLOSED: 'Closed',
}
const STATUS_VARIANT: Record<DemoRequestStatus, 'error' | 'warning' | 'success' | 'neutral'> = {
  NEW: 'error',
  CONTACTED: 'warning',
  QUALIFIED: 'success',
  CLOSED: 'neutral',
}

function formatDateTime(value: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-KE')
}

function Detail({ lead, onClose }: { lead: DemoRequestLead; onClose: () => void }) {
  const update = useUpdateDemoRequest()
  const [status, setStatus] = useState<DemoRequestStatus>(lead.status)
  const [notes, setNotes] = useState(lead.notes)

  useEffect(() => {
    setStatus(lead.status)
    setNotes(lead.notes)
  }, [lead.id, lead.status, lead.notes])

  const dirty = status !== lead.status || notes !== lead.notes

  const save = () =>
    update.mutate(
      { id: lead.id, status, notes },
      {
        onSuccess: () => toast.success('Demo request updated.'),
        onError: (error) =>
          toast.error(error instanceof Error ? error.message : 'Could not update the demo request.'),
      },
    )

  const field = (label: string, value: React.ReactNode) => (
    <div>
      <div className="text-[10px] text-ink-faint uppercase tracking-wide">{label}</div>
      <div className="text-[13px] text-ink font-medium mt-0.5 break-words">{value || '—'}</div>
    </div>
  )

  return (
    <Card
      title={`${lead.sacco_name} · ${lead.full_name}`}
      action={
        <button onClick={onClose} className="text-[11px] text-ink-muted hover:text-ink">
          Close
        </button>
      }
      className="mt-4"
    >
      <div className="grid grid-cols-3 gap-4">
        {field('Contact name', lead.full_name)}
        {field('Role', lead.role)}
        {field('Members', lead.member_count?.toLocaleString('en-KE'))}
        {field(
          'Phone',
          <a className="text-violet-600 hover:underline" href={`tel:${lead.phone.replace(/[^\d+]/g, '')}`}>
            {lead.phone}
          </a>,
        )}
        {field(
          'Email',
          lead.email && (
            <a className="text-violet-600 hover:underline" href={`mailto:${lead.email}`}>
              {lead.email}
            </a>
          ),
        )}
        {field('Received', formatDateTime(lead.created_at))}
      </div>

      <div className="mt-4">
        <div className="text-[10px] text-ink-faint uppercase tracking-wide">What they want to see</div>
        <p className="mt-1 whitespace-pre-wrap rounded-md bg-surface-2 p-3 text-[13px] text-ink">
          {lead.message || 'No message.'}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-[200px_1fr] gap-4">
        <label className="block text-[11px] text-ink-muted">
          Status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as DemoRequestStatus)}
            className="mt-1 w-full rounded-md border border-mid bg-surface px-2.5 py-2 text-[13px] text-ink"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-[11px] text-ink-muted">
          Internal notes (never shown to the person who asked)
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="mt-1 w-full rounded-md border border-mid bg-surface px-2.5 py-2 text-[13px] text-ink"
          />
        </label>
      </div>
      <div className="mt-3 flex justify-end">
        <button
          onClick={save}
          disabled={!dirty || update.isPending}
          className="rounded-md bg-indigo-600 px-4 py-2 text-[12px] font-semibold text-white disabled:opacity-40"
        >
          {update.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </Card>
  )
}

export function DemoRequests() {
  const [filter, setFilter] = useState<DemoRequestStatus | undefined>(undefined)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const { data, isLoading, error } = useDemoRequests(filter)
  const { data: all } = useDemoRequests()

  const rows = data ?? []
  const selected = rows.find((r) => r.id === selectedId) ?? all?.find((r) => r.id === selectedId) ?? null
  const count = (s: DemoRequestStatus) => (all ?? []).filter((r) => r.status === s).length

  return (
    <div className="p-5">
      <PageHeader
        title="Demo Requests"
        subtitle="SACCOs that asked for a demo on the website"
        info="Every time someone fills in the 'Request a demo' form on the public website, it lands here. Follow up, then move it through New → Contacted → Qualified or Closed."
      />

      <div className="grid grid-cols-4 gap-3 mb-5">
        <MetricCard label="New" value={String(count('NEW'))} delta="Waiting for a reply" accent={count('NEW') > 0} />
        <MetricCard label="Contacted" value={String(count('CONTACTED'))} />
        <MetricCard label="Qualified" value={String(count('QUALIFIED'))} />
        <MetricCard label="All requests" value={String(all?.length ?? 0)} />
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {[undefined, ...STATUSES].map((s) => (
          <button
            key={s ?? 'ALL'}
            onClick={() => setFilter(s)}
            className={`rounded-full px-3 py-1 text-[11px] font-medium ${
              filter === s ? 'bg-indigo-600 text-white' : 'bg-surface border border-mid text-ink-muted hover:text-ink'
            }`}
          >
            {s ? STATUS_LABEL[s] : 'All'}
          </button>
        ))}
      </div>

      <Card title="Requests" padding="none">
        {error ? (
          <div className="text-xs text-red-600 p-4">
            Could not load demo requests
            {(error as { status?: number })?.status === 403 ? ' (super-admin role required).' : '.'}
          </div>
        ) : (
          <DataTable<DemoRequestLead>
            loading={isLoading}
            emptyMessage="No demo requests yet."
            data={rows}
            keyExtractor={(row) => row.id}
            onRowClick={(row) => setSelectedId(row.id)}
            rowClassName={(row) => (row.id === selectedId ? 'bg-violet-50' : '')}
            columns={[
              { key: 'created_at', header: 'Received', render: (row) => formatDateTime(row.created_at) },
              { key: 'sacco_name', header: 'SACCO', render: (row) => row.sacco_name },
              { key: 'full_name', header: 'Contact', render: (row) => row.full_name },
              { key: 'role', header: 'Role', render: (row) => row.role || '—' },
              {
                key: 'member_count',
                header: 'Members',
                render: (row) => row.member_count?.toLocaleString('en-KE') ?? '—',
              },
              { key: 'phone', header: 'Phone', render: (row) => row.phone },
              { key: 'email', header: 'Email', render: (row) => row.email || '—' },
              {
                key: 'status',
                header: 'Status',
                render: (row) => <Badge variant={STATUS_VARIANT[row.status]}>{STATUS_LABEL[row.status]}</Badge>,
              },
            ]}
          />
        )}
      </Card>

      {selected && <Detail lead={selected} onClose={() => setSelectedId(null)} />}
    </div>
  )
}
