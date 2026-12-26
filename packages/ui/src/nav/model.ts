import type { IconName } from '../Icon'

/** One page in an admin portal's menu. */
export type NavItem = {
  path: string
  label: string
  icon: IconName
  description: string
  badge?: string | null
  live?: boolean
  /** Extra words people may search with, e.g. "teller till cash" for the cash counter. */
  keywords?: string
}

/** A named area of related pages. Roles still grant single pages: an area
 *  only shows the pages the person may open, and is hidden when none. */
export type NavGroup = {
  id: string
  label: string
  icon: IconName
  description: string
  paths: string[]
}

export type NavSection = NavGroup & { items: NavItem[] }

const OTHER: Omit<NavGroup, 'paths'> = {
  id: 'more', label: 'More', icon: 'clipboard-list', description: 'Other pages you can open.',
}

/** Place each allowed item in its area, in the area's own order. An item no
 *  area names goes under "More", so a new page is never lost from the menu. */
export function groupItems(items: NavItem[], groups: NavGroup[]): NavSection[] {
  const byPath = new Map(items.map(item => [item.path, item]))
  const placed = new Set<string>()
  const sections: NavSection[] = []
  for (const group of groups) {
    const found = group.paths.flatMap(path => {
      const item = byPath.get(path)
      if (!item || placed.has(path)) return []
      placed.add(path)
      return [item]
    })
    if (found.length) sections.push({ ...group, items: found })
  }
  const rest = items.filter(item => !placed.has(item.path))
  if (rest.length) sections.push({ ...OTHER, paths: rest.map(item => item.path), items: rest })
  return sections
}

const clean = (path: string) => path.toLowerCase().replace(/\/+$/, '') || '/'

/** The menu item a page belongs to: the longest item path that starts it. */
export function matchItem(items: NavItem[], pathname: string): NavItem | undefined {
  const here = clean(pathname)
  let best: NavItem | undefined
  for (const item of items) {
    const path = clean(item.path)
    if ((here === path || here.startsWith(path + '/')) && (!best || path.length > clean(best.path).length)) best = item
  }
  return best
}

export function sectionOf(sections: NavSection[], pathname: string): { section?: NavSection; item?: NavItem } {
  const item = matchItem(sections.flatMap(section => section.items), pathname)
  return { item, section: item && sections.find(section => section.items.includes(item)) }
}

/** Search by page name first, then by area, description and keywords. */
export function searchItems(sections: NavSection[], query: string): { item: NavItem; section: NavSection }[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const rows = sections.flatMap(section => section.items.map(item => ({ item, section })))
  if (!words.length) return rows
  return rows
    .map(row => {
      const name = row.item.label.toLowerCase()
      const text = [name, row.section.label, row.item.description, row.item.keywords ?? ''].join(' ').toLowerCase()
      if (!words.every(word => text.includes(word))) return null
      const score = words.filter(word => name.includes(word)).length * 2 + (name.startsWith(words[0]) ? 3 : 0)
      return { row, score }
    })
    .filter((hit): hit is { row: { item: NavItem; section: NavSection }; score: number } => hit !== null)
    .sort((a, b) => b.score - a.score)
    .map(hit => hit.row)
}

/** Shortcuts shown on a page: its related pages the person may open. */
export function relatedItems(related: Record<string, string[]>, items: NavItem[], pathname: string): NavItem[] {
  const item = matchItem(items, pathname)
  if (!item) return []
  const byPath = new Map(items.map(entry => [entry.path, entry]))
  return (related[item.path] ?? []).flatMap(path => byPath.get(path) ?? [])
}
