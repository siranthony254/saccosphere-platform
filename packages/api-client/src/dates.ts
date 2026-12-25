// Business dates are Africa/Nairobi dates, matching the backend (CLAUDE.md
// invariant 9; billing uses timezone.localdate() for due dates, overdue checks
// and billing months). Using toISOString() for "today" gives the UTC date,
// which is yesterday in Nairobi between 00:00 and 03:00.
//
// Kenya is UTC+3 all year with no daylight saving, so a fixed offset is exact
// and avoids depending on Intl time-zone support (patchy on Hermes).
//
// F-23: the backend now uses each SACCO's country time zone. Only countries
// on Nairobi's clock can open (readiness TIMEZONE_NOT_SUPPORTED), so this
// offset is right for every open country. Change it when that block is lifted.
const NAIROBI_OFFSET_MS = 3 * 60 * 60 * 1000
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})/

/** The Nairobi calendar date (YYYY-MM-DD) of an instant; '' if invalid. */
export function nairobiDate(at: Date | string | number = Date.now()): string {
  const ms = new Date(at).getTime()
  return Number.isNaN(ms) ? '' : new Date(ms + NAIROBI_OFFSET_MS).toISOString().slice(0, 10)
}

/** Today's date in Nairobi, YYYY-MM-DD. */
export const nairobiToday = () => nairobiDate()

/** The Nairobi date `days` days before today, YYYY-MM-DD. */
export const nairobiDaysAgo = (days: number) => nairobiDate(Date.now() - days * 24 * 60 * 60 * 1000)

/** First day of the current Nairobi month, YYYY-MM-01. */
export const nairobiMonthStart = () => `${nairobiToday().slice(0, 7)}-01`

function parseDateOnly(value: string | null | undefined): Date | null {
  const m = value ? DATE_ONLY.exec(value) : null
  return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null
}

/**
 * Format a date-only value from the API (due dates, billing months) exactly
 * as given. `new Date('2026-12-01').toLocaleDateString()` would shift it to
 * the previous day for any viewer west of UTC.
 */
export function formatBusinessDate(value: string | null | undefined, fallback = '—'): string {
  const d = parseDateOnly(value)
  return d
    ? d.toLocaleDateString('en-KE', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })
    : fallback
}

/** '2026-12-01' -> 'December 2026'. */
export function formatBillingMonth(value: string | null | undefined, fallback = '—'): string {
  const d = parseDateOnly(value)
  return d ? d.toLocaleDateString('en-KE', { timeZone: 'UTC', month: 'long', year: 'numeric' }) : fallback
}

/** A timestamp shown as its Nairobi calendar date, e.g. invoice sent_at. */
export function formatNairobiDate(value: string | null | undefined, fallback = '—'): string {
  return value ? formatBusinessDate(nairobiDate(value), fallback) : fallback
}
