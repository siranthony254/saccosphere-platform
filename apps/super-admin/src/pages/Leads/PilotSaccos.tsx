import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import type { PilotProspect, PilotStage } from '@saccosphere/api-client'
import { PageHeader } from '../../components/ui/PageHeader'
import { MetricCard } from '../../components/ui/MetricCard'
import { Card } from '../../components/ui/Card'
import { DataTable } from '../../components/ui/DataTable'
import { Badge } from '../../components/ui/Badge'
import { useAddPilotProspect, usePilotProspects, usePilotSummary } from '../../hooks/usePilotSaccos'
import { PilotSaccoDetail } from './PilotSaccoDetail'
import { STAGES, STAGE_LABEL, STAGE_VARIANT, errorText, formatDate } from './pilotLabels'

const PAGE_SIZE = 25
const control = 'rounded-md border border-mid bg-surface px-2.5 py-1.5 text-[12px] text-ink'

/** When the SACCO last did something, or when we wrote to it. */
const lastActivity = (row: PilotProspect) =>
  [row.joined_at, row.meeting_requested_at, row.replied_at, row.demo_opened_at, row.last_visited_at, row.declined_at, row.sent_at]
    .filter((d): d is string => Boolean(d))
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null

export function PilotSaccos() {
  const [stage, setStage] = useState<PilotStage | ''>('')
  const [licence, setLicence] = useState('')
  const [county, setCounty] = useState('')
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(typed.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [typed])

  const summary = usePilotSummary().data
  const { data, isLoading, error } = usePilotProspects({
    page,
    page_size: PAGE_SIZE,
    stage: stage || undefined,
    licence_type: licence || undefined,
    county: county || undefined,
    search: search || undefined,
  })
  const add = useAddPilotProspect()

  const choose = <T,>(set: (value: T) => void) => (value: T) => {
    set(value)
    setPage(1)
  }

  const addSacco = () => {
    const name = window.prompt('Name of the SACCO to add')?.trim()
    if (!name) return
    add.mutate(
      { name },
      {
        onSuccess: (prospect) => {
          setSelectedId(prospect.id)
          toast.success(`${prospect.name} added.`)
        },
        onError: (e) => toast.error(errorText(e, 'Could not add the SACCO.')),
      },
    )
  }

  const reached = summary?.reached
  const share = (n?: number) => (reached?.sent && n != null ? `${Math.round((n / reached.sent) * 100)}% of those sent` : undefined)

  return (
    <div className="p-5">
      <PageHeader
        title="Pilot SACCOs"
        subtitle="Invitations to the pilot program, and what each SACCO did next"
        info="Each SACCO has its own private page. This list shows how far each one got: sent, visited, tried the demo, replied, meeting, joined. Nothing is emailed from here: you send the invitation yourself, then mark it as sent."
        actions={
          <button
            onClick={addSacco}
            disabled={add.isPending}
            className="rounded-md bg-indigo-600 px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-40"
          >
            Add a SACCO
          </button>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <MetricCard label="On the list" value={String(reached?.total ?? '—')} />
        <MetricCard label="Sent" value={String(reached?.sent ?? '—')} />
        <MetricCard label="Visited" value={String(reached?.visited ?? '—')} delta={share(reached?.visited)} />
        <MetricCard label="Tried the demo" value={String(reached?.tried_demo ?? '—')} delta={share(reached?.tried_demo)} />
        <MetricCard label="Replied" value={String(reached?.replied ?? '—')} delta={share(reached?.replied)} />
        <MetricCard label="Meetings" value={String(reached?.meeting ?? '—')} delta={share(reached?.meeting)} />
        <MetricCard label="Joined" value={String(reached?.joined ?? '—')} accent={Boolean(reached?.joined)} />
      </div>

      {summary && !summary.code_emails_ready && (
        <p className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-700">
          Email is not set up yet, so a SACCO that joins can’t receive its code. Its details are still saved here as
          “not confirmed”, for you to call.
        </p>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {(['', ...STAGES] as const).map((s) => (
          <button
            key={s || 'ALL'}
            onClick={() => choose(setStage)(s)}
            aria-pressed={stage === s}
            className={`rounded-full px-3 py-1 text-[11px] font-medium ${
              stage === s ? 'bg-indigo-600 text-white' : 'bg-surface border border-mid text-ink-muted hover:text-ink'
            }`}
          >
            {s ? `${STAGE_LABEL[s]} ${summary?.stages[s] ?? ''}` : 'All'}
          </button>
        ))}
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        <input
          type="search"
          aria-label="Search by name"
          placeholder="Search by name"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          className={`${control} w-56`}
        />
        <select aria-label="Licence" value={licence} onChange={(e) => choose(setLicence)(e.target.value)} className={control}>
          <option value="">Any licence</option>
          <option value="DEPOSIT_TAKING">Deposit-taking</option>
          <option value="NON_DEPOSIT_TAKING">Non-deposit-taking</option>
          <option value="OTHER">Not on the SASRA list</option>
        </select>
        <select aria-label="County" value={county} onChange={(e) => choose(setCounty)(e.target.value)} className={control}>
          <option value="">Any county</option>
          {summary?.counties.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>

      {selectedId && <PilotSaccoDetail key={selectedId} id={selectedId} onClose={() => setSelectedId(null)} />}

      <Card padding="none">
        {error ? (
          <div className="p-4 text-xs text-red-600">
            Could not load the list
            {(error as { status?: number })?.status === 403 ? ' (super-admin role required).' : '.'}
          </div>
        ) : (
          <DataTable<PilotProspect>
            loading={isLoading}
            emptyMessage={
              reached?.total === 0 ? 'The list is empty. Load the SASRA list on the server, or add a SACCO.' : 'No SACCOs match.'
            }
            data={data?.results ?? []}
            keyExtractor={(row) => row.id}
            onRowClick={(row) => {
              setSelectedId(row.id)
              window.scrollTo({ top: 0 })
            }}
            rowClassName={(row) => (row.id === selectedId ? 'bg-violet-50' : '')}
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={data?.count ?? 0}
            onPageChange={setPage}
            columns={[
              { key: 'name', header: 'SACCO', render: (row) => <span className="font-medium">{row.name}</span> },
              { key: 'county', header: 'County', render: (row) => row.county || '—' },
              { key: 'contact_email', header: 'Email', render: (row) => row.contact_email || 'Not found yet' },
              {
                key: 'stage',
                header: 'Stage',
                render: (row) => <Badge variant={STAGE_VARIANT[row.stage]}>{STAGE_LABEL[row.stage]}</Badge>,
              },
              { key: 'visit_count', header: 'Visits', render: (row) => row.visit_count },
              { key: 'sent_at', header: 'Sent', render: (row) => formatDate(row.sent_at) },
              { key: 'last', header: 'Last activity', render: (row) => formatDate(lastActivity(row)) },
            ]}
          />
        )}
      </Card>
    </div>
  )
}
