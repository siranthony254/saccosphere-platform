import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fees, generateIdempotencyKey, teller, type CounterAccount, type CounterRow, type Till } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { currencyCode, formatMoney } from '@saccosphere/config'
import { StepUpModal } from '../../components/auth/StepUpModal'
import { useCapabilities } from '../../hooks/useCapabilities'
import { errorMessage as message, needsStepUp as needsCode } from '../../hooks/apiErrors'
import { StatTile } from '../../components/ui/StatTile'

const input = 'rounded border p-2 text-sm'
const button = 'rounded bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-50'
const quiet = 'rounded border px-3 py-2 text-sm disabled:opacity-50'
const cash = (v: string | null | undefined) =>
  formatMoney(v ?? 0)
const AMOUNT = /^\d+(\.\d{1,2})?$/

/** The fee in force for this amount, asked once typing pauses. */
function useCounterFee(kind: 'DEPOSIT' | 'WITHDRAWAL', amount: string) {
  const [settled, setSettled] = useState(amount)
  useEffect(() => { const t = setTimeout(() => setSettled(amount), 300); return () => clearTimeout(t) }, [amount])
  const value = settled.replace(/,/g, '').trim()
  const charge = kind === 'DEPOSIT' ? 'COUNTER_CASH_DEPOSIT' : 'COUNTER_CASH_WITHDRAWAL'
  return useQuery({ queryKey: ['fees', 'quote', charge, value], queryFn: () => fees.quote(charge, value),
    enabled: AMOUNT.test(value) && Number(value) > 0, staleTime: 60_000, retry: false })
}

type Tab = 'till' | 'tills' | 'vault'

/** F-26: the branch cash counter. Tellers take and pay cash at their own till;
 * supervisors open and close tills and move cash; the vault is filled from the bank. */
export function CashCounter() {
  const { adminPermissions } = useCapabilities()
  const perms = adminPermissions ?? []
  const canTransact = perms.includes('TELLER_TRANSACT')
  const canView = perms.includes('TELLER_VIEW')
  const [tab, setTab] = useState<Tab>(canTransact ? 'till' : 'tills')
  const tabs: [Tab, string, boolean][] = [
    ['till', 'My till', canTransact], ['tills', 'Tills today', canView], ['vault', 'Vault and bank', canView],
  ]
  return <section className="grid gap-5 p-6">
    <header className="grid gap-1">
      <h1 className="text-xl font-semibold">Cash counter</h1>
      <p className="text-sm text-ink-muted">Cash deposits and withdrawals at the branch. Every amount posts to the member's account at once and prints a receipt. A supervisor opens each till with cash from the vault, and the teller counts it back at the end of the day.</p>
    </header>
    <nav className="flex flex-wrap gap-2" role="tablist">
      {tabs.filter(t => t[2]).map(([key, text]) =>
        <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
          className={'rounded px-3 py-2 text-sm ' + (tab === key ? 'bg-violet-600 text-white' : 'border bg-white')}>{text}</button>)}
    </nav>
    {tab === 'till' && canTransact && <MyTill />}
    {tab === 'tills' && canView && <Tills />}
    {tab === 'vault' && canView && <Vault />}
    {!canTransact && !canView && <p className="text-sm">Your role does not include the cash counter.</p>}
  </section>
}

function Warnings({ warnings, keys }: { warnings: Record<string, string>; keys: string[] }) {
  return <div className="grid gap-2">{keys.filter(k => warnings[k]).map(k => <RedWarning key={k}>{warnings[k]}</RedWarning>)}</div>
}

function TillTiles({ till }: { till: Till }) {
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <StatTile title="Opening cash" value={cash(till.opening_float)}
      note={Number(till.float_added) || Number(till.float_returned) ? `+${cash(till.float_added)} in, −${cash(till.float_returned)} back` : undefined} />
    <StatTile title="Cash taken in" value={cash(till.cash_in)} />
    <StatTile title="Cash paid out" value={cash(till.cash_out)} />
    <StatTile title="Should be in the till" value={cash(till.expected_cash)} tone="strong" />
  </div>
}

