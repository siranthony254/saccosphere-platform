'use client'

import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { pilotCall } from '@/lib/api'

type Opened = { sacco_name: string; joined: boolean; has_demo: boolean; interests: { code: string; label: string }[]; terms: string[] }
type View = 'loading' | 'gone' | 'error' | 'ready' | 'declined'

const input = 'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm'

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return <label className="grid gap-1 text-sm font-medium">{label}{children}{error && <span className="text-xs text-red-700">{error}</span>}</label>
}

function ReplyForm({ token, preview, opened }: { token: string; preview: boolean; opened: Opened }) {
  const [fields, setFields] = useState<Record<string, string>>({})
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [meeting, setMeeting] = useState(false)
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (preview) return setDone('Preview only: nothing was sent.')
    const form = new FormData(e.currentTarget)
    setBusy(true)
    const result = await pilotCall<{ detail: string }>('reply', {
      token, full_name: form.get('full_name'), role: form.get('role'), phone: form.get('phone'), email: form.get('email'),
      member_count: form.get('member_count') ? Number(form.get('member_count')) : null,
      interests: form.getAll('interests'), questions: form.get('questions'), comments: '',
      wants_meeting: meeting, meeting_kind: meeting ? form.get('meeting_kind') : '', meeting_preference: meeting ? form.get('meeting_preference') : '',
    })
    setBusy(false)
    if (result.ok) setDone(result.data.detail)
    else setFields(result.status === 400 ? result.fields : { form: result.message ?? 'We could not send this. Please try again or call us.' })
  }
  if (done) return <p role="status" className="rounded-lg bg-surface p-4">{done}</p>
  return <form className="grid gap-3" onSubmit={submit}>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Your name" error={fields.full_name}><input className={input} name="full_name" required maxLength={120} /></Field>
      <Field label="Your role" error={fields.role}><input className={input} name="role" maxLength={80} placeholder="For example CEO or Chair" /></Field>
      <Field label="Phone" error={fields.phone}><input className={input} name="phone" required inputMode="tel" /></Field>
      <Field label="Email" error={fields.email}><input className={input} name="email" type="email" /></Field>
      <Field label="How many members?" error={fields.member_count}><input className={input} name="member_count" type="number" min={1} /></Field>
    </div>
    <fieldset className="grid gap-1 text-sm"><legend className="mb-1 font-medium">What interests you?</legend>
      {opened.interests.map(i => <label key={i.code} className="flex items-center gap-2"><input type="checkbox" name="interests" value={i.code} /> {i.label}</label>)}
    </fieldset>
    <Field label="Questions for us" error={fields.questions}><textarea className={input} name="questions" rows={3} maxLength={2000} /></Field>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={meeting} onChange={e => setMeeting(e.target.checked)} /> We would like to meet</label>
    {meeting && <div className="grid gap-3 sm:grid-cols-2">
      <Field label="How" error={fields.meeting_kind}><select className={input} name="meeting_kind" required>
        <option value="VISIT">Visit us</option><option value="VIDEO">Video call</option><option value="PHONE">Phone call</option>
      </select></Field>
      <Field label="Good days and times" error={fields.meeting_preference}><input className={input} name="meeting_preference" maxLength={200} /></Field>
    </div>}
    {fields.form && <p role="alert" className="text-sm text-red-700">{fields.form}</p>}
    <button className="demo-action w-fit" disabled={busy}>{busy ? 'Sending…' : 'Send our reply'}</button>
  </form>
}

