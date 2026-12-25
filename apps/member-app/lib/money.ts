/**
 * Money formatting + the "hide balance" mask.
 *
 * `formatMoney` is the single canonical money formatter — prefer it over
 * inline `KES ${x.toLocaleString()}` in new code. F-22: it writes the active
 * SACCO's currency (KES unless the SACCO's country uses another; see
 * hooks/useCurrencySync).
 *
 * `useMoney()` returns a formatter that renders `KES ••••••` whenever the user
 * has hidden their balances (or the preference hasn't hydrated yet). Screens
 * that show the member's *own* figures should format through this hook so the
 * toggle covers every amount, not just the headline balance.
 */

import { useSyncExternalStore } from 'react'
import { activeCurrency, currencyCode, onCurrencyChange } from '@saccosphere/config'
import { usePreferencesStore } from '../store/usePreferencesStore'

export const MONEY_MASK = '••••••'

export function formatMoney(value?: number | null): string {
  const { code, minorUnits } = activeCurrency()
  return `${code} ${Number(value ?? 0).toLocaleString('en-KE', { maximumFractionDigits: Math.max(minorUnits, code === 'KES' ? 3 : 0) })}`
}

export function maskedMoney(): string {
  return `${currencyCode()} ${MONEY_MASK}`
}

/** The active currency code; re-renders the caller when it changes. */
export function useCurrencyCode(): string {
  return useSyncExternalStore(onCurrencyChange, currencyCode, currencyCode)
}

/** Subscribe to the hide-balance preference. */
export function useBalanceHidden(): boolean {
  return usePreferencesStore((s) => s.balanceHidden || !s._hydrated)
}

/** A KES formatter that respects the hide-balance preference. */
export function useMoney(): (value?: number | null) => string {
  const hidden = useBalanceHidden()
  useCurrencyCode()
  return (value) => (hidden ? maskedMoney() : value == null ? '—' : formatMoney(value))
}

/** Percentage of a loan repaid so far, clamped to [0, 100]. Guards against
 * amountRequested being 0/undefined, which would otherwise divide by zero. */
export function getLoanProgress(amountRequested?: number, balanceRemaining?: number): number {
  if (!amountRequested || amountRequested <= 0) return 0
  const repaid = amountRequested - Number(balanceRemaining ?? 0)
  return Math.max(0, Math.min(100, Math.round((repaid / amountRequested) * 100)))
}
