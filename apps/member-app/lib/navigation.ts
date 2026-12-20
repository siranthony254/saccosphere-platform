import type { Href } from 'expo-router'

export type MainTab = 'index' | 'explore' | 'account' | 'settings'

export const EXPLORE_SECTIONS = ['saccos', 'services', 'financials'] as const
export type ExploreSection = (typeof EXPLORE_SECTIONS)[number]

/** Link to one section of the Explore tab. */
export function exploreHref(section: ExploreSection): Href {
  return { pathname: '/(member)/explore', params: { section } } as Href
}

/** Unknown or missing values open the SACCO list. */
export function toExploreSection(value: string | string[] | undefined): ExploreSection {
  const wanted = Array.isArray(value) ? value[0] : value
  return EXPLORE_SECTIONS.find((section) => section === wanted) ?? 'saccos'
}

const HOME_PAGES = ['', 'activity', 'notifications', 'transaction-detail']
const ACCOUNT_PAGES = ['account', 'personal-info', 'security', 'ussd-pin', 'privacy', 'support', 'report-problem', 'support-requests', 'support-request']

/**
 * The bottom tab a page belongs to, so that tab stays lit on inner pages.
 * Null for the assistant, which opens from every tab.
 */
export function tabForPath(pathname: string): MainTab | null {
  const page = pathname.split('/').filter((part) => part && !part.startsWith('('))[0] ?? ''
  if (page === 'assistant') return null
  if (page === 'settings') return 'settings'
  if (HOME_PAGES.includes(page)) return 'index'
  if (ACCOUNT_PAGES.includes(page)) return 'account'
  return 'explore'
}

/** True only on the four main tabs themselves, not their inner pages. */
export function isMainTabPath(pathname: string): boolean {
  const parts = pathname.split('/').filter((part) => part && !part.startsWith('('))
  return parts.length === 0 || (parts.length === 1 && ['explore', 'account', 'settings'].includes(parts[0]))
}
