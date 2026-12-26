import { useCallback, useEffect, useState } from 'react'

/** What one person pinned and opens most, kept in this browser only.
 *  `scope` names the portal and the person, so two staff sharing a
 *  computer keep their own shortcuts. Nothing here is sent to the server. */
type Memory = { pins: string[]; visits: Record<string, number>; open: string[]; guideDone: boolean }

const EMPTY: Memory = { pins: [], visits: {}, open: [], guideDone: false }

function read(key: string): Memory {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(key)
    if (!raw) return EMPTY
    const value = JSON.parse(raw) as Partial<Memory>
    return {
      pins: Array.isArray(value.pins) ? value.pins.filter(p => typeof p === 'string') : [],
      visits: value.visits && typeof value.visits === 'object' ? value.visits : {},
      open: Array.isArray(value.open) ? value.open.filter(p => typeof p === 'string') : [],
      guideDone: value.guideDone === true,
    }
  } catch {
    return EMPTY
  }
}

export function useNavMemory(scope: string) {
  const key = 'saccosphere.nav.' + scope
  const [memory, setMemory] = useState<Memory>(() => read(key))
  useEffect(() => { setMemory(read(key)) }, [key])

  const update = useCallback((change: (current: Memory) => Memory) => {
    setMemory(current => {
      const next = change(current)
      try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* private mode: keep it for this visit */ }
      return next
    })
  }, [key])

  return {
    pins: memory.pins,
    openGroups: memory.open,
    guideDone: memory.guideDone,
    isPinned: (path: string) => memory.pins.includes(path),
    togglePin: (path: string) => update(m => ({
      ...m, pins: m.pins.includes(path) ? m.pins.filter(p => p !== path) : [...m.pins, path].slice(-8),
    })),
    toggleGroup: (id: string) => update(m => ({
      ...m, open: m.open.includes(id) ? m.open.filter(g => g !== id) : [...m.open, id],
    })),
    recordVisit: useCallback((path: string) => update(m => ({
      ...m, visits: { ...m.visits, [path]: (m.visits[path] ?? 0) + 1 },
    })), [update]),
    /** Most opened pages, most first, leaving out the pinned ones. */
    frequent: (limit: number) => Object.entries(memory.visits)
      .filter(([path]) => !memory.pins.includes(path))
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([path]) => path),
    finishGuide: () => update(m => ({ ...m, guideDone: true })),
  }
}

export type NavMemory = ReturnType<typeof useNavMemory>