function JoinForm({ token, preview, terms }: { token: string; preview: boolean; terms: string[] }) {
  const [join, setJoin] = useState<{ id: string; codeSent: boolean } | null>(null)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const ask = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (preview) return setDone('Preview only: nothing was sent.')
    const form = new FormData(e.currentTarget)
    setBusy(true)
    const result = await pilotCall<{ join_id: string; code_sent: boolean }>('join', {
      token, full_name: form.get('full_name'), role: form.get('role'), email: form.get('email'),
      may_name_us: form.get('may_name_us') === 'on', agreed: form.get('agreed') === 'on',
    })
    setBusy(false)
    if (result.ok) { setJoin({ id: result.data.join_id, codeSent: result.data.code_sent }); setFields({}) }
    else setFields(result.status === 400 ? result.fields : { form: result.message ?? 'We could not do this. Please try again or call us.' })
  }
  const confirm = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const code = new FormData(e.currentTarget).get('code')
    setBusy(true)
    const result = await pilotCall<{ detail: string }>('join/confirm', { token, join_id: join?.id, code })
    setBusy(false)
    if (result.ok) setDone(result.data.detail)
    else setFields({ code: result.fields.code ?? result.message ?? 'That code is not right. Please try again.' })
  }
  if (done) return <p role="status" className="rounded-lg bg-surface p-4">{done}</p>
  if (join) return join.codeSent
    ? <form className="grid gap-3" onSubmit={confirm}>
        <p className="text-sm">We have emailed you a code. Enter it here to confirm.</p>
        <Field label="Code" error={fields.code}><input className={input} name="code" required inputMode="numeric" autoComplete="one-time-code" /></Field>
        <button className="demo-action w-fit" disabled={busy}>Confirm</button>
      </form>
    : <p role="status" className="rounded-lg bg-surface p-4">Thank you. We have your details and will call you to confirm.</p>
  return <form className="grid gap-3" onSubmit={ask}>
    <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-soft">{terms.map((t, i) => <li key={i}>{t}</li>)}</ol>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Your name" error={fields.full_name}><input className={input} name="full_name" required maxLength={120} /></Field>
      <Field label="Your role" error={fields.role}><input className={input} name="role" required maxLength={80} /></Field>
      <Field label="Email for the code" error={fields.email}><input className={input} name="email" type="email" required /></Field>
    </div>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="may_name_us" /> You may name our SACCO as a pilot SACCO</label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="agreed" required /> We agree to the points above</label>
    {(fields.agreed || fields.form) && <p role="alert" className="text-sm text-red-700">{fields.agreed ?? fields.form}</p>}
    <button className="demo-action w-fit" disabled={busy}>{busy ? 'Sending…' : 'Join the pilot'}</button>
  </form>
}

export function PilotPage({ token, preview }: { token: string; preview: boolean }) {
  const [view, setView] = useState<View>('loading')
  const [opened, setOpened] = useState<Opened | null>(null)
  useEffect(() => {
    pilotCall<Opened>('open', { token, preview }).then(result => {
      if (result.ok) { setOpened(result.data); setView('ready') }
      else setView(result.status === 404 ? 'gone' : 'error')
    })
  }, [token, preview])
  const openDemo = async () => {
    const result = await pilotCall<{ url: string }>('demo', { token, preview })
    if (result.ok && /^https?:\/\//.test(result.data.url)) window.open(result.data.url, '_blank', 'noopener')
  }
  const decline = async () => {
    if (preview || !window.confirm('We will not write to you again. Continue?')) return
    const result = await pilotCall('decline', { token })
    if (result.ok) setView('declined')
  }
  return <main className="bg-surface px-4 pb-20 pt-28">
    <div className="mx-auto grid max-w-3xl gap-8">
      {preview && <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">Preview: visits and forms are not recorded.</p>}
      {view === 'loading' && <p>Loading your invitation…</p>}
      {view === 'gone' && <p>This link has run out or been replaced. Please write to us and we will send you a new one.</p>}
      {view === 'error' && <p>We could not load this page. Please try again in a moment.</p>}
      {view === 'declined' && <p>Thank you. We will not write to you again.</p>}
      {view === 'ready' && opened && <>
        <header>
          <p className="demo-label">Pilot program · private invitation</p>
          <h1 className="font-serif text-4xl">{opened.sacco_name}, join our first pilot SACCOs</h1>
          <p className="mt-4 text-ink-soft">One platform for members, savings, loans, accounts and SASRA reports, with a phone app for members.
            Pilot SACCOs get their first month free, the same monthly price for 12 months, staff training and a direct line to our founders.</p>
          {opened.has_demo && <button type="button" className="demo-action mt-5" onClick={openDemo}>Try the demo</button>}
        </header>
        {opened.joined
          ? <p role="status" className="rounded-lg bg-white p-4">You have joined the pilot program. Thank you. We will be in touch.</p>
          : <>
              <section className="grid gap-4 rounded-2xl bg-white p-6"><h2 className="text-xl font-semibold">Ask us or book a meeting</h2>
                <ReplyForm token={token} preview={preview} opened={opened} /></section>
              <section className="grid gap-4 rounded-2xl bg-white p-6"><h2 className="text-xl font-semibold">Join the pilot</h2>
                <JoinForm token={token} preview={preview} terms={opened.terms} /></section>
              <button type="button" className="w-fit text-sm underline" onClick={decline}>Not interested? Tell us and we will not write again.</button>
            </>}
      </>}
    </div>
  </main>
}
