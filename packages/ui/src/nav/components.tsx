import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Icon } from '../Icon'
import type { NavMemory } from './memory'
import { searchItems, sectionOf, type NavItem, type NavSection } from './model'

/** Colours of each portal: the SACCO admin is mint, the super admin indigo. */
const TONES = {
  mint: { active: 'text-mint-400 bg-mint-700/30 font-medium', chip: 'border-mint-700/40 text-mint-700', ring: 'focus:ring-mint-600' },
  indigo: { active: 'text-indigo-300 bg-indigo-500/20 font-medium', chip: 'border-indigo-400/50 text-indigo-700', ring: 'focus:ring-indigo-500' },
} as const
export type NavTone = keyof typeof TONES

type Go = (path: string) => void

function PageLink({ path, onNavigate, className, title, children, label, current = false }: {
  path: string; onNavigate: Go; className: string; title?: string; label?: string; children: ReactNode; current?: boolean
}) {
  const click = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    onNavigate(path)
  }
  return <a href={path} onClick={click} className={className} title={title} aria-label={label}
    aria-current={current ? 'page' : undefined}>{children}</a>
}

/** The sidebar: areas that open and close, each with only the pages this
 *  person may open. The area holding the current page is always open. */
// The current page: a lit pill in the theme colour with a small glowing bar at
// its left edge. It follows the theme picked in Settings, like the buttons do.
const NAV_ACTIVE = 'text-white font-medium bg-[rgb(var(--accent-500)/0.22)] shadow-[inset_0_0_0_1px_rgb(var(--accent-400)/0.25)] ' +
  'before:absolute before:left-0 before:top-1/2 before:h-4 before:w-[3px] before:-translate-y-1/2 before:rounded-full ' +
  'before:bg-[rgb(var(--accent-400))] before:shadow-[0_0_8px_rgb(var(--accent-400))]'

export function GroupedNav({ sections, pathname, collapsed = false, memory, onNavigate, areaPath }: {
  sections: NavSection[]; pathname: string; collapsed?: boolean; /** Kept for callers; the current page now follows the theme colour. */ tone: NavTone; memory: NavMemory
  onNavigate: Go; areaPath?: (id: string) => string
}) {
  const { item: current, section: here } = sectionOf(sections, pathname)
  const row = (item: NavItem) => {
    const active = item === current
    return (
      <PageLink key={item.path} path={item.path} onNavigate={onNavigate} title={item.description}
        label={`${item.label}: ${item.description}`} current={active}
        className={`relative flex items-center gap-2 py-[6px] px-2.5 mx-1.5 rounded-lg no-underline text-[13px] transition-[background-color,color,transform] duration-200 motion-reduce:transition-none ${
          active ? NAV_ACTIVE : 'text-white/50 hover:bg-white/5 hover:text-white/80 hover:translate-x-0.5 motion-reduce:hover:translate-x-0 font-normal'}`}>
        <Icon name={item.icon} size={16} className="shrink-0" />
        {!collapsed && <>
          <span className="flex-1">{item.label}</span>
          {item.live && <span className="flex items-center gap-1 text-[9px] text-mint-400"><span className="h-1.5 w-1.5 rounded-full bg-mint-400" />Live</span>}
          {item.badge && <span className="rounded-full bg-red-600 px-1.5 py-px text-[9px] font-bold text-white">{item.badge}</span>}
        </>}
      </PageLink>
    )
  }
  if (collapsed) return <>{sections.flatMap(section => section.items.map(row))}</>
  // One area with a few pages needs no drop-down.
  if (sections.length === 1 && sections[0].items.length <= 6) return <>{sections[0].items.map(row)}</>
  return (
    <>
      {sections.map(section => {
        const open = section === here || memory.openGroups.includes(section.id)
        const count = section.items.reduce((sum, item) => sum + (Number(item.badge) || 0), 0)
        return (
          <div key={section.id} className="mb-0.5">
            <button type="button" aria-expanded={open} onClick={() => memory.toggleGroup(section.id)}
              className="mx-1.5 flex w-[calc(100%-12px)] items-center gap-2 rounded-md px-2.5 py-[7px] text-left text-[12px] font-semibold uppercase tracking-[0.06em] text-white/70 hover:bg-white/5">
              <Icon name={section.icon} size={15} className="shrink-0 text-white/45" />
              <span className="flex-1">{section.label}</span>
              {!open && count > 0 && <span className="rounded-full bg-red-600 px-1.5 py-px text-[9px] font-bold text-white">{count}</span>}
              <Icon name="chevron-right" size={13} className={`shrink-0 text-white/40 transition-transform ${open ? 'rotate-90' : ''}`} />
            </button>
            {open && <div className="mb-1.5 mt-0.5 border-l border-white/10 pl-1.5 ml-3">
              {section.items.map(row)}
              {areaPath && section.items.length > 2 && (
                <PageLink path={areaPath(section.id)} onNavigate={onNavigate}
                  className="mx-1.5 block rounded-md px-2.5 py-1 text-[11px] text-white/40 no-underline hover:text-white/70">
                  What is in {section.label}?
                </PageLink>
              )}
            </div>}
          </div>
        )
      })}
    </>
  )
}

