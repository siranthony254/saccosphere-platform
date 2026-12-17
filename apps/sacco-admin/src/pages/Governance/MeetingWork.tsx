import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import { WorkflowForm, field } from '../../components/ui/WorkflowForm'
import { MembershipPicker } from '../../components/ui/MembershipPicker'
const g = api.governance

export function MeetingWork({ id, status }: { id: string; status: string }) {
  const [kind, setKind] = useState('GENERIC')
  const agenda = useQuery({ queryKey: ['agenda', id], queryFn: () => g.getAgendaItems(id) })
  const motions = useQuery({ queryKey: ['meeting-motions', id], queryFn: () => g.getMotions(id) })
  const declarations = useQuery({
    queryKey: ['motion-dividends'],
    queryFn: () => api.saccoAdmin.getDividendDeclarations(),
    enabled: kind === 'DIVIDEND_RATE',
  })
  const minutes = useQuery({
    queryKey: ['minutes', id],
    queryFn: async () => {
      try {
        return await g.getMinutes(id)
      } catch (error) {
        if ((error as { status?: number }).status === 404) return null
        throw error
      }
    },
  })
  const [draft, setDraft] = useState<string>()
  const editable = ['DRAFT', 'NOTICE_SENT', 'OPEN'].includes(status)
  return (
    <div className="space-y-3 text-xs">
      <h3 className="font-bold">Agenda</h3>
      {agenda.isError && <p role="alert">Agenda unavailable</p>}
      {agenda.data?.map((a) => (
        <p key={a.id}>
          {a.order}. {a.title} · {a.description}
        </p>
      ))}
      {editable && (
        <WorkflowForm
          label="Add agenda item"
          submit={(d) =>
            g.addAgendaItem(id, {
              title: field(d, 'title'),
              order: Number(field(d, 'order')),
              description: field(d, 'description'),
            })
          }
          refresh={() => agenda.refetch()}
        >
          <label>
            Order
            <input type="number" name="order" min="1" required />
          </label>
          <label>
            Title
            <input name="title" required maxLength={200} />
          </label>
          <label>
            Description
            <input name="description" />
          </label>
        </WorkflowForm>
      )}
      <h3 className="font-bold">Motions</h3>
      {motions.isError && <p role="alert">Motions unavailable</p>}
      {motions.data?.map((m) => (
        <div key={m.id} className="space-y-2">
          <p>
            {m.title} · {m.motion_type} · {m.status}
          </p>
          {m.status === 'PROPOSED' && status === 'OPEN' && (
            <WorkflowForm
              label="Record tally"
              refresh={() => motions.refetch()}
              submit={(d) =>
                g.recordMotionVote(m.id, {
                  votes_for: Number(field(d, 'for')),
                  votes_against: Number(field(d, 'against')),
                  votes_abstain: Number(field(d, 'abstain')),
                  passed: field(d, 'outcome') === 'passed',
                })
              }
            >
              {['for', 'against', 'abstain'].map((key) => (
                <label key={key}>
                  Votes {key}
                  <input name={key} type="number" min="0" required />
                </label>
              ))}
              <label>
                Outcome
                <select name="outcome" required>
                  <option value="">Choose</option>
                  <option value="passed">Passed</option>
                  <option value="failed">Failed</option>
                </select>
              </label>
            </WorkflowForm>
          )}
          {m.status === 'VOTED' && (
            <WorkflowForm
              label="Submit resolution for certification"
              submit={() => g.certifyMotion(m.id)}
              refresh={() => motions.refetch()}
            />
          )}
        </div>
      ))}
      {editable && (
        <WorkflowForm
          label="Propose motion"
          refresh={() => motions.refetch()}
          submit={(d) =>
            g.createMotion(id, {
              title: field(d, 'title'),
              description: field(d, 'description'),
              motion_type: kind,
              agenda_item: field(d, 'agenda') || undefined,
              dividend_declaration: field(d, 'declaration') || undefined,
              resolved_rate: field(d, 'rate') || undefined,
            })
          }
        >
          <label>
            Title
            <input name="title" maxLength={200} required />
          </label>
          <label>
            Description
            <input name="description" />
          </label>
          <label>
            Agenda
            <select name="agenda">
              <option value="">None</option>
              {agenda.data?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Type
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              {['GENERIC', 'INTEREST_RATE', 'BYLAW_AMENDMENT', 'DIVIDEND_RATE', 'OTHER'].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          {kind === 'DIVIDEND_RATE' && (
            <>
              <label>
                Declaration
                <select name="declaration" required>
                  <option value="">{declarations.isError ? 'Unavailable' : 'Choose declaration'}</option>
                  {declarations.data
                    ?.filter((d) => d.status === 'DRAFT')
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.financial_year} · {d.savings_type_name} · {d.id}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Proposed rate (%)
                <input type="number" name="rate" min="0" max="100" step="0.01" required />
              </label>
            </>
          )}
        </WorkflowForm>
      )}
      <h3 className="font-bold">Minutes</h3>
      {minutes.isError ? (
        <p role="alert">Minutes unavailable.</p>
      ) : (
        minutes.isSuccess &&
        (minutes.data?.finalized_at ? (
          <p className="whitespace-pre-wrap">
            Finalized {minutes.data.finalized_at} · {minutes.data.content}
          </p>
        ) : (
          <>
            <WorkflowForm
              label="Save minutes"
              submit={(d) => g.updateMinutes(id, field(d, 'content'))}
              refresh={async () => {
                await minutes.refetch()
                setDraft(undefined)
              }}
            >
              <label className="w-full">
                Meeting record
                <textarea
                  name="content"
                  rows={5}
                  required
                  value={draft ?? minutes.data?.content ?? ''}
                  onChange={(e) => setDraft(e.target.value)}
                />
              </label>
            </WorkflowForm>
            {minutes.data?.content && (
              <WorkflowForm
                label="Finalize saved minutes"
                disabled={draft !== undefined}
                confirmText="Finalize the saved record?"
                submit={() => g.finalizeMinutes(id)}
                refresh={() => minutes.refetch()}
              />
            )}
          </>
        ))
      )}
    </div>
  )
}

export function Zones({
  zones,
  refresh,
}: {
  zones: { id: string; name: string; is_active: boolean }[]
  refresh: () => unknown
}) {
  const [zone, setZone] = useState('')
  const [member, setMember] = useState('')
  const delegates = useQuery({
    queryKey: ['zone-delegates', zone],
    queryFn: () => g.getZoneDelegates(zone),
    enabled: !!zone,
  })
  return (
    <div className="space-y-3 text-sm">
      <WorkflowForm
        label="Create zone"
        submit={(d) => g.createZone({ name: field(d, 'name') })}
        refresh={refresh}
      >
        <label>
          Zone name
          <input name="name" required />
        </label>
      </WorkflowForm>
      <label>
        Electoral zone{' '}
        <select
          className="rounded border p-2"
          value={zone}
          onChange={(e) => {
            setZone(e.target.value)
            setMember('')
          }}
        >
          <option value="">Select zone</option>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name}
              {!z.is_active && ' (inactive)'}
            </option>
          ))}
        </select>
      </label>
      {zones.some((z) => z.id === zone && z.is_active) && (
        <WorkflowForm
          key={zone}
          label="Assign member"
          confirmText="Assign this membership to the selected zone?"
          submit={() => g.assignMemberToZone(zone, { membership_id: member })}
          refresh={() => setMember('')}
        >
          <MembershipPicker value={member} onChange={setMember} required />
        </WorkflowForm>
      )}
      {zone &&
        (delegates.isError ? (
          <p role="alert">Delegate roster unavailable.</p>
        ) : (
          delegates.isSuccess && (
            <>
              <h3>Active delegates ({delegates.data.length})</h3>
              {delegates.data.map((d) => (
                <p key={d.id}>
                  Delegate {d.id} · Membership {d.membership} · {d.term_start} – {d.term_end}
                </p>
              ))}
            </>
          )
        ))}
    </div>
  )
}
