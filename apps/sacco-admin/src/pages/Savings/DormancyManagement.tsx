import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import { InfoTip } from '@saccosphere/ui'
import { PageHeader } from '../../components/ui/PageHeader'
import { Card } from '../../components/ui/Card'
import { useMembers } from '../../hooks/useMembers'
import { currencyCode } from '@saccosphere/config'

type PickedMember = { id: string; label: string }

function MemberPicker({ selected, setSelected }: { selected: PickedMember | null; setSelected: (v: PickedMember | null) => void }) {
  const [search, setSearch] = useState('')
  const { data: results } = useMembers({ search: search || undefined })
  return (
    <div>
      <input
        type="text"
        placeholder="Search by name or member number"
        value={selected ? '' : search}
        onChange={(e) => { setSearch(e.target.value); setSelected(null) }}
        className="w-full p-2 border border-[#e5ede9] rounded text-xs bg-white"
        disabled={!!selected}
      />
      {selected ? (
        <div className="mt-1 flex items-center justify-between bg-surface-2 rounded px-2 py-1 text-xs">
          <span className="text-ink font-medium">{selected.label}</span>
          <button type="button" onClick={() => setSelected(null)} className="text-violet-700 font-semibold">Change</button>
        </div>
      ) : search && (results?.results ?? []).length > 0 ? (
        <div className="mt-1 space-y-1 max-h-28 overflow-y-auto">
          {(results?.results ?? []).map((m: any) => (
            <button
              type="button"
              key={m.id}
              onClick={() => setSelected({ id: m.id, label: `${m.first_name} ${m.last_name} · ${m.member_number}` })}
              className="w-full text-left px-2 py-1 bg-surface-2 hover:bg-surface-1 rounded text-xs"
            >
              {m.first_name} {m.last_name} · {m.member_number}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

const OUTREACH_CHANNELS = [
  { value: 'SMS', label: 'SMS' },
  { value: 'CALL', label: 'Phone call' },
  { value: 'OTHER', label: 'Other' },
]

const OUTREACH_OUTCOMES = [
  { value: 'REACHED', label: 'Reached the member' },
  { value: 'NO_ANSWER', label: 'No answer' },
  { value: 'WRONG_NUMBER', label: 'Wrong number' },
  { value: 'OTHER', label: 'Other' },
]

export function DormancyManagement() {
  const [activeTab, setActiveTab] = useState<'dormant' | 'ufaa'>('dormant')

  return (
    <div className="p-5 space-y-5">
      <PageHeader
        title="Dormant Accounts &amp; UFAA"
        subtitle="Savings that have gone quiet, outreach to reactivate them, and surrendering unclaimed funds to UFAA when required"
        info="An account goes dormant after a long stretch with no member-initiated activity. Log every attempt to reach the member here — once a deposit has been dormant long enough and a UFAA annual return is filed, it can be surrendered to the Unclaimed Financial Assets Authority."
      />

      <div className="flex gap-2 border-b border-[#e5ede9]">
        {(['dormant', 'ufaa'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-xs font-semibold cursor-pointer ${
              activeTab === tab ? 'border-b-2 border-violet-600 text-violet-700' : 'text-ink-muted'
            }`}
          >
            {tab === 'dormant' ? 'Dormant Accounts' : 'UFAA Surrender'}
          </button>
        ))}
      </div>

      {activeTab === 'dormant' ? <DormantAccountsTab /> : <UfaaSurrenderTab />}
    </div>
  )
}

function DormantAccountsTab() {
  // There is no bulk "list dormant savings for this SACCO" endpoint on the
  // backend — /services/savings/ is self-scoped to the calling user, not
  // tenant-wide, so an admin's own request there returns nothing useful.
  // The only admin-facing dormancy data is per-saving, by id
  // (SavingsDormancyView) — so this searches a specific member first,
  // the same way a real dormancy follow-up usually starts (a member or
  // their family gets in touch), rather than a SACCO-wide browse list.
  const [member, setMember] = useState<PickedMember | null>(null)
  const [selectedSavingId, setSelectedSavingId] = useState<string | null>(null)
  const [channel, setChannel] = useState('SMS')
  const [outcome, setOutcome] = useState('REACHED')
  const [notes, setNotes] = useState('')
  const queryClient = useQueryClient()

  const { data: memberDetail, isLoading } = useQuery({
    queryKey: ['dormancy-member', member?.id],
    queryFn: () => api.saccoAdmin.getMember(member!.id),
    enabled: !!member,
  })
  const dormantSavings = (memberDetail?.savings_breakdown ?? []).filter((s: any) => s.status === 'dormant')

  const { data: detail, isLoading: isDetailLoading } = useQuery({
    queryKey: ['dormancy-detail', selectedSavingId],
    queryFn: () => api.dormancy.getDormancyStatus(selectedSavingId as string),
    enabled: !!selectedSavingId,
  })

  const logOutreachMutation = useMutation({
    mutationFn: () => api.dormancy.logOutreach(selectedSavingId as string, { channel, outcome, notes: notes || undefined }),
    onSuccess: () => {
      setNotes('')
      queryClient.invalidateQueries({ queryKey: ['dormancy-detail', selectedSavingId] })
    },
  })

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      <Card title="Find a Member's Dormant Accounts" className="md:col-span-2">
        <div className="text-xs text-ink-muted mb-3 flex items-start gap-1.5">
          <span>Search for the member, then pick one of their dormant accounts below to view outreach history and log a new attempt.</span>
          <InfoTip text="There's no SACCO-wide list of every dormant account yet — this looks up one member's accounts at a time, same as how a dormancy follow-up usually starts (the member or their family gets in touch)." label="Why search by member" />
        </div>
        <div className="mb-3 max-w-sm">
          <MemberPicker selected={member} setSelected={(v) => { setMember(v); setSelectedSavingId(null) }} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#e5ede9] text-ink-muted font-semibold bg-surface-2">
                <th className="py-2 px-3">Account Type</th>
                <th className="py-2 px-3 text-right">Balance</th>
                <th className="py-2 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5ede9]">
              {!member ? (
                <tr><td colSpan={3} className="py-6 text-center text-ink-muted">Search for a member to see their dormant accounts.</td></tr>
              ) : isLoading ? (
                <tr><td colSpan={3} className="py-6 text-center text-ink-muted">Loading accounts...</td></tr>
              ) : dormantSavings.length === 0 ? (
                <tr><td colSpan={3} className="py-6 text-center text-ink-muted">This member has no dormant accounts.</td></tr>
              ) : (
                dormantSavings.map((s: any, i: number) => (
                  <tr key={s.id ?? `${s.savings_type}-${i}`} className="hover:bg-surface-1">
                    <td className="py-2.5 px-3 text-ink-soft">{s.savings_type}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{currencyCode()} {Number(s.amount ?? 0).toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-right">
                      {s.id ? (
                        <button
                          onClick={() => setSelectedSavingId(s.id)}
                          className="px-2 py-1 bg-violet-600 hover:bg-violet-700 text-white rounded text-[10px] font-bold cursor-pointer"
                        >
                          View &amp; Log Outreach
                        </button>
                      ) : (
                        <span className="text-ink-faint" title="The member-lookup response doesn't include this account's id yet — a backend fix (AdminMemberDetailSerializer.get_savings_breakdown) is needed before this specific account can be opened.">
                          Unavailable
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Outreach" className="md:col-span-1">
        {!selectedSavingId ? (
          <div className="text-xs text-ink-muted p-2">Select a dormant account to view its outreach history and log a new attempt.</div>
        ) : isDetailLoading ? (
          <div className="text-xs text-ink-muted p-2">Loading...</div>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="bg-surface-2 p-3 rounded border">
              <div className="font-bold text-ink">
                {member?.label ?? 'Member'}
              </div>
              <div className="text-ink-muted">
                Dormant since {detail?.dormant_since ? new Date(detail.dormant_since).toLocaleDateString() : '—'}
              </div>
              <div className="text-ink-muted">
                Last activity: {detail?.last_transaction_date ? new Date(detail.last_transaction_date).toLocaleDateString() : 'Never'}
              </div>
            </div>

            <div>
              <div className="font-bold text-ink mb-2">Past attempts</div>
              {detail?.outreach_attempts?.length ? (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {detail.outreach_attempts.map((a: any) => (
                    <div key={a.id} className="border-b border-[#e5ede9] pb-1.5">
                      <div className="font-semibold text-ink">{a.channel} — {a.outcome.replace(/_/g, ' ')}</div>
                      <div className="text-ink-faint">{new Date(a.created_at ?? a.attempted_at).toLocaleString()}</div>
                      {!!a.notes && <div className="text-ink-muted">{a.notes}</div>}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-ink-muted">No outreach logged yet.</div>
              )}
            </div>

            <div className="border-t pt-3 space-y-2">
              <div className="font-bold text-ink flex items-center gap-1.5">
                Log a new attempt
                <InfoTip text="This records that an attempt was made to reach this member — it does not reactivate the account. Reactivation happens separately once the member responds and KYC is refreshed." label="What this does" />
              </div>
              <select value={channel} onChange={(e) => setChannel(e.target.value)} className="w-full p-2 border border-[#e5ede9] rounded text-xs bg-white">
                {OUTREACH_CHANNELS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
              <select value={outcome} onChange={(e) => setOutcome(e.target.value)} className="w-full p-2 border border-[#e5ede9] rounded text-xs bg-white">
                {OUTREACH_OUTCOMES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <textarea
                rows={2}
                placeholder="Notes (optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full p-2 border border-[#e5ede9] rounded text-xs bg-white"
              />
              <button
                onClick={() => logOutreachMutation.mutate()}
                disabled={logOutreachMutation.isPending}
                className="w-full py-2 bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs rounded cursor-pointer disabled:opacity-50"
              >
                Log Attempt
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}

function UfaaSurrenderTab() {
  const [returnInstanceId, setReturnInstanceId] = useState('')
  const [resultMsg, setResultMsg] = useState<string | null>(null)
  const queryClient = useQueryClient()

  const { data: candidates = [], isLoading } = useQuery({
    queryKey: ['ufaa-candidates'],
    queryFn: () => api.ufaa.getSurrenderCandidates(),
  })

  const { data: returnInstances = [] } = useQuery({
    queryKey: ['ufaa-return-instances'],
    queryFn: () => api.returns.getInstances({ template_code: 'UFAA_ANNUAL_RETURN' }),
  })
  const eligibleInstances = returnInstances.filter((r: any) => r.status === 'APPROVED' || r.status === 'FROZEN')

  const totalAmount = candidates.reduce((sum: number, c: any) => sum + Number(c.amount ?? 0), 0)

  const surrenderMutation = useMutation({
    mutationFn: () => api.ufaa.surrender({ return_instance_id: returnInstanceId }),
    onSuccess: (res: any) => {
      setResultMsg(`Surrendered ${res.surrendered_count} deposit(s) totalling ${currencyCode()} ${Number(res.surrendered_total ?? 0).toLocaleString()}.`)
      queryClient.invalidateQueries({ queryKey: ['ufaa-candidates'] })
    },
    onError: (err: any) => setResultMsg(err?.message || 'Surrender failed.'),
  })

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      <Card title="Surrender-Eligible Deposits" className="md:col-span-2">
        <div className="mb-3 text-xs text-ink-muted flex items-center gap-1.5">
          Deposits that have been dormant long enough to be surrendered to UFAA.
          <InfoTip text="Once surrendered, the SACCO no longer holds this money — the member (or their estate) claims it directly from UFAA, not from the SACCO." label="What happens on surrender" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#e5ede9] text-ink-muted font-semibold bg-surface-2">
                <th className="py-2 px-3">Member</th>
                <th className="py-2 px-3">Dormant Since</th>
                <th className="py-2 px-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5ede9]">
              {isLoading ? (
                <tr><td colSpan={3} className="py-6 text-center text-ink-muted">Loading...</td></tr>
              ) : candidates.length === 0 ? (
                <tr><td colSpan={3} className="py-6 text-center text-ink-muted">No deposits are currently eligible for surrender.</td></tr>
              ) : (
                candidates.map((c: any) => (
                  <tr key={c.saving_id} className="hover:bg-surface-1">
                    <td className="py-2.5 px-3 font-mono text-ink-soft">{c.membership_id}</td>
                    <td className="py-2.5 px-3 text-ink-muted">{c.dormant_since ? new Date(c.dormant_since).toLocaleDateString() : '—'}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold">{currencyCode()} {Number(c.amount ?? 0).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
            {candidates.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-[#e5ede9] font-bold">
                  <td className="py-2 px-3" colSpan={2}>Total</td>
                  <td className="py-2 px-3 text-right font-mono">{currencyCode()} {totalAmount.toLocaleString()}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>

      <Card title="Surrender to UFAA" className="md:col-span-1">
        <div className="space-y-3 text-xs">
          <div className="text-ink-muted">
            Requires an APPROVED or FROZEN UFAA Annual Return already filed for this SACCO — file it from Statutory Returns first if none is listed below.
          </div>
          <div>
            <label className="text-ink-muted block mb-1">UFAA Annual Return</label>
            <select
              value={returnInstanceId}
              onChange={(e) => setReturnInstanceId(e.target.value)}
              className="w-full p-2 border border-[#e5ede9] rounded text-xs bg-white"
            >
              <option value="">Select a filed return...</option>
              {eligibleInstances.map((r: any) => (
                <option key={r.id} value={r.id}>{r.period_end ?? r.id} ({r.status})</option>
              ))}
            </select>
            {eligibleInstances.length === 0 && (
              <div className="text-ink-faint mt-1">No APPROVED/FROZEN UFAA return found yet.</div>
            )}
          </div>
          <button
            onClick={() => surrenderMutation.mutate()}
            disabled={!returnInstanceId || candidates.length === 0 || surrenderMutation.isPending}
            className="w-full py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded cursor-pointer disabled:opacity-50"
          >
            Surrender All Eligible Deposits
          </button>
          {!!resultMsg && (
            <div className="p-2 bg-indigo-50 border border-indigo-200 text-indigo-900 rounded font-semibold">{resultMsg}</div>
          )}
        </div>
      </Card>
    </div>
  )
}