/** The bar above every page: where you are, your shortcuts and search. */
export function NavTopBar({ sections, pathname, memory, onNavigate, onSearch, tone }: {
  sections: NavSection[]; pathname: string; memory: NavMemory; onNavigate: Go; onSearch: () => void; tone: NavTone
}) {
  const items = sections.flatMap(section => section.items)
  const { item, section } = sectionOf(sections, pathname)
  const byPath = new Map(items.map(entry => [entry.path, entry]))
  const pinned = memory.pins.flatMap(path => byPath.get(path) ?? [])
  const frequent = memory.frequent(8).flatMap(path => byPath.get(path) ?? []).slice(0, Math.max(0, 5 - pinned.length))
  const colours = TONES[tone]
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-rule bg-white/70 px-5 py-2 text-[13px] backdrop-blur">
      <nav aria-label="You are here" className="flex min-w-0 items-center gap-1.5 text-ink-soft">
        {section && <span className="truncate">{section.label}</span>}
        {section && item && <Icon name="chevron-right" size={12} className="shrink-0" />}
        {item && <strong className="truncate text-ink">{item.label}</strong>}
        {item && <button type="button" onClick={() => memory.togglePin(item.path)}
          aria-pressed={memory.isPinned(item.path)} title={memory.isPinned(item.path) ? 'Remove from shortcuts' : 'Add to shortcuts'}
          className="ml-1 rounded px-1 text-[15px] leading-none text-amber-500 hover:bg-amber-50">{memory.isPinned(item.path) ? '★' : '☆'}</button>}
      </nav>
      <div className="ml-auto flex flex-wrap items-center gap-1.5" aria-label="Shortcuts">
        {[...pinned, ...frequent].map(entry => (
          <PageLink key={entry.path} path={entry.path} onNavigate={onNavigate} title={entry.description}
            className={`rounded-full border bg-white px-2.5 py-1 text-[12px] no-underline hover:bg-surface ${
              memory.isPinned(entry.path) ? colours.chip : 'border-rule text-ink-soft'}`}>
            {entry.label}
          </PageLink>
        ))}
        <button type="button" onClick={onSearch}
          className="flex items-center gap-2 rounded-full border border-rule bg-white px-3 py-1 text-[12px] text-ink-soft hover:bg-surface">
          <Icon name="search" size={13} />Find a page<kbd className="rounded bg-surface px-1 text-[10px]">Ctrl K</kbd>
        </button>
      </div>
    </div>
  )
}

/** Search every page this person may open, by name or by what it does. */
export function CommandPalette({ open, onClose, sections, memory, onNavigate }: {
  open: boolean; onClose: () => void; sections: NavSection[]; memory: NavMemory; onNavigate: Go
}) {
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const results = useMemo(() => searchItems(sections, query).slice(0, 12), [sections, query])
  useEffect(() => { if (open) { setQuery(''); setIndex(0); setTimeout(() => input.current?.focus(), 0) } }, [open])
  useEffect(() => { setIndex(0) }, [query])
  if (!open) return null
  const go = (path: string) => { onClose(); onNavigate(path) }
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-navy-950/40 p-4 pt-[12vh]" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Find a page" onClick={e => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-xl border border-rule bg-white shadow-2xl">
        <input ref={input} value={query} onChange={e => setQuery(e.target.value)} placeholder="Type a page or a task, e.g. loans, salaries, KYC"
          aria-label="Search pages" className="w-full border-b border-rule px-4 py-3 text-[14px] outline-none"
          onKeyDown={e => {
            if (e.key === 'Escape') onClose()
            if (e.key === 'ArrowDown') { e.preventDefault(); setIndex(i => Math.min(i + 1, results.length - 1)) }
            if (e.key === 'ArrowUp') { e.preventDefault(); setIndex(i => Math.max(i - 1, 0)) }
            if (e.key === 'Enter' && results[index]) go(results[index].item.path)
          }} />
        <ul className="max-h-[50vh] overflow-y-auto py-1" role="listbox" aria-label="Pages">
          {!results.length && <li className="px-4 py-6 text-center text-[13px] text-ink-soft">No page matches. Try another word.</li>}
          {results.map(({ item, section }, i) => (
            <li key={item.path} role="option" aria-selected={i === index}
              className={`flex cursor-pointer items-center gap-3 px-4 py-2 ${i === index ? 'bg-surface' : ''}`}
              onMouseEnter={() => setIndex(i)} onClick={() => go(item.path)}>
              <Icon name={item.icon} size={16} className="shrink-0 text-ink-soft" />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium text-ink">{item.label} <span className="font-normal text-ink-soft">· {section.label}</span></span>
                <span className="block truncate text-[12px] text-ink-soft">{item.description}</span>
              </span>
              <button type="button" onClick={e => { e.stopPropagation(); memory.togglePin(item.path) }}
                aria-label={memory.isPinned(item.path) ? `Remove ${item.label} from shortcuts` : `Add ${item.label} to shortcuts`}
                className="text-[15px] text-amber-500">{memory.isPinned(item.path) ? '★' : '☆'}</button>
            </li>
          ))}
        </ul>
        <p className="border-t border-rule px-4 py-2 text-[11px] text-ink-soft">↑ ↓ to move · Enter to open · ☆ adds a page to your shortcuts</p>
      </div>
    </div>
  )
}

