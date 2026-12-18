'use client'

import { useEffect, useRef } from 'react'

// Counts a figure such as "7.39M" or "KSh 1.07T" up from zero, once, when it
// scrolls into view. The server renders the final value, so it reads
// correctly without JavaScript and with reduced motion.
export function CountUp({ value, duration = 1100 }: { value: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = ref.current
    const match = value.match(/^(\D*?)([\d,]*\.?\d+)(.*)$/)
    if (!el || !match) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (!('IntersectionObserver' in window)) return

    const [, prefix, numText, suffix] = match
    const target = Number(numText.replace(/,/g, ''))
    const decimals = numText.includes('.') ? numText.split('.')[1].length : 0
    const grouped = numText.includes(',')
    const format = (n: number) =>
      prefix +
      (grouped
        ? n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
        : n.toFixed(decimals)) +
      suffix

    let frame = 0
    const run = () => {
      const start = performance.now()
      const tick = (now: number) => {
        const t = Math.min((now - start) / duration, 1)
        const eased = 1 - Math.pow(1 - t, 3)
        el.textContent = format(target * eased)
        if (t < 1) frame = requestAnimationFrame(tick)
        else el.textContent = value
      }
      el.textContent = format(0)
      frame = requestAnimationFrame(tick)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect()
          run()
        }
      },
      { threshold: 0.4 },
    )
    observer.observe(el)

    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      el.textContent = value
    }
  }, [value, duration])

  return <span ref={ref}>{value}</span>
}
