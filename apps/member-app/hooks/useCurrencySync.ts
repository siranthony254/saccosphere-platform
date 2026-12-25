import { useEffect } from 'react'
import { usePathname } from 'expo-router'
import { useQueries } from '@tanstack/react-query'
import { setActiveCurrency } from '@saccosphere/config'
import { api } from '@saccosphere/api-client'
import { useMemberships } from './useMembership'
import { getActiveMemberships } from '../lib/membership'

/**
 * Keeps the shared money formatter on the right currency (F-22):
 * - on a /sacco/<slug> screen, that SACCO's country currency;
 * - elsewhere, the currency all the member's SACCOs share;
 * - KES when they do not share one, or before anything has loaded.
 * Reads the same cached capabilities queries the feature checks use.
 */
export function useCurrencySync() {
  const pathname = usePathname()
  const active = getActiveMemberships(useMemberships().data)
  const caps = useQueries({ queries: active.map(m => ({
    queryKey: ['capabilities', m.sacco_id],
    queryFn: () => api.auth.getCapabilities(m.sacco_id),
    staleTime: 60_000,
  })) })
  const slug = /\/sacco\/([^/]+)/.exec(pathname ?? '')?.[1]
  const countries = caps.map(q => q.data?.country ?? null)
  const index = slug ? active.findIndex(m => m.sacco_slug === slug) : -1
  let chosen = index >= 0 ? countries[index] : null
  if (index < 0) {
    const codes = new Set(countries.filter(Boolean).map(c => c!.currency_code))
    chosen = codes.size === 1 ? countries.find(Boolean) ?? null : null
  }
  const code = chosen?.currency_code
  const units = chosen?.currency_minor_units
  useEffect(() => {
    setActiveCurrency(code ? { currency_code: code, currency_minor_units: units } : null)
  }, [code, units])
}
