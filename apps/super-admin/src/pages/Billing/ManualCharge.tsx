import { useRef, useState, type FormEvent } from 'react'
import { generateIdempotencyKey, MAX_MANUAL_CHARGE, type ApiError } from '@saccosphere/api-client'
import { useAddManualCharge } from '../../hooks/useBilling'

export function ManualCharge({ saccoId, saccoName }: { saccoId: string; saccoName: string }) {
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)
  const pendingKeys = useRef(new Map<string,string>())
  const charge = useAddManualCharge()

  const value = amount.trim()
  const amountOk = /^\d+(\.\d{1,2})?$/.test(value) && Number(value) > 0 && Number(value) <= MAX_MANUAL_CHARGE

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (charge.isPending || !amountOk || !description.trim()) return
    const formatted = Number(value).toLocaleString('en-KE', { minimumFractionDigits: 2 })
    if (
      !window.confirm(
        `Invoice ${saccoName} KES ${formatted} for "${description.trim()}"? The invoice is emailed to the SACCO and is due in 7 days.`
      )
    )
      return
    setNotice(null)
    const fingerprint = JSON.stringify([saccoId, description.trim(), Number(value).toFixed(2)])
    const key = pendingKeys.current.get(fingerprint) ?? generateIdempotencyKey()
    pendingKeys.current.set(fingerprint, key)
    try {
      const res = await charge.mutateAsync({ saccoId, description, amount: value, key })
      pendingKeys.current.delete(fingerprint)
      setNotice({ ok: true, text: `Invoice ${res.invoice_number} created. Its PDF and email are being prepared.` })
      setDescription('')
      setAmount('')
    } catch (error) {
      const { status, message } = error as Partial<ApiError>
      const rejected = status != null && status >= 400 && status < 500 && ![408,409,429].includes(status)
      if (rejected) pendingKeys.current.delete(fingerprint)
      setNotice({
        ok: false,
        text: rejected
          ? message || 'The charge was rejected.'
          : 'We could not confirm the charge. It may have been created, so check the invoice list below before trying again.',
      })
    }
  }

  return (
    <form onSubmit={submit} className="mb-4 rounded-lg border border-mid bg-surface p-4">
      <h2 className="text-sm font-semibold text-ink">Add a one-off charge</h2>
      <p className="mb-3 mt-1 text-xs text-ink-muted">
        Creates a separate invoice for {saccoName}, due in 7 days. Use it for professional services, support
        upgrades or a negotiated fee. If it goes unpaid, the SACCO can be suspended like any other overdue invoice.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[220px] flex-1 text-xs text-ink-muted">
          Description (shown on the invoice)
          <input
            className="mt-1 w-full rounded-lg border border-mid bg-surface px-2 py-1.5 text-[13px] text-ink"
            placeholder="On-site staff training, 2 days"
            value={description}
            disabled={charge.isPending}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
        </label>
        <label className="w-40 text-xs text-ink-muted">
          Amount (KES)
          <input
            className="mt-1 w-full rounded-lg border border-mid bg-surface px-2 py-1.5 text-[13px] text-ink"
            inputMode="decimal"
            placeholder="15000.00"
            value={amount}
            disabled={charge.isPending}
            aria-invalid={!!value && !amountOk}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </label>
        <button
          type="submit"
          disabled={charge.isPending || !amountOk || !description.trim()}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {charge.isPending ? 'Creating…' : 'Create invoice'}
        </button>
      </div>
      {value && !amountOk && (
        <p className="mt-2 text-xs text-red-700">
          Enter an amount above 0 and up to {MAX_MANUAL_CHARGE.toLocaleString('en-KE')}, digits only, with at most
          2 decimal places.
        </p>
      )}
      {notice && (
        <p role="status" className={`mt-2 text-sm ${notice.ok ? 'text-mint-700' : 'text-red-700'}`}>
          {notice.text}
        </p>
      )}
    </form>
  )
}
