import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import { WorkflowForm, field, iso } from '../../components/ui/WorkflowForm'

const g = api.governance
type Kind = Parameters<typeof g.createElection>[0]['election_type']
export function Elections({
  meetings,
  zones,
}: {
  meetings: { id: string; title: string }[]
  zones: { id: string; name: string; is_active: boolean }[]
}) {
  const [kind, setKind] = useState<Kind>('BOARD')
  const [selected, select] = useState('')
  const list = useQuery({ queryKey: ['governance-elections'], queryFn: () => g.getElections() })
  const current = list.data?.find((row) => row.id === selected)
  const checks = useQuery({
    queryKey: ['vetting-items'],
    queryFn: () => g.getVettingChecklistItems(),
    enabled: !!current,
  })
  const results = useQuery({
    queryKey: ['election-results', selected],
    queryFn: () => g.getElectionResults(selected),
    enabled: current?.status === 'CERTIFIED',
  })
  const refresh = () => list.refetch()
  return (
    <div className="space-y-4 text-sm">
      <WorkflowForm
        label="Create election"
        refresh={refresh}
        submit={async (d) => {
          const result = await g.createElection({
            election_type: kind,
            meeting: field(d, 'meeting') || undefined,
            zone: field(d, 'zone') || undefined,
            seats_available: Number(field(d, 'seats')),
            nomination_opens_at: iso(d, 'start'),
            nomination_closes_at: iso(d, 'end'),
            voting_opens_at: iso(d, 'opens'),
            voting_closes_at: iso(d, 'closes'),
          })
          select(result.id)
          return 'Election created in draft.'
        }}
      >
        <label>
          Election
          <select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
            <option value="BOARD">Board</option>
            <option value="SUPERVISORY_COMMITTEE">Supervisory committee</option>
            <option value="DELEGATE">Delegate</option>
          </select>
        </label>
        <label>
          Meeting
          <select name="meeting">
            <option value="">Standalone</option>
            {meetings.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        </label>
        {kind === 'DELEGATE' && (
          <label>
            Zone
            <select name="zone" required>
              <option value="">Select zone</option>
              {zones
                .filter((z) => z.is_active)
                .map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
            </select>
          </label>
        )}
        <label>
          Seats
          <input type="number" name="seats" min="1" max="32767" defaultValue="1" required />
        </label>
        {['Nominations open', 'Nominations close', 'Voting opens', 'Voting closes'].map((label, i) => (
          <label key={label}>
            {label}
            <input name={['start', 'end', 'opens', 'closes'][i]} type="datetime-local" />
          </label>
        ))}
      </WorkflowForm>
      <button className="underline" onClick={refresh}>
        Refresh elections
      </button>
      {list.isError ? (
        <p role="alert">Elections unavailable.</p>
      ) : list.isLoading ? (
        <p>Loading elections…</p>
      ) : list.data?.length ? (
        list.data.map((e) => (
          <button
            key={e.id}
            onClick={() => select(e.id)}
            aria-pressed={selected === e.id}
            className="block w-full rounded border bg-white p-3 text-left aria-pressed:border-violet-600"
          >
            {e.election_type.replaceAll('_', ' ')} ·{' '}
            {zones.find((z) => z.id === e.zone)?.name ||
              meetings.find((m) => m.id === e.meeting)?.title ||
              'Standalone'}{' '}
            · {e.seats_available} seats · {e.status}
            <small className="block">{e.id}</small>
          </button>
        ))
      ) : (
        <p>No elections yet.</p>
      )}
      {current && !list.isError && (
        <section key={selected + current.status} className="space-y-3">
          <h3 className="font-semibold">
            {current.election_type} · {selected}
          </h3>
          <p>
            Voting from {current.voting_opens_at || 'unscheduled'} to{' '}
            {current.voting_closes_at || 'unscheduled'}
          </p>
          {current.status === 'DRAFT' && current.election_type !== 'RECALL_VOTE' && (
            <p>
              The server has no action to open nominations. Scheduling dates alone does not advance this
              draft.
            </p>
          )}
          {['DRAFT', 'NOMINATIONS_OPEN', 'VETTING'].includes(current.status) &&
            current.election_type !== 'RECALL_VOTE' && (
              <>
                <WorkflowForm
                  label="Add checklist item"
                  refresh={() => checks.refetch()}
                  submit={(d) =>
                    g.createVettingChecklistItem({
                      label: field(d, 'label'),
                      is_required: d.has('required'),
                      applies_to_election_type: current.election_type,
                    })
                  }
                >
                  <label>
                    Check for all {current.election_type} elections
                    <input name="label" required maxLength={200} />
                  </label>
                  <label>
                    Required
                    <input type="checkbox" name="required" defaultChecked />
                  </label>
                </WorkflowForm>
                {checks.isError ? (
                  <p role="alert">Checklist unavailable.</p>
                ) : (
                  checks.data
                    ?.filter(
                      (c) =>
                        c.is_active && ['ALL', current.election_type].includes(c.applies_to_election_type)
                    )
                    .map((c) => (
                      <div key={c.id}>
                        {c.label} · {c.is_required ? 'Required' : 'Optional'}
                        {current.status === 'VETTING' && (
                          <WorkflowForm
                            label="Record check"
                            confirmText="Have you verified this candidate ID against the election register?"
                            submit={(d) =>
                              g.submitVettingResponse(field(d, 'candidate'), {
                                checklist_item_id: c.id,
                                passed: field(d, 'result') === 'pass',
                                notes: field(d, 'notes'),
                              })
                            }
                          >
                            <label>
                              Candidate ID
                              <input name="candidate" required />
                            </label>
                            <label>
                              Decision
                              <select name="result" required>
                                <option value="">Choose</option>
                                <option value="pass">Pass</option>
                                <option value="fail">Fail</option>
                              </select>
                            </label>
                            <label>
                              Notes
                              <input name="notes" />
                            </label>
                          </WorkflowForm>
                        )}
                      </div>
                    ))
                )}
                {current.status === 'VETTING' && (
                  <WorkflowForm
                    label="Finalize candidates"
                    disabled={!checks.isSuccess}
                    refresh={refresh}
                    confirmText="The server does not expose a roster here. Have you verified all candidates independently? Finalization disqualifies remaining unvetted candidates."
                    submit={() => g.finalizeCandidates(selected)}
                  />
                )}
              </>
            )}
          {(current.status === 'CANDIDATES_FINALIZED' ||
            (current.election_type === 'RECALL_VOTE' && current.status === 'DRAFT')) && (
            <WorkflowForm
              label="Open voting"
              refresh={refresh}
              confirmText="Open this election for voting?"
              submit={() => {
                if (current.voting_closes_at && Date.parse(current.voting_closes_at) <= Date.now())
                  throw new Error('The voting window has expired.')
                return g.openVoting(selected, {
                  voting_opens_at: current.voting_opens_at || undefined,
                  voting_closes_at: current.voting_closes_at || undefined,
                })
              }}
            />
          )}
          {current.status === 'VOTING_OPEN' && (
            <WorkflowForm
              label="Close voting and tally"
              refresh={refresh}
              confirmText="Close voting now?"
              submit={() => g.closeVoting(selected)}
            />
          )}
          {current.status === 'TALLYING' && (
            <WorkflowForm
              label="Submit certification"
              refresh={refresh}
              submit={(d) => g.certifyElection(selected, { term_end: iso(d, 'term') })}
            >
              {current.election_type === 'DELEGATE' && (
                <label>
                  Delegate term ends
                  <input name="term" type="datetime-local" required />
                </label>
              )}
            </WorkflowForm>
          )}
          {current.status === 'CERTIFIED' && (
            <div>
              <h4>Certified results</h4>
              {results.isError
                ? 'Results unavailable'
                : results.data?.map(
                    (r: { option_code: string; votes_count: number; is_elected: boolean }) => (
                      <p key={r.option_code}>
                        {r.option_code} · {r.votes_count} votes {r.is_elected && '· Elected'}
                      </p>
                    )
                  )}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
