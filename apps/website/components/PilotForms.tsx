'use client'

import { useState } from 'react'
import { PhoneLink, usePilot } from '@/components/PilotPage'
import { pilotApi } from '@/lib/pilot'

const input =
  'mt-1.5 w-full rounded-lg border border-ink/20 bg-white px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-violet focus:ring-2 focus:ring-violet/20'
const labelClass = 'block text-[13.5px] font-medium text-ink'
const card = 'rounded-card border border-rule bg-white p-6 sm:p-8'
const button =
  'rounded-lg bg-violet px-6 py-3.5 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50'

type FieldProps = { name: string; label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>

function Field({ label, error, ...rest }: FieldProps) {
  return (
    <label className={labelClass}>
      {label}
      {rest.required && <span className="text-violet"> *</span>}
      <input aria-invalid={Boolean(error)} className={`${input} ${error ? 'border-red-500' : ''}`} {...rest} />
      {error && <span className="mt-1 block text-[13px] text-red-700">{error}</span>}
    </label>
  )
}

const PROBLEMS: Record<string, string> = {
  throttled: 'There have been several requests just now. Please try again in an hour, or call us on',
  gone: 'This link has been replaced by a newer one. Please call us on',
  invalid: 'Please check the details above and try again, or call us on',
  unavailable: 'This did not go through, but what you typed is still here. Please try again, or call us on',
}

function Problem({ kind }: { kind: string | null }) {
  if (!kind) return null
  return (
    <p role="alert" className="mt-4 text-[14px] text-red-700">
      {PROBLEMS[kind]} <PhoneLink />.
    </p>
  )
}

function Done({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="status" className="rounded-card border border-mint/40 bg-mint/10 p-7">
      <p className="text-[17px] font-semibold text-ink">{title}</p>
      <p className="mt-2 text-[15px] text-ink-soft">{children}</p>
    </div>
  )
}

const CallInstead = () => (
  <p className="text-[15px] text-ink-soft">
    This form is not available just now. Please call us on <PhoneLink />.
  </p>
)

const readForm = (form: HTMLFormElement) => {
  const data = new FormData(form)
  return { data, get: (key: string) => String(data.get(key) ?? '').trim() }
}

export function ReplyForm() {
  const { token, preview, invite } = usePilot()
  const [meeting, setMeeting] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [problem, setProblem] = useState<string | null>(null)
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (state === 'sending' || preview) return
    const { data, get } = readForm(e.currentTarget)
    setErrors({})
    setProblem(null)
    setState('sending')
    const result = await pilotApi.reply(token, {
      full_name: get('full_name'),
      role: get('role'),
      phone: get('phone'),
      email: get('email'),
      member_count: get('member_count') ? Number(get('member_count')) : null,
      interests: data.getAll('interests'),
      comments: get('comments'),
      questions: get('questions'),
      wants_meeting: meeting !== '',
      meeting_kind: meeting,
      meeting_preference: get('meeting_preference'),
    })
    if (result.ok) return setState('sent')
    setState('idle')
    setProblem(result.kind)
    if (result.kind === 'invalid') setErrors(result.fields)
  }

  if (!invite) return <CallInstead />
  if (state === 'sent') {
    return (
      <Done title="Thank you. We have your reply.">
        {meeting ? 'We will call you to agree a time.' : 'We will be in touch within two working days.'} If your SACCO
        is ready, you can also join the pilot below.
      </Done>
    )
  }

  return (
    <form onSubmit={onSubmit} className={card}>
      <fieldset>
        <legend className="text-[15px] font-semibold text-ink">
          Which parts would help your SACCO? Choose any.
        </legend>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {invite.interests.map((item) => (
            <label
              key={item.code}
              className="flex cursor-pointer items-center gap-3 rounded-lg border border-rule px-3.5 py-2.5 text-[14px] text-ink hover:bg-surface"
            >
              <input type="checkbox" name="interests" value={item.code} className="h-4 w-4 accent-violet" />
              {item.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-7 grid gap-5 sm:grid-cols-2">
        <label className={`${labelClass} sm:col-span-2`}>
          Your questions
          <textarea name="questions" rows={3} maxLength={2000} className={input} />
        </label>
        <label className={`${labelClass} sm:col-span-2`}>
          Comments, or anything that would not work for you
          <textarea name="comments" rows={3} maxLength={2000} className={input} />
        </label>
        <Field name="full_name" label="Your name" required maxLength={120} autoComplete="name" error={errors.full_name} />
        <Field name="role" label="Your role" maxLength={80} autoComplete="organization-title" error={errors.role} />
        <Field name="phone" label="Phone number" type="tel" required maxLength={32} autoComplete="tel" error={errors.phone} />
        <Field name="email" label="Email" type="email" autoComplete="email" error={errors.email} />
        <Field name="member_count" label="Number of members" type="number" min={1} step={1} error={errors.member_count} />
        <label className={labelClass}>
          Would you like to meet us and see it?
          <select value={meeting} onChange={(e) => setMeeting(e.target.value)} className={input}>
            <option value="">Not for now</option>
            <option value="VISIT">Yes, visit us</option>
            <option value="VIDEO">Yes, on a video call</option>
            <option value="PHONE">Yes, on the phone</option>
          </select>
        </label>
        {meeting && (
          <div className="sm:col-span-2">
            <Field
              name="meeting_preference"
              label={meeting === 'VISIT' ? 'When and where suits you?' : 'When suits you?'}
              maxLength={200}
              placeholder="For example: Tuesday or Wednesday morning"
              error={errors.meeting_preference}
            />
          </div>
        )}
      </div>
      <p className="mt-5 text-[13px] text-ink-soft">
        We use these details only to talk with your SACCO about SaccoSphere. See our{' '}
        <a className="underline" href="/privacy" target="_blank">
          privacy notice
        </a>
        .
      </p>
      <button type="submit" disabled={state === 'sending' || preview} className={`mt-6 ${button}`}>
        {state === 'sending' ? 'Sending…' : 'Send reply'}
      </button>
      <Problem kind={problem} />
    </form>
  )
}

type JoinDetails = { full_name: string; role: string; email: string; may_name_us: boolean; agreed: boolean }

export function JoinForm() {
  const { token, preview, invite } = usePilot()
  const [step, setStep] = useState<'details' | 'code' | 'no-code' | 'done'>('details')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [problem, setProblem] = useState<string | null>(null)
  const [joinId, setJoinId] = useState('')
  const [details, setDetails] = useState<JoinDetails | null>(null)
  const [resent, setResent] = useState(false)

  const start = () => {
    setBusy(true)
    setErrors({})
    setProblem(null)
    setResent(false)
  }

  async function askForCode(body: JoinDetails, again: boolean) {
    start()
    const result = await pilotApi.join(token, body)
    setBusy(false)
    if (result.ok) {
      setJoinId(result.data.join_id)
      setStep(result.data.code_sent ? 'code' : 'no-code')
      return setResent(again)
    }
    setProblem(result.kind)
    if (result.kind === 'invalid') setErrors(result.fields)
  }

  function onDetails(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || preview) return
    const { data, get } = readForm(e.currentTarget)
    const body = {
      full_name: get('full_name'),
      role: get('role'),
      email: get('email'),
      may_name_us: data.has('may_name_us'),
      agreed: data.has('agreed'),
    }
    setDetails(body)
    void askForCode(body, false)
  }

  async function onCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const code = readForm(e.currentTarget).get('code').replace(/\D/g, '')
    start()
    const result = await pilotApi.confirm(token, joinId, code)
    setBusy(false)
    if (result.ok) return setStep('done')
    if (result.kind === 'invalid' && result.fields.code) return setErrors(result.fields)
    setProblem(result.kind)
  }

  if (!invite) return <CallInstead />

  if (step === 'done' || invite.joined) {
    return (
      <Done title={`${invite.sacco_name} is on our list of pilot SACCOs.`}>
        We will call you to arrange a visit and prepare your written price. Nothing is due now.
      </Done>
    )
  }

  if (step === 'no-code') {
    return (
      <Done title="We have your details.">
        We can’t email codes just now, so we will call you to confirm. You can also call us on <PhoneLink />.
      </Done>
    )
  }

  if (step === 'code' && details) {
    return (
      <form onSubmit={onCode} className={card}>
        <p className="text-[15px] text-ink">
          We are sending a 6-digit code to <strong className="break-all">{details.email}</strong>. Type it here to
          finish.
        </p>
        <div className="mt-5 max-w-[220px]">
          <Field
            key={joinId}
            name="code"
            label="Code"
            required
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            error={errors.code}
          />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-5">
          <button type="submit" disabled={busy} className={button}>
            {busy ? 'Please wait…' : 'Confirm'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void askForCode(details, true)}
            className="text-[14px] text-violet underline disabled:opacity-50"
          >
            Send a new code
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setErrors({})
              setProblem(null)
              setStep('details')
            }}
            className="text-[14px] text-violet underline disabled:opacity-50"
          >
            Change the email
          </button>
        </div>
        {resent && (
          <p role="status" className="mt-4 text-[14px] text-ink-soft">
            A new code is on its way. The earlier one no longer works here.
          </p>
        )}
        <Problem kind={problem} />
      </form>
    )
  }

  return (
    <form onSubmit={onDetails} className={card}>
      <p className="text-[15px] font-semibold text-ink">By joining, {invite.sacco_name} says:</p>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-[14.5px] leading-relaxed text-ink-soft">
        {invite.terms.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>

      <div className="mt-7 grid gap-5 sm:grid-cols-2">
        <Field
          name="full_name"
          label="Your full name"
          required
          maxLength={120}
          autoComplete="name"
          defaultValue={details?.full_name}
          error={errors.full_name}
        />
        <Field
          name="role"
          label="Your role in the SACCO"
          required
          maxLength={80}
          autoComplete="organization-title"
          defaultValue={details?.role}
          error={errors.role}
        />
        <div className="sm:col-span-2">
          <Field
            name="email"
            label="Your email (we send a code here to confirm it is you)"
            type="email"
            required
            autoComplete="email"
            defaultValue={details?.email}
            error={errors.email}
          />
        </div>
      </div>

      <label className="mt-6 flex items-start gap-3 text-[14.5px] text-ink">
        <input type="checkbox" name="agreed" required className="mt-1 h-4 w-4 shrink-0 accent-violet" />
        <span>
          I agree to the points above, and my SACCO allows me to say this for it.
          {errors.agreed && <span className="block text-[13px] text-red-700">{errors.agreed}</span>}
        </span>
      </label>
      <label className="mt-3 flex items-start gap-3 text-[14.5px] text-ink">
        <input
          type="checkbox"
          name="may_name_us"
          defaultChecked={details?.may_name_us}
          className="mt-1 h-4 w-4 shrink-0 accent-violet"
        />
        <span>
          SaccoSphere may name us as a pilot SACCO to its partners and funders.{' '}
          <span className="text-ink-soft">Optional. You can join without this.</span>
        </span>
      </label>

      <button type="submit" disabled={busy || preview} className={`mt-7 ${button}`}>
        {busy ? 'Please wait…' : 'Join the pilot'}
      </button>
      <Problem kind={problem} />
    </form>
  )
}
