import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { contracts } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { StepUpModal } from '../../components/auth/StepUpModal'

const input = 'rounded border p-2 text-sm'
const kes = (v: string | null) => v == null ? 'to be agreed' : 'KES ' + Number(v).toLocaleString('en-KE', { minimumFractionDigits: 2 })
const needsCode = (e: unknown) => (e as { status?: number })?.status === 428

/** F-18: the SACCO's open offer (accepted by its officials) and its running contract. */
export function OfferAndContract() {
  const cache = useQueryClient()
  const mine = useQuery({ queryKey: ['commercial-mine'], queryFn: contracts.mine })
  const [office, setOffice] = useState('')
  const [name, setName] = useState('')
  const [kind, setKind] = useState<'NON_RENEWAL' | 'EXIT'>('NON_RENEWAL')
  const [reason, setReason] = useState('')
  const [ask, setAsk] = useState<null | 'accept' | 'notice'>(null)
  const refresh = () => cache.invalidateQueries({ queryKey: ['commercial-mine'] })
  const accept = useMutation({
    mutationFn: (code?: string) => contracts.accept(office, name, code),
    onSuccess: () => { setAsk(null); refresh() },
    onError: e => { if (needsCode(e)) setAsk('accept') },
  })
  const upload = useMutation({ mutationFn: (file: File) => contracts.uploadResolution(file), onSuccess: refresh })
  const notice = useMutation({
    mutationFn: (code?: string) => contracts.giveNotice(kind, reason, code),
    onSuccess: () => { setAsk(null); setReason(''); refresh() },
    onError: e => { if (needsCode(e)) setAsk('notice') },
  })
  if (mine.isLoading || !mine.data) return null
  const { offer, contract } = mine.data
  const open = offer?.status === 'SENT'

  return <div className="grid gap-4">
    {offer && <section className="rounded border bg-white p-4 text-sm">
      <h2 className="mb-1 font-semibold">Offer {offer.number} · {offer.status_label}</h2>
      <p>
        {offer.billing_cycle === 'ANNUAL'
          ? <>Yearly plan: {kes(offer.yearly_price)} a year (monthly price {kes(offer.monthly_fee)}).</>
          : <>Monthly plan: {kes(offer.monthly_fee)} a month.</>}
        {' '}Setup fee {kes(offer.onboarding_fee)}. Prices exclude VAT. {open && <>Open until {offer.valid_until}.</>}
      </p>
      {offer.note && <p className="mt-1">{offer.note}</p>}
      {offer.acceptances.length > 0 && <ul className="mt-2 list-disc pl-5">
        {offer.acceptances.map(a => <li key={a.office}>Accepted by {a.full_name} ({a.office_label}) on {a.accepted_at.slice(0, 10)}</li>)}
      </ul>}
      {open && <>
        {offer.still_needed.length > 0 && <p className="mt-2 font-medium">Still needed: {offer.still_needed.join('; ')}.</p>}
        <div className="mt-3 grid gap-2 md:grid-cols-[auto_1fr_auto]">
          <select className={input} value={office} onChange={e => setOffice(e.target.value)}>
            <option value="">Your office…</option>
            {offer.offices.map(o => <option key={o.code} value={o.code}>{o.label}</option>)}
          </select>
          <input className={input} placeholder="Your full name as in the SACCO records" value={name} onChange={e => setName(e.target.value)} />
          <button className="rounded bg-violet-600 px-3 py-2 text-white disabled:opacity-50"
            disabled={!office || name.trim().length < 3 || accept.isPending} onClick={() => accept.mutate(undefined)}>
            Accept the offer
          </button>
        </div>
        <p className="mt-1 text-xs text-ink-muted">Each official accepts from their own account and confirms with a one-time code. By accepting you confirm you may sign for the SACCO under its by-laws.</p>
        {accept.isError && !needsCode(accept.error) && <p className="text-red-700">{(accept.error as Error).message}</p>}
        {offer.terms['acceptance.board_resolution_required'] === true && <label className="mt-3 grid gap-1">
          <span>Board resolution approving this offer (PDF, JPG or PNG, up to 10 MB){offer.has_board_resolution ? ': uploaded' : ''}</span>
          <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => { const f = e.target.files?.[0]; if (f) upload.mutate(f) }} />
          {upload.isError && <span className="text-red-700">{(upload.error as Error).message}</span>}
        </label>}
      </>}
    </section>}

    {contract && <section className="rounded border bg-white p-4 text-sm">
      <h2 className="mb-1 font-semibold">Our contract · {contract.status_label}</h2>
      <p>Current term {contract.term_start} to {contract.term_end}, billed {contract.billing_cycle === 'ANNUAL' ? 'yearly' : 'monthly'}
        {contract.next_billing_cycle ? ` (${contract.next_billing_cycle === 'ANNUAL' ? 'yearly' : 'monthly'} from the next renewal)` : ''}.
        {contract.auto_renew && contract.status === 'ACTIVE' && <> It renews automatically unless notice is given {contract.non_renewal_notice_days} days before the end.</>}
      </p>
      {contract.status === 'ENDING' && <p className="mt-1 font-medium">Notice given: the contract ends on {contract.ends_on}.
        {contract.refund_due && Number(contract.refund_due) > 0 && <> Refund due to you: {kes(contract.refund_due)} ({String(contract.refund_workings.explanation ?? '')}).</>}</p>}
      {contract.status === 'ENDED' && <RedWarning>The contract ended on {contract.ends_on}. Export your data before {contract.data_export_until}; after that it is deleted.</RedWarning>}
      {contract.status === 'ACTIVE' && <details className="mt-3">
        <summary className="cursor-pointer font-medium">Give notice</summary>
        <div className="mt-2 grid gap-2">
          <select className={input} value={kind} onChange={e => setKind(e.target.value as 'NON_RENEWAL' | 'EXIT')}>
            <option value="NON_RENEWAL">Do not renew at the end of this term</option>
            <option value="EXIT">Leave before the end of the term ({contract.exit_notice_days} days' notice)</option>
          </select>
          <input className={input} placeholder="Reason (for example: board resolution of …)" value={reason} onChange={e => setReason(e.target.value)} />
          <RedWarning>Giving notice ends your use of SaccoSphere on the date shown after you confirm. A super admin can only reverse it on request.</RedWarning>
          <button className="rounded bg-red-600 px-3 py-2 text-white disabled:opacity-50"
            disabled={reason.trim().length < 5 || notice.isPending} onClick={() => notice.mutate(undefined)}>Give notice</button>
          {notice.isError && !needsCode(notice.error) && <p className="text-red-700">{(notice.error as Error).message}</p>}
        </div>
      </details>}
    </section>}

    <StepUpModal isOpen={ask !== null} title="Confirm with a one-time code"
      description={ask === 'accept' ? 'Accepting an offer signs for your SACCO. Confirm it is you.' : 'Giving notice changes your contract. Confirm it is you.'}
      error={(ask === 'accept' ? accept : notice).variables ? ((ask === 'accept' ? accept : notice).error as Error | null)?.message : undefined}
      onClose={() => setAsk(null)}
      onSubmitCode={code => (ask === 'accept' ? accept : notice).mutate(code)} />
  </div>
}
