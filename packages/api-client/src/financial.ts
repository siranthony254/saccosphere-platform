// Only a tenant-scoped, explicitly approved record may populate payout and sector selectors.
export type ApprovedLoan = {
  id: string
  ref: string
  member_name: string
  loan_product_label: string
  amount_requested: number
  period_months: number
}

export function approvedLoans(summary: any): ApprovedLoan[] | null {
  // Current Django returns count and total_amount only. A missing list is not an empty queue.
  if (!Array.isArray(summary?.results) || summary.results.length !== summary.count) return null
  const rows: ApprovedLoan[] = []
  const seen = new Set<string>()
  for (const item of summary.results) {
    if (item?.status !== 'APPROVED' || item.disbursement_date !== null ||
        typeof item.loan_id !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(item.loan_id) ||
        seen.has(item.loan_id) || !item.member_name || !item.loan_type_name ||
        !Number.isFinite(Number(item.amount)) || !(Number(item.amount) > 0) ||
        !Number.isInteger(item.term_months) || item.term_months < 1) return null
    seen.add(item.loan_id)
    rows.push({ id: item.loan_id, ref: item.loan_id, member_name: item.member_name,
      loan_product_label: item.loan_type_name, amount_requested: Number(item.amount), period_months: item.term_months })
  }
  return rows
}

export function approvalRows<T extends { status: string }>(items: T[], status?: string) {
  return items.filter(row => ['PENDING_APPROVAL', 'UNDER_REVIEW'].includes(row.status) &&
    (!status || row.status === status))
}

export type WithdrawalInput = { sacco_id: string; saving_id: string; amount: number; verification_code?: string }

export function withdrawalBody(input: WithdrawalInput) {
  const { sacco_id, saving_id, amount } = input
  const code = input.verification_code?.trim()
  return { sacco_id, saving_id, amount, ...(code ? { verification_code: code } : {}) }
}

// A challenge can occur after Django has committed the transaction. Never replay
// it with a changed body or generate another payment key for an uncertain result.
export function withdrawalStop(status?: number) {
  if (status === 428) return 'Verification was requested after submission. Check your activity and contact your SACCO before trying again.'
  if (!status || status >= 500 || [408, 409, 422].includes(status))
    return 'Withdrawal status is unconfirmed. Check your activity or contact your SACCO before trying again.'
  return null
}

export function errorPayload(body: any) {
  if (typeof body?.error === 'string') return { code: body.error_code ?? 'REQUEST_FAILED', message: body.error, details: body }
  if (body?.error && typeof body.error === 'object') return { ...body.error }
  return null
}

export function moneyValue(value: unknown): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^-?\d+(?:\.\d+)?$/.test(value))) return null
  return Number.isFinite(Number(value)) ? Number(value) : null
}

export function availableBalance(account: any) {
  const total = moneyValue(account?.amount)
  const held = moneyValue(account?.held_amount)
  const reported = moneyValue(account?.available_balance)
  if (total === null) return null
  if (reported !== null && reported >= 0 && reported <= total) return reported
  return held !== null && held >= 0 && held <= total ? Math.round((total - held) * 100) / 100 : null
}

export function checkWithdrawalQuote(quote: any, amount: number) {
  const gross = moneyValue(quote?.gross_amount)
  const net = moneyValue(quote?.net_amount)
  const fee = moneyValue(quote?.platform_fee)
  const charge = moneyValue(quote?.safaricom_charge ?? 0)
  if (gross !== amount || net === null || net <= 0 || fee === null || charge === null ||
      Math.abs(gross - net - fee - charge) > 0.001) throw new Error('Withdrawal fee breakdown unavailable.')
}

export async function collectPages<T>(load: (page: number) => Promise<any>): Promise<T[]> {
  const rows: T[] = []
  let expectedCount: number | undefined
  for (let page = 1; ; page++) {
    const data = await load(page)
    if (Array.isArray(data) && page === 1) return data
    if (!Array.isArray(data?.results)) throw new Error('Invalid records response.')
    expectedCount ??= data.count
    if ((data.current_page != null && data.current_page !== page) ||
        (expectedCount != null && (data.count !== expectedCount || !Number.isSafeInteger(expectedCount))) ||
        (data.total_pages != null && (!Number.isSafeInteger(data.total_pages) ||
          Boolean(data.next) !== (page < data.total_pages)))) throw new Error('Records changed. Refresh and try again.')
    rows.push(...data.results)
    if (!data.next) {
      if (data.count != null && rows.length !== data.count) throw new Error('Records changed. Refresh and try again.')
      return rows
    }
    if (data.current_page !== page || !data.results.length || !Number.isSafeInteger(data.total_pages) || page >= data.total_pages)
      throw new Error('Invalid pagination.')
  }
}

