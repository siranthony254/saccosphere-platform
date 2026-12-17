import { MeetingWork, Zones } from './MeetingWork'
import { WorkflowForm } from '../../components/ui/WorkflowForm'
import { Elections } from './Elections'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import { InfoTip } from '@saccosphere/ui'

export function GovernanceManagement() {
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<'meetings' | 'zones' | 'elections'>('meetings')

  // Meeting form state
  const [meetingType, setMeetingType] = useState<'AGM' | 'SGM' | 'ADM'>('AGM')
  const [meetingTitle, setMeetingTitle] = useState('')
  const [meetingDate, setMeetingDate] = useState('')
  const [meetingVenue, setMeetingVenue] = useState('')
  const [year,setYear] = useState('')
  const [selectedMeeting, setSelectedMeeting] = useState<any | null>(null)



  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  // Queries
  const { data: rawMeetings, isLoading: isMeetingsLoading, isError: meetingsError } = useQuery({
    queryKey: ['governance-meetings'],
    queryFn: () => api.governance.getMeetings(),
  })
  const meetings = Array.isArray(rawMeetings) ? rawMeetings : (rawMeetings as any)?.results ?? []

  const { data: rawZones, isError: zonesError } = useQuery({
    queryKey: ['governance-zones'],
    queryFn: () => api.governance.getZones(),
  })
  const zones = Array.isArray(rawZones) ? rawZones : (rawZones as any)?.results ?? []


  // Meeting Motions & Quorum
  const { data: quorumData } = useQuery({
    queryKey: ['meeting-quorum', selectedMeeting?.id],
    queryFn: () => (selectedMeeting?.id ? api.governance.getQuorum(selectedMeeting.id) : null),
    enabled: Boolean(selectedMeeting?.id),
    refetchInterval: 10_000,
  })




  // Mutations
  const createMeetingMutation = useMutation({
    mutationFn: (data: { meeting_type: 'AGM' | 'SGM' | 'ADM'; title: string; scheduled_at: string; venue_or_mode?: string; financial_year?: string; is_delegate_only:boolean }) =>
      api.governance.createMeeting(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['governance-meetings'] })
      setMeetingTitle('')
      setStatusMsg('Meeting scheduled successfully.')
      setTimeout(() => setStatusMsg(null), 4000)
    },
    onError: (err: any) => setStatusMsg(err?.message || 'Failed to schedule meeting.'),
  })

  const openMeetingMutation = useMutation({
    mutationFn: (id: string) => api.governance.openMeeting(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['governance-meetings'] })
      setSelectedMeeting(res)
      setStatusMsg('Meeting opened. Member check-ins active.')
    },
  })

  const closeMeetingMutation = useMutation({
    mutationFn: (id: string) => api.governance.closeMeeting(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['governance-meetings'] })
      setSelectedMeeting(res)
      setStatusMsg(res.status === 'ADJOURNED_NO_QUORUM' ? 'Adjourned without quorum.' : 'Meeting closed.')
    },
  })




  return (
    <div className="p-5 space-y-5">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <div className="text-xl font-bold text-ink flex items-center gap-1.5">
            AGM, Delegate &amp; Secret Ballot Governance
            <InfoTip text="Run annual general meetings and committee elections, record attendance and motions, and keep a tamper-evident record of what members voted for." label="About AGM & Governance" />
          </div>
          <div className="text-xs text-ink-muted">
            Statutory general meetings, quorum tracking, certified resolutions, electoral zones &amp; anonymous secret-ballot elections.
          </div>
        </div>
      </div>

      {(zonesError || meetingsError) && <p role="alert">Could not load {zonesError ? 'zones' : 'meetings'}.</p>}
      {(openMeetingMutation.error || closeMeetingMutation.error) && <p role="alert">{openMeetingMutation.error?.message || closeMeetingMutation.error?.message}</p>}
      {statusMsg && (
        <div className="p-3 bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs rounded-lg font-semibold">
          {statusMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-[#e5ede9] gap-4 text-sm font-medium">
        <button
          onClick={() => setActiveTab('meetings')}
          className={`pb-2.5 px-1 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'meetings'
              ? 'border-violet-600 text-violet-700 font-semibold'
              : 'border-transparent text-ink-muted hover:text-ink'
          }`}
        >
          General Meetings ({meetings.length})
        </button>
        <button
          onClick={() => setActiveTab('zones')}
          className={`pb-2.5 px-1 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'zones'
              ? 'border-violet-600 text-violet-700 font-semibold'
              : 'border-transparent text-ink-muted hover:text-ink'
          }`}
        >
          Electoral Zones &amp; Delegates
        </button>
        <button
          onClick={() => setActiveTab('elections')}
          className={`pb-2.5 px-1 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'elections'
              ? 'border-violet-600 text-violet-700 font-semibold'
              : 'border-transparent text-ink-muted hover:text-ink'
          }`}
        >
          Secret-Ballot Elections
        </button>
      </div>

      {/* TAB 1: MEETINGS */}
      {activeTab === 'meetings' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white border border-[#e5ede9] rounded-[10px] p-4 space-y-3 shadow-sm md:col-span-1">
            <div className="font-bold text-base text-ink">Schedule Meeting</div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!meetingTitle) return
                createMeetingMutation.mutate({
                  meeting_type: meetingType,
                  title: meetingTitle,
                  scheduled_at: new Date(meetingDate).toISOString(),
                  venue_or_mode: meetingVenue, is_delegate_only:meetingType==='ADM', financial_year:meetingType==='AGM'?year:undefined,
                })
              }}
              className="space-y-3"
            >
              <div>
                <label className="text-xs text-ink-muted mb-1 block">Meeting Type</label>
                <select
                  value={meetingType}
                  onChange={(e) => setMeetingType(e.target.value as any)}
                  className="w-full p-2 border border-ink-faint rounded text-xs bg-white"
                >
                  <option value="AGM">AGM (Annual General Meeting)</option>
                  <option value="SGM">SGM (Special General Meeting)</option>
                  <option value="ADM">ADM (Annual Delegates Meeting — Delegate Only)</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-ink-muted mb-1 block">Title</label>
                <input
                  type="text"
                  placeholder="e.g. 2026 Annual General Meeting"
                  value={meetingTitle}
                  onChange={(e) => setMeetingTitle(e.target.value)}
                  className="w-full p-2 border border-ink-faint rounded text-xs bg-white"
                  required
                />
              </div>

              <div>
                <label className="text-xs text-ink-muted mb-1 block">Scheduled Date &amp; Time</label>
                <input
                  type="datetime-local"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  className="w-full p-2 border border-ink-faint rounded text-xs bg-white"
                  required
                />
              </div>

              <div>
                <label className="text-xs text-ink-muted mb-1 block">Venue</label>
                <input
                  type="text"
                  placeholder="Venue or Virtual Link"
                  value={meetingVenue}
                  onChange={(e) => setMeetingVenue(e.target.value)}
                  className="w-full p-2 border border-ink-faint rounded text-xs bg-white"
                />
              </div>

              {meetingType==='AGM' && <label>Financial year<input required pattern="[0-9]{4}/[0-9]{4}" placeholder="YYYY/YYYY" value={year} onChange={e=>setYear(e.target.value)} className="block border rounded p-2"/></label>}
              <button type="submit"
                disabled={createMeetingMutation.isPending || !meetingDate || !meetingTitle.trim()}
                className="w-full py-2 bg-violet-600 hover:bg-violet-700 text-white font-semibold text-xs rounded cursor-pointer"
              >
                Schedule Meeting
              </button>
            </form>
          </div>

          <div className="bg-white border border-[#e5ede9] rounded-[10px] p-4 space-y-4 shadow-sm md:col-span-2">
            <div className="font-bold text-base text-ink">Meetings &amp; Quorum Live Tracker</div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#e5ede9] text-ink-muted font-semibold bg-surface-2">
                    <th className="py-2 px-3">Meeting Title</th>
                    <th className="py-2 px-3">Type</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Scheduled At</th>
                    <th className="py-2 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5ede9]">
                  {isMeetingsLoading ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-ink-muted">Loading meetings...</td>
                    </tr>
                  ) : meetings.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-ink-muted">No scheduled meetings.</td>
                    </tr>
                  ) : (
                    meetings.map((m: any) => (
                      <tr key={m.id} className="hover:bg-surface-1">
                        <td className="py-2.5 px-3 font-semibold text-ink">{m.title}</td>
                        <td className="py-2.5 px-3 uppercase text-ink-soft">{m.meeting_type}</td>
                        <td className="py-2.5 px-3 font-bold text-violet-700">{m.status}</td>
                        <td className="py-2.5 px-3 text-ink-muted">{m.scheduled_at ? new Date(m.scheduled_at).toLocaleString() : '—'}</td>
                        <td className="py-2.5 px-3 text-right space-x-1">
                          <button
                            onClick={() => setSelectedMeeting(m)}
                            className="px-2 py-1 bg-violet-600 hover:bg-violet-700 text-white rounded text-[10px] font-bold cursor-pointer"
                          >
                            Inspect
                          </button>
                          {m.status === 'DRAFT' && <WorkflowForm label="Send notice" confirmText="Send this meeting notice to members?" submit={async ()=>{
                            const result = await api.governance.sendNotice(m.id)
                            setSelectedMeeting(result)
                            return result
                          }} refresh={()=>queryClient.invalidateQueries({queryKey:['governance-meetings']})}/>}
                          {m.status === 'NOTICE_SENT' && (
                            <button
                              onClick={() => openMeetingMutation.mutate(m.id)}
                              className="px-2 py-1 bg-mint-600 text-white rounded text-[10px] font-bold cursor-pointer"
                            >
                              Open Meeting
                            </button>
                          )}
                          {m.status === 'OPEN' && (
                            <button
                              onClick={() => closeMeetingMutation.mutate(m.id)}
                              className="px-2 py-1 bg-red-600 text-white rounded text-[10px] font-bold cursor-pointer"
                            >
                              Close
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {selectedMeeting && (
              <div className="border-t border-[#e5ede9] pt-4 space-y-4 bg-surface-2 p-4 rounded-xl">
                <div className="flex justify-between items-center text-xs">
                  <div>
                    <div className="font-bold text-sm text-ink">{selectedMeeting.title} ({selectedMeeting.meeting_type})<small className="block">{selectedMeeting.id}</small></div>
                    <div className="text-ink-muted">Status: {selectedMeeting.status}</div>
                  </div>
                  {quorumData && (
                    <div className="text-right">
                      <div className="font-bold text-violet-700 flex items-center justify-end gap-1.5">
                        Attendance: {quorumData.attendee_count ?? 0} / {quorumData.eligible_voter_count ?? 0} (needs {quorumData.quorum_fraction_required != null ? `${(quorumData.quorum_fraction_required * 100).toFixed(0)}%` : '—'})
                        <InfoTip text="Quorum is the minimum share of eligible voters who must be present for any vote taken at this meeting to count." label="What is quorum?" />
                      </div>
                      <div className="text-[10px] text-ink-muted">Enough people here to vote: {quorumData.quorum_met ? 'Yes' : 'Not yet'}</div>
                    </div>
                  )}
                </div>

                <MeetingWork key={selectedMeeting.id} id={selectedMeeting.id} status={selectedMeeting.status} />
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'zones' && <Zones zones={zones} refresh={() => queryClient.invalidateQueries({queryKey:['governance-zones']})} />}

      {activeTab === 'elections' && <Elections meetings={meetings} zones={zones} />}
    </div>
  )
}