function printReceipt(row: CounterRow, sacco: string) {
  const w = window.open('', '_blank', 'width=360,height=520')
  if (!w) return
  const doc = w.document
  doc.title = 'Receipt ' + row.receipt_number
  const lines: [string, string][] = [
    ['Receipt', row.receipt_number], ['Date', new Date(row.created_at).toLocaleString('en-KE')],
    ['Branch', row.branch.name], ['Member', `${row.member_name ?? ''} (${row.member_number ?? ''})`],
    ['Account', row.account_type ?? ''], [row.kind_label, cash(row.amount)],
  ]
  if (Number(row.fee) > 0) lines.push(['Counter fee (from the account)', cash(row.fee)])
  if (row.depositor_name) lines.push(['Handed in by', row.depositor_name])
  const box = doc.createElement('div')
  box.style.cssText = 'font-family:monospace;font-size:13px;padding:12px'
  const head = doc.createElement('h3')
  head.textContent = sacco
  box.appendChild(head)
  for (const [k, v] of lines) {
    const p = doc.createElement('p')
    p.textContent = `${k}: ${v}`
    box.appendChild(p)
  }
  const sign = doc.createElement('p')
  sign.textContent = row.kind === 'WITHDRAWAL' ? 'Member signature: ____________' : 'Teller signature: ____________'
  box.appendChild(sign)
  doc.body.appendChild(box)
  w.print()
}

function MyTill() {
  const cache = useQueryClient()
  const { data: access } = useCapabilities()
  const mine = useQuery({ queryKey: ['teller', 'mine'], queryFn: teller.myTill })
  const [last, setLast] = useState<CounterRow | null>(null)
  if (mine.isLoading) return <p className="text-sm">Loading…</p>
  if (mine.isError || !mine.data) return <p className="text-sm text-red-700">{message(mine.error) || 'Could not load your till.'}</p>
  const { till, warnings, withdrawals_enabled } = mine.data
  if (!till) return <div className="grid max-w-xl gap-3">
    <p className="text-sm">You have no open till. A supervisor opens it for you with cash from the vault, on the Tills today tab.</p>
    <Warnings warnings={warnings} keys={['limit', 'identity', 'fees']} />
  </div>
  const saccoName = access?.active_sacco?.name ?? ''
  const done = (row: CounterRow) => { setLast(row); cache.invalidateQueries({ queryKey: ['teller'] }) }
  return <section className="grid gap-5">
    <p className="text-sm text-ink-muted">Till {till.till_number} at {till.branch.name}, {till.business_date}. Opened by {till.opened_by}.</p>
    <TillTiles till={till} />
    {till.pending_withdrawals > 0 && <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">{till.pending_withdrawals} withdrawal{till.pending_withdrawals > 1 ? 's are' : ' is'} waiting for a supervisor. Do not pay the cash until it shows as completed.</p>}
    {last && <div className={'flex flex-wrap items-center gap-3 rounded border p-3 text-sm ' + (last.status === 'COMPLETED' ? 'border-green-300 bg-green-50' : 'border-amber-300 bg-amber-50')}>
      <span>{last.kind_label} {cash(last.amount)} for {last.member_name}: <b>{last.status_label}</b>. Receipt {last.receipt_number}.</span>
      {last.status === 'COMPLETED' && <button className={quiet} onClick={() => printReceipt(last, saccoName)}>Print receipt</button>}
      <button className={quiet} onClick={() => setLast(null)}>Next member</button>
    </div>}
    <Serve key={last?.id ?? 'new'} withdrawalsEnabled={withdrawals_enabled} warnings={warnings} onDone={done} />
    <Receipts rows={till.transactions ?? []} saccoName={saccoName} />
    <CloseTill till={till} />
  </section>
}

function Serve({ withdrawalsEnabled, warnings, onDone }: { withdrawalsEnabled: boolean; warnings: Record<string, string>; onDone: (row: CounterRow) => void }) {
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const found = useQuery({ queryKey: ['teller', 'find', search], queryFn: () => teller.findMember(search), enabled: search.length >= 3 })
  const [picked, setPicked] = useState<{ member: CounterAccount; saving: CounterAccount['accounts'][number] } | null>(null)
  return <div className="grid gap-3 rounded border bg-white p-4">
    <h2 className="font-medium">Serve a member</h2>
    <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); setPicked(null); setSearch(q.trim()) }}>
      <input className={input + ' w-72'} placeholder="Member number or phone number" value={q} onChange={e => setQ(e.target.value)} />
      <button className={button} disabled={q.trim().length < 3}>Find</button>
    </form>
    {found.error && <p className="text-sm text-red-700">{message(found.error)}</p>}
    {found.data && found.data.length === 0 && <p className="text-sm">No member with that number in this SACCO.</p>}
    {!picked && found.data?.map(m => <div key={m.membership_id} className="grid gap-2 rounded border p-3 text-sm">
      <p><b>{m.name}</b> · {m.member_number} · {m.status_label}{m.home_branch ? ' · ' + m.home_branch.name : ''}</p>
      {m.accounts.length === 0 && <p className="text-ink-muted">No deposit or savings account yet.</p>}
      <div className="flex flex-wrap gap-2">{m.accounts.map(a =>
        <button key={a.saving_id} className={quiet} disabled={!a.can_deposit} onClick={() => setPicked({ member: m, saving: a })}>
          {a.type === 'FOSA' ? 'Savings (FOSA)' : 'Deposits (BOSA)'} · {cash(a.balance)}{a.available !== a.balance ? ` (${cash(a.available)} free)` : ''}
        </button>)}</div>
    </div>)}
    {picked && <CashForm member={picked.member} saving={picked.saving} withdrawalsEnabled={withdrawalsEnabled}
      warnings={warnings} onBack={() => setPicked(null)} onDone={onDone} />}
  </div>
}