export function scheduleSummary(rows: Array<{instalment_number: number; amount: number; paid_amount: number; status: string; due_date: string}>) {
  let total = 0
  let remaining = 0
  let next: {number: number; amount: number; date: string} | null = null
  const seen = new Set<number>()
  for (const row of [...rows].sort((a,b) => a.instalment_number - b.instalment_number)) {
    const n = row.instalment_number
    if (!Number.isInteger(n) || n <= 0 || seen.has(n) || !Number.isFinite(row.amount) ||
        row.amount < 0 || !Number.isFinite(row.paid_amount) || row.paid_amount < 0)
      throw new Error('Invalid repayment schedule.')
    seen.add(n)
    const cents = Math.round(row.amount * 100)
    total += cents
    if (!['PENDING','OVERDUE','PARTIAL'].includes(row.status)) continue
    const due = cents - Math.round(row.paid_amount * 100)
    if (due <= 0) continue
    remaining += due
    next ??= { number: n, amount: due / 100, date: row.due_date }
  }
  return { next, remaining: remaining / 100, total: rows.length ? total / 100 : null }
}

export function createdLoanId(response: any): string | null {
  const id = response?.id ?? response?.loan_id
  if (response?.id && response?.loan_id && response.id !== response.loan_id) return null
  return typeof id === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) ? id : null
}

export function memberFigures(member: any) {
  const savings = (kind: string) => {
    if (!Array.isArray(member.savings_breakdown)) return moneyValue(member[kind.toLowerCase() + '_balance'])
    let total = 0
    for (const row of member.savings_breakdown) {
      if (row.savings_type !== kind || row.status !== 'ACTIVE') continue
      const amount = moneyValue(row.amount)
      if (amount === null) return null
      total += Math.round(amount * 100)
    }
    return total / 100
  }
  return {
    bosa_balance: savings('BOSA'),
    fosa_balance: savings('FOSA'),
    share_capital: moneyValue(member.share_capital),
    active_loans_count: Array.isArray(member.active_loans) ? member.active_loans.length : moneyValue(member.active_loans_count),
    active_loans_kes: moneyValue(member.outstanding_loans),
    monthly_contribution: moneyValue(member.monthly_contribution),
    repayment_rate_pct: moneyValue(member.repayment_rate_pct),
  }
}

export async function withMemberDetails<T extends {id: string}, R extends {id: string}>(members: T[], load: (id: string) => Promise<R>) {
  const results: R[] = []
  const seen = new Set<string>()
  for (let i = 0; i < members.length; i += 3) {
    const batch = await Promise.all(members.slice(i, i + 3).map(async member => {
      if (seen.has(member.id)) throw new Error('Duplicate member. Refresh and try again.')
      seen.add(member.id)
      const detail = await load(member.id)
      if (detail.id !== member.id) throw new Error('Member mismatch. Refresh and try again.')
      return detail
    }))
    results.push(...batch)
  }
  return results
}

export function reviewOutcome(response: any, loanId: string, requested: string) {
  if (response?.approval_request_id && response.status === 'PENDING')
    return { kind: 'queued' as const, reference: String(response.approval_request_id) }
  if (response?.loan_id !== loanId) return { kind: 'unknown' as const }
  if (requested === 'DISBURSED') {
    if (response.disbursement?.status === 'INITIATED' && response.disbursement.conversation_id)
      return { kind: 'initiated' as const, reference: String(response.disbursement.conversation_id) }
    return { kind: 'unknown' as const }
  }
  return response.status === requested ? { kind: 'confirmed' as const } : { kind: 'unknown' as const }
}

export function payoutRecord(item: any) {
  const conversation = item.conversation_id || ''
  return {
    id: conversation || item.originator_conversation_id || [item.loan_id, item.created_at].join('/'),
    conversation_id: conversation,
    loan_id: item.loan_id,
    date: item.created_at,
    amount: moneyValue(item.amount),
    status: String(item.status || 'unknown').toLowerCase(),
    result_code: item.result_code,
    result_desc: item.result_description,
    receipt: item.mpesa_receipt_number,
  }
}


function cents(raw: unknown) {
  const value = moneyValue(raw)
  const result = Math.round((value ?? 0) * 100)
  if (value === null || !Number.isSafeInteger(result) || Math.abs(value * 100 - result) > 0.001)
    throw new Error('Invalid ledger amount.')
  return result
}

function postingTotals(rows: {debit: unknown; credit: unknown}[]) {
  let debit = 0, credit = 0
  for (const row of rows) {
    debit += cents(row.debit)
    credit += cents(row.credit)
    if (!Number.isSafeInteger(debit) || !Number.isSafeInteger(credit)) throw new Error('Ledger total exceeds precision.')
  }
  return { debit, credit }
}