/** Opens the search with Ctrl+K (⌘K on a Mac). */
export function usePaletteShortcut(open: () => void) {
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); open() }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open])
}

/** Shortcuts to the pages people usually need next from this one. */
export function RelatedLinks({ items, onNavigate }: { items: NavItem[]; onNavigate: Go }) {
  if (!items.length) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5 px-5 pt-3 text-[12px]" aria-label="Related pages">
      <span className="text-ink-soft">Related:</span>
      {items.map(item => (
        <PageLink key={item.path} path={item.path} onNavigate={onNavigate} title={item.description}
          className="flex items-center gap-1 rounded-full border border-rule bg-white px-2.5 py-0.5 text-ink no-underline hover:bg-surface">
          <Icon name={item.icon} size={12} />{item.label}
        </PageLink>
      ))}
    </div>
  )
}

/** "What is in this area?": each page this person may open, and what it is for. */
export function AreaOverview({ section, onNavigate }: { section?: NavSection; onNavigate: Go }) {
  if (!section) return <p role="alert" className="p-5">This area is not part of your role.</p>
  return (
    <div className="mx-auto max-w-5xl p-6">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface"><Icon name={section.icon} size={20} /></span>
        <div><h1 className="text-xl font-semibold text-ink">{section.label}</h1><p className="text-[13px] text-ink-soft">{section.description}</p></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {section.items.map(item => (
          <PageLink key={item.path} path={item.path} onNavigate={onNavigate}
            className="flex gap-3 rounded-xl border border-rule bg-white p-4 no-underline hover:shadow-sm">
            <Icon name={item.icon} size={18} className="mt-0.5 shrink-0 text-ink-soft" />
            <span><span className="block text-[14px] font-medium text-ink">{item.label}</span>
              <span className="mt-1 block text-[12px] leading-snug text-ink-soft">{item.description}</span></span>
          </PageLink>
        ))}
      </div>
    </div>
  )
}

/** Shown once to someone new: the areas their role opens, and how to find things. */
export function FirstVisitGuide({ sections, memory, onNavigate, areaPath, portal }: {
  sections: NavSection[]; memory: NavMemory; onNavigate: Go; areaPath: (id: string) => string; portal: string
}) {
  if (memory.guideDone || !sections.length) return null
  return (
    <section aria-label="Getting started" className="mx-5 mt-4 rounded-xl border border-rule bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <h2 className="text-[15px] font-semibold text-ink">Welcome to the {portal}</h2>
          <p className="mt-1 text-[13px] text-ink-soft">
            Your role opens the areas below. Each area in the menu on the left opens to show its pages. Press
            Ctrl K to find any page by name, and ☆ beside a page title to keep it in your shortcuts at the top.
          </p>
        </div>
        <button type="button" onClick={memory.finishGuide} className="rounded-md border border-rule px-3 py-1 text-[12px] hover:bg-surface">Got it</button>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {sections.map(section => (
          <PageLink key={section.id} path={areaPath(section.id)} onNavigate={onNavigate}
            className="rounded-lg border border-rule p-3 no-underline hover:bg-surface">
            <span className="flex items-center gap-2 text-[13px] font-medium text-ink"><Icon name={section.icon} size={15} />{section.label}
              <span className="text-[11px] font-normal text-ink-soft">({section.items.length})</span></span>
            <span className="mt-1 block text-[12px] leading-snug text-ink-soft">{section.description}</span>
          </PageLink>
        ))}
      </div>
    </section>
  )
}

