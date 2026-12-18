'use client'

import { useState } from 'react'

type Props = {
  to: string
  phone?: string
  whatsapp?: string
}

const FIELDS = [
  { name: 'name', label: 'Your name', type: 'text', required: true, autoComplete: 'name' },
  { name: 'sacco', label: 'SACCO name', type: 'text', required: true, autoComplete: 'organization' },
  { name: 'role', label: 'Your role', type: 'text', required: false, autoComplete: 'organization-title' },
  { name: 'members', label: 'Number of members', type: 'number', required: false, autoComplete: 'off' },
  { name: 'phone', label: 'Phone number', type: 'tel', required: true, autoComplete: 'tel' },
  { name: 'email', label: 'Email', type: 'email', required: false, autoComplete: 'email' },
] as const

// There is no lead-capture endpoint yet, so the form opens the visitor's
// email app with everything filled in. Swap the submit handler for a POST
// once one exists; the fields stay the same.
export function DemoRequestForm({ to, phone, whatsapp }: Props) {
  const [opened, setOpened] = useState(false)

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const get = (k: string) => String(data.get(k) ?? '').trim()
    const field = (label: string, key: string) => (get(key) ? [`${label}: ${get(key)}`] : [])
    const lines = [
      ...field('Name', 'name'),
      ...field('SACCO', 'sacco'),
      ...field('Role', 'role'),
      ...field('Members', 'members'),
      ...field('Phone', 'phone'),
      ...field('Email', 'email'),
      '',
      get('message') || 'We would like a demo of SaccoSphere.',
    ]
    const subject = `Demo request: ${get('sacco')}`
    window.location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`
    setOpened(true)
  }

  const input =
    'w-full rounded-lg border border-white/15 bg-white/5 px-3.5 py-2.5 text-[14px] text-white outline-none placeholder:text-white/30 focus:border-mint'

  return (
    <div className="mt-9 grid gap-8 sm:grid-cols-[1.4fr_1fr]">
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <label key={f.name} className="block text-[12.5px] font-medium text-white/70">
            {f.label}
            {f.required && <span className="text-mint-light"> *</span>}
            <input
              name={f.name}
              type={f.type}
              required={f.required}
              autoComplete={f.autoComplete}
              min={f.type === 'number' ? 1 : undefined}
              className={`mt-1.5 ${input}`}
            />
          </label>
        ))}
        <label className="block text-[12.5px] font-medium text-white/70 sm:col-span-2">
          What would you like to see? (optional)
          <textarea name="message" rows={3} className={`mt-1.5 ${input}`} />
        </label>
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="rounded-lg bg-mint px-6 py-3.5 text-[14px] font-semibold text-navy transition-opacity hover:opacity-90"
          >
            Request a demo
          </button>
          {opened && (
            <p role="status" className="mt-3 text-[12.5px] text-white/60">
              Your email app should have opened with your request. If it didn&rsquo;t, email us at{' '}
              <a className="underline" href={`mailto:${to}`}>{to}</a>.
            </p>
          )}
        </div>
      </form>

      <div className="space-y-3 text-[13.5px] text-white/60">
        <p className="font-semibold text-white">Prefer to talk?</p>
        <p>
          Email{' '}
          <a className="text-mint-light underline" href={`mailto:${to}`}>
            {to}
          </a>
        </p>
        {phone && (
          <p>
            Call{' '}
            <a className="text-mint-light underline" href={`tel:${phone.replace(/\s+/g, '')}`}>
              {phone}
            </a>
          </p>
        )}
        {whatsapp && (
          <p>
            <a className="text-mint-light underline" href={`https://wa.me/${whatsapp}`}>
              Message us on WhatsApp
            </a>
          </p>
        )}
        <p>We reply within two working days.</p>
      </div>
    </div>
  )
}
