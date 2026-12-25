/**
 * The currency money is shown in: the active SACCO's country currency
 * (capabilities `country.currency_code` / `currency_minor_units`, F-16).
 * Kenya shillings until a SACCO says otherwise, so nothing changes for a
 * Kenyan SACCO.
 *
 * SaccoSphere's own charges (invoices, quotes, AI budgets) are billed in
 * KES whatever the SACCO's country - format those with `formatKesCharge`.
 */

export type Currency = { code: string; minorUnits: number }

const DEFAULT: Currency = { code: 'KES', minorUnits: 2 }
let active: Currency = DEFAULT
const listeners = new Set<() => void>()

/** Set from the active SACCO's country; null/undefined goes back to KES. */
export function setActiveCurrency(country?: { currency_code?: string | null; currency_minor_units?: number | null } | null): void {
  const code = country?.currency_code && /^[A-Z]{3}$/.test(country.currency_code) ? country.currency_code : DEFAULT.code
  const units = country?.currency_minor_units
  const minorUnits = typeof units === 'number' && units >= 0 && units <= 3 ? units : 2
  if (code === active.code && minorUnits === active.minorUnits) return
  active = { code, minorUnits }
  listeners.forEach(listener => listener())
}

export function activeCurrency(): Currency {
  return active
}

/** The active currency code, for labels such as "Amount (KES)". */
export function currencyCode(): string {
  return active.code
}

/** Subscribe to currency changes (for useSyncExternalStore). */
export function onCurrencyChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function digits(value: number, minorUnits: number) {
  return Number(value).toLocaleString(undefined, { minimumFractionDigits: minorUnits, maximumFractionDigits: minorUnits })
}

/** "KES 1,234.00" in the active currency; `placeholder` for null/undefined. */
export function formatMoney(value: number | string | null | undefined, placeholder = '—'): string {
  if (value == null || value === '') return placeholder
  const n = Number(value)
  if (!Number.isFinite(n)) return placeholder
  return `${active.code} ${digits(n, active.minorUnits)}`
}

/** SaccoSphere's own charges, always in Kenya shillings. */
export function formatKesCharge(value: number | string | null | undefined, placeholder = '—'): string {
  if (value == null || value === '') return placeholder
  const n = Number(value)
  return Number.isFinite(n) ? `KES ${digits(n, 2)}` : placeholder
}