export function trialBalance(data: any) {
  const { debit, credit } = postingTotals(data.accounts)
  if (debit !== cents(data.total_debit) || credit !== cents(data.total_credit) || data.balanced !== (debit === credit))
    throw new Error('Trial balance totals disagree.')
  const accounts = data.accounts.map((row: any) => ({
    code: String(row.code), name: String(row.name), type: String(row.type),
    id: /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(row.id) ? row.id : undefined,
    debit: Number(row.debit), credit: Number(row.credit),
  }))
  return { accounts, as_of: data.as_of, total_debit: debit / 100, total_credit: credit / 100, balanced: debit === credit }
}

export function reconciliationReport(data: any) {
  const results = data.results.map((row: any) => {
    const difference = cents(row.gl_balance) - cents(row.sub_ledger_balance)
    if (difference !== cents(row.difference)) throw new Error('Control balance difference disagrees.')
    return { ...row, gl_balance: Number(row.gl_balance), sub_ledger_balance: Number(row.sub_ledger_balance), difference: difference / 100 }
  })
  const matched = results.every((row: {difference: number}) => row.difference === 0)
  if (matched !== data.all_reconciled) throw new Error('Reconciliation status disagrees.')
  return { results, all_reconciled: results.length > 0 && matched }
}

export async function glStatement(load: (page: number) => Promise<any>) {
  let header: any
  const entries = await collectPages<{id: string; debit: number; credit: number}>(async page => {
    const data = await load(page)
    const { lines, ...summary } = data.results
    header ??= summary
    if (!header.account?.code || JSON.stringify(header) !== JSON.stringify(summary))
      throw new Error('GL statement changed during loading.')
    return { ...data, results: lines }
  })
  if (new Set(entries.map(row => row.id)).size !== entries.length) throw new Error('Duplicate posting.')
  const { debit, credit } = postingTotals(entries)
  const opening = cents(header.opening_balance), closing = cents(header.closing_balance)
  // The current response omits the normal balance side.
  if (Math.abs(closing - opening) !== Math.abs(debit - credit)) throw new Error('GL movement disagrees.')
  return { account: header.account, opening_balance: opening / 100, closing_balance: closing / 100,
    total_debits: debit / 100, total_credits: credit / 100,
    entries: entries.map(row => ({ ...row, debit: Number(row.debit), credit: Number(row.credit) })) }
}


type SavingsEntry = {
  entry_type: 'CREDIT' | 'DEBIT'
  category: string
  amount: number
  description: string
  reference: string
  created_at: string
}

export async function savingsStatement(load: (page: number) => Promise<any>) {
  let header: any
  const entries = await collectPages<SavingsEntry>(async page => {
    const { entries, entries_pagination, ...summary } = await load(page)
    header ??= summary
    if (header.currency !== 'KES' || JSON.stringify(header) !== JSON.stringify(summary))
      throw new Error('Savings statement changed during loading.')
    return { ...entries_pagination, results: entries }
  })
  const { debit, credit } = postingTotals(entries.map(row => {
    if (!['CREDIT', 'DEBIT'].includes(row.entry_type) || !row.category || cents(row.amount) < 0)
      throw new Error('Invalid statement posting.')
    return row.entry_type === 'CREDIT' ? { credit: row.amount, debit: 0 } : { debit: row.amount, credit: 0 }
  }))
  const opening = cents(header.opening_balance), closing = cents(header.closing_balance)
  if (debit !== cents(header.total_debits) || credit !== cents(header.total_credits) || closing - opening !== credit - debit)
    throw new Error('Savings statement totals disagree.')
  return { ...header as Record<string, unknown>, opening_balance: opening / 100, closing_balance: closing / 100,
    total_debits: debit / 100, total_credits: credit / 100,
    entries: entries.map(row => ({ ...row, amount: Number(row.amount) })) }
}


export function withdrawalState(kind: 'pending_approval' | 'initiated' | 'duplicate' | 'unknown', status?: string, pollFailed = false) {
  if (pollFailed) return 'unknown'
  if (!status) return kind
  switch (status) {
    case 'COMPLETED': return 'completed'
    case 'REVERSED': return 'reversed'
    case 'INITIATION_FAILED':
    case 'FAILED':
    case 'REJECTED': return 'failed'
    case 'PENDING_APPROVAL': return 'pending_approval'
    case 'REQUESTED':
    case 'APPROVED':
    case 'SUBMITTED': return 'initiated'
    default: return 'unknown'
  }
}


export function checkoutOutcome(ref: string, response: any) {
  if (!ref || response?.checkout_request_id !== ref) return 'unknown'
  const status = String(response.status).toUpperCase()
  if (status === 'COMPLETED') return 'completed'
  if (['FAILED', 'INITIATION_FAILED', 'REVERSED'].includes(status)) return 'failed'
  if (['PENDING', 'PROCESSING', 'SENT'].includes(status)) return 'pending'
  return 'unknown'
}
