'use client'

import { useState } from 'react'
import { submitDemoRequest } from '@/lib/api'

type Props = {
  to: string
  phone?: string
  whatsapp?: string
}

// Input names match the backend's field names, so validation errors from
// POST /api/v1/leads/demo-requests/ map straight onto the inputs.
const FIELDS = [
  { name: 'full_name', label: 'Your name', type: 'text', required: true, autoComplete: 'name' },
  { name: 'sacco_name', label: 'SACCO name', type: 'text', required: true, autoComplete: 'organization' },
  { name: 'role', label: 'Your role', type: 'text', required: false, autoComplete: 'organization-title' },
  { name: 'member_count', label: 'Number of members', type: 'number', required: false, autoComplete: 'off' },
  { name: 'phone', label: 'Phone number', type: 'tel', required: true, autoComplete: 'tel' },
  { name: 'email', label: 'Email', type: 'email', required: false, autoComplete: 'email' },
] as const

type State = 'idle' | 'sending' | 'sent' | 'throttled' | 'emailed'

export function DemoRequestForm({ to, phone, whatsapp }: Props) {
  const [state, setState] = useState<State>('idle')
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Used only when the API can't be reached: opens the visitor's email app
  // with everything filled in, so the request is never lost.
  function openEmail(get: (k: string) => string) {
    const field = (label: string, key: string) => (get(key) ? [`${label}: ${get(key)}`] : [])
    const lines = [
      ...field('Name', 'full_name'),
      ...field('SACCO', 'sacco_name'),
      ...field('Role', 'role'),
      ...field('Members', 'member_count'),
      ...field('Phone', 'phone'),
      ...field('Email', 'email'),
      '',
      get('message') || 'We would like a demo of SaccoSphere.',
    ]
    const subject = `Demo request: ${get('sacco_name')}`
    window.location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (state === 'sending') return
    const data = new FormData(e.currentTarget)
    const get = (k: string) => String(data.get(k) ?? '').trim()
    const members = Number(get('member_count'))

    setErrors({})
    setState('sending')
    const result = await submitDemoRequest({
      full_name: get('full_name'),
      sacco_name: get('sacco_name'),
      phone: get('phone'),
      role: get('role'),
      member_count: get('member_count') && Number.isInteger(members) ? members : null,
      email: get('email'),
      message: get('message'),
      website: get('website'),
    })

    if (result.ok) return setState('sent')
    if (result.kind === 'throttled') return setState('throttled')
    if (result.kind === 'invalid' && Object.keys(result.fields).length) {
      setErrors(result.fields)
      return setState('idle')
    }
    openEmail(get)
    setState('emailed')
  }

  const input =
    'w-full rounded-lg border border-white/15 bg-white/5 px-3.5 py-2.5 text-[14px] text-white outline-none placeholder:text-muted focus:border-accent'
  const emailLink = (
    <a className="underline" href={`mailto:${to}`}>
      {to}
    </a>
  )

  return (
    <div className="mt-9 grid gap-8 sm:grid-cols-[1.4fr_1fr]">
      {state === 'sent' ? (
        <div role="status" className="rounded-card border border-accent/30 bg-accent/10 p-6">
          <p className="text-[16px] font-semibold text-white">Thank you. We&rsquo;ve got your request.</p>
          <p className="mt-2 text-[13.5px] text-white/70">
            Someone from our team will call or email you within two working days to set up your demo.
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="relative grid gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <label key={f.name} className="block text-[12.5px] font-medium text-white/70">
              {f.label}
              {f.required && <span className="text-accent"> *</span>}
              <input
                name={f.name}
                type={f.type}
                required={f.required}
                autoComplete={f.autoComplete}
                min={f.type === 'number' ? 1 : undefined}
                aria-invalid={Boolean(errors[f.name])}
                className={`mt-1.5 ${input} ${errors[f.name] ? 'border-red-400' : ''}`}
              />
              {errors[f.name] && <span className="mt-1 block text-[12px] text-red-300">{errors[f.name]}</span>}
            </label>
          ))}
          <label className="block text-[12.5px] font-medium text-white/70 sm:col-span-2">
            What would you like to see? (optional)
            <textarea name="message" rows={3} maxLength={2000} className={`mt-1.5 ${input}`} />
            {errors.message && <span className="mt-1 block text-[12px] text-red-300">{errors.message}</span>}
          </label>
          {/* Honeypot: hidden from people, filled in by bots. */}
          <div aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-px w-px overflow-hidden opacity-0">
            <label>
              Leave this empty
              <input name="website" type="text" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={state === 'sending'}
              className="rounded-lg bg-accent px-6 py-3.5 text-[14px] font-semibold text-navy transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {state === 'sending' ? 'Sending…' : 'Request a demo'}
            </button>
            {state === 'throttled' && (
              <p role="status" className="mt-3 text-[12.5px] text-white/60">
                We&rsquo;ve had several requests from your network just now. Please try again later, or email us
                at {emailLink}.
              </p>
            )}
            {state === 'emailed' && (
              <p role="status" className="mt-3 text-[12.5px] text-white/60">
                We couldn&rsquo;t send your request directly, so your email app should have opened with it filled
                in. If it didn&rsquo;t, email us at {emailLink}.
              </p>
            )}
          </div>
        </form>
      )}

      <div className="space-y-3 text-[13.5px] text-white/60">
        <p className="font-semibold text-white">Prefer to talk?</p>
        <p>
          Email{' '}
          <a className="text-violet-light underline" href={`mailto:${to}`}>
            {to}
          </a>
        </p>
        {phone && (
          <p>
            Call{' '}
            <a className="text-violet-light underline" href={`tel:${phone.replace(/\s+/g, '')}`}>
              {phone}
            </a>
          </p>
        )}
        {whatsapp && (
          <p>
            <a className="text-violet-light underline" href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`}>
              Message us on WhatsApp
            </a>
          </p>
        )}
        <p>We reply within two working days.</p>
      </div>
    </div>
  )
}
