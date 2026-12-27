import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { bankStatements, type BankStatement } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { formatMoney } from '@saccosphere/config'
import { errorMessage } from '../../hooks/apiErrors'

const button = 'rounded bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-50'
const quiet = 'rounded border px-3 py-2 text-sm disabled:opacity-50'
const card = 'rounded-xl border border-border bg-surface p-4 shadow-sm'
const th = 'px-2 py-1.5 text-left text-xs font-semibold text-ink-muted'
const td = 'px-2 py-1.5 text-sm'

const money = (value: string | null) => value === null ? '—' : formatMoney(value)

/** /bank-statements (F-42): bank account statements matched to the books. */
export function BankStatements() {
  const list = useQuery({ queryKey: ['bank-statements'], queryFn: () => bankStatements.list(), retry: false })
  const [picked, setPicked] = useState<string | null>(null)
  return <section className="grid gap-5 p-6">
    <header className="grid gap-1">
      <h1 className="text-lg font-semibold">Bank account statements</h1>
      <p className="text-sm text-ink-muted">Download your statement from the bank and upload it here. Each line is matched to your
        books by amount and date, and the bank's closing balance is compared with your ledger.</p>
    </header>
    {list.isLoading && <p className="text-sm">Loading…</p>}
    {list.error && <p role="alert" className="text-sm text-red-700">{errorMessage(list.error)}</p>}
    {list.data && <>
      {list.data.warnings.map(text => <RedWarning key={text}>{text}</RedWarning>)}
      {list.data.can_upload && <Upload accounts={list.data.accounts} maxMb={list.data.max_mb} />}
      <div className={card}>
        <h2 className="mb-2 font-semibold">Uploaded statements</h2>
        {list.data.statements.length === 0 && <p className="text-sm text-ink-muted">No statements yet.</p>}
        {list.data.statements.length > 0 && <div className="overflow-x-auto"><table className="w-full">
          <thead><tr><th className={th}>Bank</th><th className={th}>Period</th><th className={th}>Lines matched</th>
            <th className={th}>Bank closing</th><th className={th}>Ledger</th><th className={th}>Difference</th><th className={th} /></tr></thead>
          <tbody>{list.data.statements.map(row => <tr key={row.id} className="border-t">
            <td className={td}>{row.bank_name}{row.account_last4 && ` ····${row.account_last4}`}</td>
            <td className={td}>{row.period_start} to {row.period_end}</td>
            <td className={td}>{row.matched_count} of {row.line_count}</td>
            <td className={td}>{money(row.closing_balance)}</td>
            <td className={td}>{money(row.ledger_balance)}</td>
            <td className={td + (row.difference && Number(row.difference) !== 0 ? ' font-semibold text-red-700' : '')}>{money(row.difference)}</td>
            <td className={td}><button className={quiet} onClick={() => setPicked(row.id)}>Open</button></td>
          </tr>)}</tbody>
        </table></div>}
      </div>
      {picked && <Detail id={picked} canChange={list.data.can_upload} onClose={() => setPicked(null)} />}
    </>}
  </section>
}

function Upload({ accounts, maxMb }: { accounts: { id: string; code: string; name: string; key: string | null }[]; maxMb: number }) {
  const cache = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [bank, setBank] = useState('')
  const [number, setNumber] = useState('')
  const [account, setAccount] = useState(accounts.find(a => a.key === 'BANK')?.id ?? '')
  const upload = useMutation({
    mutationFn: () => bankStatements.upload({ file: file as File, bank_name: bank, account_number: number, gl_account_id: account || undefined }),
    onSuccess: () => { setFile(null); cache.invalidateQueries({ queryKey: ['bank-statements'] }) },
  })
  return <div className={card + ' grid gap-3'}>
    <h2 className="font-semibold">Upload a statement</h2>
    <div className="grid gap-3 md:grid-cols-2">
      <label className="grid gap-1 text-sm">Bank<input className="rounded border p-2" value={bank} onChange={e => setBank(e.target.value)} placeholder="e.g. Co-operative Bank" /></label>
      <label className="grid gap-1 text-sm">Account number (only the last 4 digits are kept)
        <input className="rounded border p-2" value={number} onChange={e => setNumber(e.target.value)} /></label>
      <label className="grid gap-1 text-sm">Recorded in ledger account
        <select className="rounded border p-2" value={account} onChange={e => setAccount(e.target.value)}>
          {accounts.map(a => <option key={a.id} value={a.id}>{a.code} {a.name}</option>)}
        </select></label>
      <label className="grid gap-1 text-sm">File (Excel, CSV or PDF, up to {maxMb} MB)
        <input type="file" accept=".csv,.xlsx,.xls,.pdf" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
    </div>
    <button className={button + ' justify-self-start'} disabled={!file || !bank.trim() || upload.isPending} onClick={() => upload.mutate()}>
      {upload.isPending ? 'Reading…' : 'Upload and match'}</button>
    {upload.isError && <p role="alert" className="text-sm text-red-700">{errorMessage(upload.error)}</p>}
  </div>
}

