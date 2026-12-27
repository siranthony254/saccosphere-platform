import { useEffect, useState } from 'react'

/**
 * Rolls a figure up from zero when it first shows. Skipped for people who ask
 * their device for less motion. Show the real value to screen readers
 * alongside it (for example with aria-label) so they never hear the rolling.
 */
export function useCountUp(target: number, ms = 900) {
  const [shown, setShown] = useState(target)
  useEffect(() => {
    if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(target)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      setShown(target * (1 - Math.pow(1 - t, 3)))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, ms])
  return shown
}
