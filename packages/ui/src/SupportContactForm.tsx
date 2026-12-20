import { useEffect, useState, type FormEvent } from 'react'

export type SupportContactValues = { email: string; phone: string; whatsapp: string; hours: string; office: string }

const FIELDS: Array<{ key: keyof SupportContactValues; label: string; type: string; placeholder: string; maxLength: number }> = [
  { key: 'phone', label: 'Phone', type: 'tel', placeholder: '+254 700 000 000', maxLength: 20 },
  { key: 'whatsapp', label: 'WhatsApp', type: 'tel', placeholder: '+254 700 000 000', maxLength: 20 },
  { key: 'email', label: 'Email', type: 'email', placeholder: 'help@example.co.ke', maxLength: 254 },
  { key: 'hours', label: 'Opening hours', type: 'text', placeholder: 'Mon to Fri, 8am to 5pm', maxLength: 120 },
  { key: 'office', label: 'Office location', type: 'text', placeholder: 'Building, street, town', maxLength: 200 },
]

interface Props {
  contact: SupportContactValues | undefined
  isLoading: boolean
  loadError: boolean
  onRetry: () => void
  onSave: (values: SupportContactValues) => Promise<unknown>
}

/** Support details members see in the app. Used by both admin portals. */
export function SupportContactForm({ contact, isLoading, loadError, onRetry, onSave }: Props) {
  const [values, setValues] = useState<SupportContactValues | null>(null)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null)

  useEffect(() => {
    if (contact) setValues({ email: contact.email, phone: contact.phone, whatsapp: contact.whatsapp, hours: contact.hours, office: contact.office })
  }, [contact])

  if (isLoading) return <p className="text-sm text-ink-muted">Loading support contacts…</p>
  if (loadError || !values) {
    return (
      <p className="text-sm text-red-600">
        Could not load the support contacts.{' '}
        <button type="button" onClick={onRetry} className="underline font-semibold">Try again</button>
      </p>
    )
  }

  const unreachable = !values.email.trim() && !values.phone.trim() && !values.whatsapp.trim()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setStatus(null)
    try {
      await onSave(values)
      setStatus({ ok: true, message: 'Saved. Members will see the new details.' })
    } catch (error) {
      setStatus({ ok: false, message: (error as { message?: string })?.message || 'Could not save. Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {FIELDS.map(({ key, label, type, placeholder, maxLength }) => (
          <label key={key} className="block">
            <span className="text-xs text-ink-muted mb-1 block">{label}</span>
            <input
              type={type}
              value={values[key]}
              placeholder={placeholder}
              maxLength={maxLength}
              onChange={(event) => { setStatus(null); setValues({ ...values, [key]: event.target.value }) }}
              className="w-full p-2 border border-ink-faint rounded-lg text-sm bg-white text-ink"
            />
          </label>
        ))}
      </div>
      {unreachable && <p className="text-xs text-red-600 mt-3">Add at least a phone, WhatsApp or email so members can reach you.</p>}
      {status && <p role="status" className={`text-xs mt-3 ${status.ok ? 'text-mint-700' : 'text-red-600'}`}>{status.message}</p>}
      <button
        type="submit"
        disabled={saving || unreachable}
        className="mt-4 px-5 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold disabled:opacity-60"
      >
        {saving ? 'Saving…' : 'Save support contacts'}
      </button>
    </form>
  )
}
