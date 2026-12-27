import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'

export interface PillTab<K extends string> {
  key: K
  label: string
}

/**
 * Tabs drawn as a rounded track with a highlight that slides to the chosen
 * tab (in the theme colour). Arrow keys move between tabs, Home and End jump
 * to the ends, as screen-reader users expect of tabs. The slide is instant
 * for people who ask their device for less motion.
 */
export function PillTabs<K extends string>({ tabs, value, onChange, label, size = 'md' }: {
  tabs: PillTab<K>[]
  value: K
  onChange: (key: K) => void
  /** What the tabs choose between, read out by screen readers. */
  label: string
  size?: 'sm' | 'md'
}) {
  const track = useRef<HTMLDivElement>(null)
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({})
  const [box, setBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null)

  useLayoutEffect(() => {
    const place = () => {
      const el = buttons.current[value]
      setBox(el ? { left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight } : null)
    }
    place()
    if (typeof ResizeObserver === 'undefined' || !track.current) return
    const watch = new ResizeObserver(place)
    watch.observe(track.current)
    return () => watch.disconnect()
  }, [value, tabs.length])

  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = tabs.length - 1
    const next = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? (index === last ? 0 : index + 1)
      : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? (index === 0 ? last : index - 1)
      : event.key === 'Home' ? 0 : event.key === 'End' ? last : -1
    if (next < 0) return
    event.preventDefault()
    onChange(tabs[next].key)
    buttons.current[tabs[next].key]?.focus()
  }

  const pad = size === 'sm' ? 'px-3 py-1 text-xs' : 'px-3.5 py-1.5 text-sm'
  return (
    <div ref={track} role="tablist" aria-label={label}
      className="pill-tabs relative inline-flex w-fit max-w-full justify-self-start flex-wrap gap-1 rounded-2xl border border-[#e5ede9] bg-white/70 p-1 backdrop-blur">
      {box && <span aria-hidden className="pointer-events-none absolute rounded-xl shadow-sm transition-all duration-300 ease-out motion-reduce:transition-none"
        style={{ ...box, background: 'linear-gradient(135deg, rgb(var(--accent-500)), rgb(var(--accent-700)))' }} />}
      {tabs.map((tab, index) => {
        const on = tab.key === value
        return (
          <button key={tab.key} type="button" role="tab" aria-selected={on} tabIndex={on ? 0 : -1}
            ref={el => { buttons.current[tab.key] = el }}
            onClick={() => onChange(tab.key)} onKeyDown={event => move(event, index)}
            className={`relative z-10 rounded-xl font-medium transition-colors duration-200 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--accent-500))] ${pad} ${
              on ? 'text-white' : 'text-ink-muted hover:text-ink'}`}>
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}