function CashForm({ member, saving, withdrawalsEnabled, warnings, onBack, onDone }: {
  member: CounterAccount; saving: CounterAccount['accounts'][number]; withdrawalsEnabled: boolean
  warnings: Record<string, string>; onBack: () => void; onDone: (row: CounterRow) => void
}) {
  const canWithdraw = withdrawalsEnabled && saving.can_withdraw
  const [kind, setKind] = useState<'DEPOSIT' | 'WITHDRAWAL'>('DEPOSIT')
  const [amount, setAmount] = useState('')
  const [narrative, setNarrative] = useState('')
  const [someoneElse, setSomeoneElse] = useState(false)
  const [depositor, setDepositor] = useState('')
  const [depositorId, setDepositorId] = useState('')
  const [idChecked, setIdChecked] = useState(false)
  const [key] = useState(generateIdempotencyKey)
  const [asking, setAsking] = useState(false)
  const [codeError, setCodeError] = useState<string | null>(null)
  const send = useMutation({
    mutationFn: (code?: string) => kind === 'DEPOSIT'
      ? teller.deposit({ saving_id: saving.saving_id, amount, idempotency_key: key, narrative,
          ...(someoneElse ? { depositor_name: depositor, depositor_id_number: depositorId } : {}) })
      : teller.withdraw({ saving_id: saving.saving_id, amount, idempotency_key: key, id_checked: idChecked, narrative }, code),
    onSuccess: row => { setAsking(false); onDone(row) },
    onError: (e, code) => { if (needsCode(e)) { setAsking(true); setCodeError(code ? 'That code did not work. Try again.' : null) } },
  })
  const fee = useCounterFee(kind, amount)
  const ready = Number(amount) > 0 && (kind === 'DEPOSIT' ? (!someoneElse || (depositor.trim() && depositorId.trim())) : idChecked)
  return <div className="grid gap-3 rounded border border-violet-200 p-3 text-sm">
    <p><b>{member.name}</b> · {member.member_number} · {saving.type === 'FOSA' ? 'Savings (FOSA)' : 'Deposits (BOSA)'} · balance {cash(saving.balance)}, free to withdraw {cash(saving.available)}</p>
    <div className="flex gap-2" role="radiogroup">
      <button className={kind === 'DEPOSIT' ? button : quiet} onClick={() => setKind('DEPOSIT')} disabled={send.isPending}>Cash deposit</button>
      <button className={kind === 'WITHDRAWAL' ? button : quiet} onClick={() => setKind('WITHDRAWAL')} disabled={!canWithdraw || send.isPending}
        title={canWithdraw ? undefined : 'Only the savings account (FOSA) of a deposit-taking SACCO can be withdrawn at the counter.'}>Cash withdrawal</button>
    </div>
    <label className="grid max-w-xs gap-1">Amount ({currencyCode()})<input className={input} inputMode="decimal" autoFocus value={amount} onChange={e => setAmount(e.target.value)} /></label>
    {fee.data && Number(fee.data.fee) > 0 && <p className="font-medium text-amber-800">Counter fee {cash(fee.data.fee)}, taken from the member's account{kind === 'WITHDRAWAL' ? ' on top of the cash paid' : ''}. Tell the member before you confirm.</p>}
    {kind === 'DEPOSIT' && <>
      <label className="flex items-center gap-2"><input type="checkbox" checked={someoneElse} onChange={e => setSomeoneElse(e.target.checked)} /> Someone else is handing in the cash</label>
      {someoneElse && <div className="flex flex-wrap gap-2">
        <label className="grid gap-1">Their name<input className={input} value={depositor} onChange={e => setDepositor(e.target.value)} /></label>
        <label className="grid gap-1">Their ID number<input className={input} value={depositorId} onChange={e => setDepositorId(e.target.value)} /></label>
      </div>}
    </>}
    {kind === 'WITHDRAWAL' && <>
      <Warnings warnings={warnings} keys={['identity', 'limit']} />
      <label className="flex items-center gap-2"><input type="checkbox" checked={idChecked} onChange={e => setIdChecked(e.target.checked)} /> I have checked the member's original ID and they match</label>
    </>}
    <label className="grid max-w-md gap-1">Note (optional)<input className={input} value={narrative} onChange={e => setNarrative(e.target.value)} /></label>
    {send.error && !needsCode(send.error) && <p className="text-red-700">{message(send.error)}</p>}
    <div className="flex gap-2">
      <button className={button} disabled={!ready || send.isPending} onClick={() => send.mutate(undefined)}>
        {kind === 'DEPOSIT' ? 'Take ' : 'Pay '}{amount ? cash(amount) : 'cash'}
      </button>
      <button className={quiet} onClick={onBack} disabled={send.isPending}>Back</button>
    </div>
    <StepUpModal isOpen={asking} title="Confirm the withdrawal" description="This withdrawal is above the counter limit. Enter your verification code to send it to a supervisor."
      error={codeError} onClose={() => setAsking(false)} onSubmitCode={code => send.mutate(code)} />
  </div>
}

function Receipts({ rows, saccoName }: { rows: CounterRow[]; saccoName: string }) {
  if (rows.length === 0) return null
  return <div className="grid gap-2">
    <h2 className="font-medium">Receipts at this till</h2>
    <table className="w-full rounded border bg-white text-sm">
      <thead><tr className="text-left"><th className="p-2">Receipt</th><th className="p-2">Member</th><th className="p-2">Type</th><th className="p-2">Amount</th><th className="p-2">Status</th><th className="p-2" /></tr></thead>
      <tbody>{rows.map(r => <tr key={r.id} className="border-t">
        <td className="p-2 font-mono">{r.receipt_number}</td>
        <td className="p-2">{r.member_name} · {r.member_number}</td>
        <td className="p-2">{r.kind_label}</td>
        <td className={'p-2 ' + (r.kind === 'WITHDRAWAL' ? 'text-red-700' : 'text-green-700')}>{r.kind === 'WITHDRAWAL' ? '−' : '+'}{cash(r.amount)}{Number(r.fee) > 0 && <div className="text-xs text-ink-muted">fee {cash(r.fee)}</div>}</td>
        <td className="p-2">{r.status_label}</td>
        <td className="p-2">{r.status === 'COMPLETED' && <button className="text-violet-700 underline" onClick={() => printReceipt(r, saccoName)}>Print</button>}</td>
      </tr>)}</tbody>
    </table>
  </div>
}

function CloseTill({ till }: { till: Till }) {
  const cache = useQueryClient()
  const [counted, setCounted] = useState('')
  const [confirming, setConfirming] = useState(false)
  const close = useMutation({
    mutationFn: () => teller.closeTill(till.id, counted),
    onSuccess: () => { setConfirming(false); cache.invalidateQueries({ queryKey: ['teller'] }) },
  })
  const difference = counted === '' ? null : Number(counted) - Number(till.expected_cash)
  return <div className="grid max-w-xl gap-2 rounded border bg-white p-4 text-sm">
    <h2 className="font-medium">Close the till</h2>
    <p className="text-ink-muted">Count all the cash in the till and enter the total. It goes back to the vault.</p>
    <label className="grid max-w-xs gap-1">Cash counted ({currencyCode()})<input className={input} inputMode="decimal" value={counted} onChange={e => { setCounted(e.target.value); setConfirming(false) }} /></label>
    {difference !== null && !Number.isNaN(difference) && <p className={difference === 0 ? 'text-green-700' : 'text-red-700'}>
      {difference === 0 ? 'The till balances.' : `The till is ${difference < 0 ? 'short' : 'over'} by ${cash(String(Math.abs(difference)))}. Count again before closing. If it is still different, it goes to Suspense for a supervisor to explain.`}
    </p>}
    {close.error && <p className="text-red-700">{message(close.error)}</p>}
    {!confirming
      ? <button className={quiet + ' w-fit'} disabled={counted === '' || Number.isNaN(Number(counted))} onClick={() => setConfirming(true)}>Close the till</button>
      : <div className="flex gap-2"><button className={button} disabled={close.isPending} onClick={() => close.mutate()}>Yes, close with {cash(counted)}</button><button className={quiet} onClick={() => setConfirming(false)}>Cancel</button></div>}
  </div>
}

function Tills() {
  const cache = useQueryClient()
  const [date, setDate] = useState('')
  const list = useQuery({ queryKey: ['teller', 'tills', date], queryFn: () => teller.tills(date ? { date } : {}) })
  const [open, setOpen] = useState<string | null>(null)
  if (list.isLoading) return <p className="text-sm">Loading…</p>
  if (list.isError || !list.data) return <p className="text-sm text-red-700">{message(list.error) || 'Could not load tills.'}</p>
  const { tills, branches, can, warnings } = list.data
  const refresh = () => cache.invalidateQueries({ queryKey: ['teller'] })
  return <section className="grid gap-4">
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {branches.map(b => <StatTile key={b.id} title={'Vault · ' + b.name} value={cash(b.vault_balance)} />)}
    </div>
    <label className="flex items-center gap-2 text-sm">Day <input type="date" className={input} value={date} onChange={e => setDate(e.target.value)} />
      {date && <button className={quiet} onClick={() => setDate('')}>Today and open</button>}</label>
    {can.supervise && <OpenTill branches={branches} onDone={refresh} />}
    {tills.length === 0 && <p className="text-sm">No tills for this day.</p>}
    {tills.map(t => <div key={t.id} className="grid gap-2 rounded border bg-white p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p><b>Till {t.till_number}</b> · {t.branch.name} · {t.teller.name} · {t.business_date} · {t.status === 'OPEN' ? 'Open' : 'Closed'}</p>
        <button className={quiet} onClick={() => setOpen(open === t.id ? null : t.id)}>{open === t.id ? 'Hide' : 'Details'}</button>
      </div>
      <TillTiles till={t} />
      {t.status === 'CLOSED' && <p className={t.variance_status === 'NONE' ? 'text-green-700' : 'text-red-700'}>
        Counted {cash(t.counted_cash)}. {t.variance_status === 'NONE' ? 'Balanced.' : `${Number(t.variance) < 0 ? 'Short' : 'Over'} by ${cash(String(Math.abs(Number(t.variance))))}${t.variance_status === 'RESOLVED' ? ' — explained: ' + t.variance_note : '.'}`}
      </p>}
      {can.supervise && t.status === 'OPEN' && <MoveCash till={t} onDone={refresh} />}
      {can.supervise && t.variance_status === 'OPEN' && <><Warnings warnings={warnings} keys={['variance']} /><Explain till={t} onDone={refresh} /></>}
      {open === t.id && <TillDetail id={t.id} />}
    </div>)}
  </section>
}

function OpenTill({ branches, onDone }: { branches: { id: string; name: string }[]; onDone: () => void }) {
  const people = useQuery({ queryKey: ['teller', 'tellers'], queryFn: teller.tellers })
  const [branch, setBranch] = useState(branches[0]?.id ?? '')
  const [who, setWho] = useState('')
  const [float, setFloat] = useState('')
  const open = useMutation({
    mutationFn: () => teller.openTill({ branch_id: branch, teller_id: who, opening_float: float || '0' }),
    onSuccess: () => { setWho(''); setFloat(''); onDone() },
  })
  const free = (people.data ?? []).filter(p => !p.has_open_till)
  return <div className="grid gap-2 rounded border border-violet-200 p-3 text-sm">
    <h3 className="font-medium">Open a till</h3>
    <p className="text-ink-muted">Hand the teller the opening cash from the vault. You cannot open your own till.</p>
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid gap-1">Branch<select className={input} value={branch} onChange={e => setBranch(e.target.value)}>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label className="grid gap-1">Teller<select className={input} value={who} onChange={e => setWho(e.target.value)}>
        <option value="">Choose…</option>{free.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label className="grid gap-1">Opening cash ({currencyCode()})<input className={input + ' w-32'} inputMode="decimal" value={float} onChange={e => setFloat(e.target.value)} /></label>
      <button className={button} disabled={!branch || !who || open.isPending} onClick={() => open.mutate()}>Open till</button>
    </div>
    {open.error && <p className="text-red-700">{message(open.error)}</p>}
  </div>
}

function MoveCash({ till, onDone }: { till: Till; onDone: () => void }) {
  const [amount, setAmount] = useState('')
  const move = useMutation({
    mutationFn: (kind: 'TOP_UP' | 'DROP') => teller.moveCash(till.id, { kind, amount }),
    onSuccess: () => { setAmount(''); onDone() },
  })
  return <div className="flex flex-wrap items-end gap-2">
    <label className="grid gap-1">Amount ({currencyCode()})<input className={input + ' w-32'} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label>
    <button className={quiet} disabled={!amount || move.isPending} onClick={() => move.mutate('TOP_UP')}>Give more cash from the vault</button>
    <button className={quiet} disabled={!amount || move.isPending} onClick={() => move.mutate('DROP')}>Take cash back to the vault</button>
    {move.error && <p className="text-red-700">{message(move.error)}</p>}
  </div>
}

function Explain({ till, onDone }: { till: Till; onDone: () => void }) {
  const [note, setNote] = useState('')
  const explain = useMutation({ mutationFn: () => teller.explain(till.id, note), onSuccess: onDone })
  return <div className="flex flex-wrap items-end gap-2">
    <label className="grid flex-1 gap-1">What caused the difference, and what was done<input className={input} value={note} onChange={e => setNote(e.target.value)} /></label>
    <button className={button} disabled={!note.trim() || explain.isPending} onClick={() => explain.mutate()}>Save explanation</button>
    {explain.error && <p className="text-red-700">{message(explain.error)}</p>}
  </div>
}

function TillDetail({ id }: { id: string }) {
  const detail = useQuery({ queryKey: ['teller', 'till', id], queryFn: () => teller.till(id) })
  if (!detail.data) return <p>{detail.isError ? message(detail.error) : 'Loading…'}</p>
  return <div className="grid gap-2">
    <ul className="list-disc pl-5">{(detail.data.moves ?? []).map((m, i) => <li key={i}>{m.kind_label}: {cash(m.amount)} by {m.by}</li>)}</ul>
    <Receipts rows={detail.data.transactions ?? []} saccoName="" />
  </div>
}

function Vault() {
  const cache = useQueryClient()
  const list = useQuery({ queryKey: ['teller', 'tills', ''], queryFn: () => teller.tills({}) })
  const moves = useQuery({ queryKey: ['teller', 'vault-moves'], queryFn: teller.vaultMoves })
  const branches = list.data?.branches ?? []
  const [branch, setBranch] = useState('')
  const [kind, setKind] = useState<'BANK_TO_VAULT' | 'VAULT_TO_BANK'>('BANK_TO_VAULT')
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const [asking, setAsking] = useState(false)
  const [codeError, setCodeError] = useState<string | null>(null)
  const chosen = branch || branches[0]?.id || ''
  const ask = useMutation({
    mutationFn: (code?: string) => teller.askVaultMove({ branch_id: chosen, kind, amount, bank_reference: reference }, code),
    onSuccess: () => { setAsking(false); setAmount(''); setReference(''); cache.invalidateQueries({ queryKey: ['teller'] }) },
    onError: (e, code) => { if (needsCode(e)) { setAsking(true); setCodeError(code ? 'That code did not work. Try again.' : null) } },
  })
  return <section className="grid gap-4">
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {branches.map(b => <StatTile key={b.id} title={'Vault · ' + b.name} value={cash(b.vault_balance)} />)}
    </div>
    {list.data?.can.vault && <div className="grid max-w-2xl gap-2 rounded border border-violet-200 p-3 text-sm">
      <h3 className="font-medium">Move cash between the bank and a vault</h3>
      <p className="text-ink-muted">A second person approves every move on the Maker-Checker page before the vault changes.</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1">Branch<select className={input} value={chosen} onChange={e => setBranch(e.target.value)}>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        <label className="grid gap-1">Direction<select className={input} value={kind} onChange={e => setKind(e.target.value as typeof kind)}>
          <option value="BANK_TO_VAULT">From the bank into the vault</option><option value="VAULT_TO_BANK">From the vault to the bank</option></select></label>
        <label className="grid gap-1">Amount ({currencyCode()})<input className={input + ' w-32'} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label>
        <label className="grid gap-1">Bank slip or cheque number<input className={input} value={reference} onChange={e => setReference(e.target.value)} /></label>
        <button className={button} disabled={!chosen || !amount || !reference.trim() || ask.isPending} onClick={() => ask.mutate(undefined)}>Send for approval</button>
      </div>
      {ask.error && !needsCode(ask.error) && <p className="text-red-700">{message(ask.error)}</p>}
      {ask.isSuccess && <p className="text-green-700">Sent for approval.</p>}
      <StepUpModal isOpen={asking} title="Confirm the cash move" description="Enter your verification code to send this cash move for approval."
        error={codeError} onClose={() => setAsking(false)} onSubmitCode={code => ask.mutate(code)} />
    </div>}
    {moves.error && <p className="text-sm text-red-700">{message(moves.error)}</p>}
    {moves.data && moves.data.length > 0 && <table className="w-full rounded border bg-white text-sm">
      <thead><tr className="text-left"><th className="p-2">When</th><th className="p-2">Branch</th><th className="p-2">Move</th><th className="p-2">Amount</th><th className="p-2">Reference</th><th className="p-2">Status</th></tr></thead>
      <tbody>{moves.data.map(m => <tr key={m.id} className="border-t">
        <td className="p-2">{new Date(m.created_at).toLocaleString('en-KE')}</td><td className="p-2">{m.branch.name}</td>
        <td className="p-2">{m.kind_label}</td><td className="p-2">{cash(m.amount)}</td><td className="p-2">{m.bank_reference}</td><td className="p-2">{m.status_label}</td>
      </tr>)}</tbody>
    </table>}
  </section>
}