function Detail({ id, canChange, onClose }: { id: string; canChange: boolean; onClose: () => void }) {
  const cache = useQueryClient()
  const detail = useQuery({ queryKey: ['bank-statements', id], queryFn: () => bankStatements.detail(id) })
  const done = () => cache.invalidateQueries({ queryKey: ['bank-statements'] })
  const rematch = useMutation({ mutationFn: () => bankStatements.rematch(id), onSuccess: done })
  const remove = useMutation({ mutationFn: () => bankStatements.remove(id), onSuccess: () => { done(); onClose() } })
  const download = useMutation({
    mutationFn: () => bankStatements.download(id),
    onSuccess: ({ blob, filename }) => {
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.click()
      URL.revokeObjectURL(url)
    },
  })
  const data = detail.data
  return <div className={card + ' grid gap-4'}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <h2 className="font-semibold">{data ? `${data.bank_name}, ${data.period_start} to ${data.period_end}` : 'Statement'}</h2>
      <div className="flex flex-wrap gap-2">
        <button className={quiet} disabled={download.isPending} onClick={() => download.mutate()}>Download file</button>
        {canChange && <button className={quiet} disabled={rematch.isPending} onClick={() => rematch.mutate()}>Match again</button>}
        {canChange && <button className={quiet} disabled={remove.isPending} onClick={() => remove.mutate()}>Remove</button>}
        <button className={quiet} onClick={onClose}>Close</button>
      </div>
    </div>
    {detail.error && <p role="alert" className="text-sm text-red-700">{errorMessage(detail.error)}</p>}
    {(rematch.error ?? remove.error ?? download.error) &&
      <p role="alert" className="text-sm text-red-700">{errorMessage(rematch.error ?? remove.error ?? download.error)}</p>}
    {data && <>
      <Summary row={data} />
      <Gaps title="In the bank, not in the books" rows={data.bank_only} count={data.bank_only_count} />
      <Gaps title="In the books, not in the bank" rows={data.books_only} count={data.books_only_count} />
    </>}
  </div>
}

function Summary({ row }: { row: BankStatement }) {
  const items: [string, string][] = [
    ['Opening balance', money(row.opening_balance)], ['Money in', money(row.money_in)], ['Money out', money(row.money_out)],
    ['Closing balance', money(row.closing_balance)], ['Ledger on the last day', money(row.ledger_balance)], ['Difference', money(row.difference)],
  ]
  return <dl className="grid grid-cols-2 gap-3 md:grid-cols-6">
    {items.map(([label, value]) => <div key={label}><dt className="text-xs text-ink-muted">{label}</dt><dd className="font-semibold">{value}</dd></div>)}
  </dl>
}

function Gaps({ title, rows, count }: { title: string; rows: { id: string; date: string; description: string; money_in: string; money_out: string }[]; count: number }) {
  return <div>
    <h3 className="mb-1 text-sm font-semibold">{title} ({count})</h3>
    {count === 0 ? <p className="text-sm text-ink-muted">Nothing.</p> : <div className="overflow-x-auto"><table className="w-full">
      <thead><tr><th className={th}>Date</th><th className={th}>Details</th><th className={th}>Money in</th><th className={th}>Money out</th></tr></thead>
      <tbody>{rows.map(line => <tr key={line.id} className="border-t">
        <td className={td}>{line.date}</td><td className={td}>{line.description}</td>
        <td className={td}>{Number(line.money_in) ? formatMoney(line.money_in) : ''}</td>
        <td className={td}>{Number(line.money_out) ? formatMoney(line.money_out) : ''}</td>
      </tr>)}</tbody>
    </table>{count > rows.length && <p className="mt-1 text-xs text-ink-muted">Showing the first {rows.length}.</p>}</div>}
  </div>
}
