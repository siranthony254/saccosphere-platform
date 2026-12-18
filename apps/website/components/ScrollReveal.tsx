'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

// Fades page sections in as they scroll into view. Runs once per element,
// only for content that starts below the fold (so nothing visible on load
// ever blinks), and not at all when the visitor prefers reduced motion.
// Without JavaScript the page simply renders as normal.
export function ScrollReveal() {
  const pathname = usePathname()

  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const fold = window.innerHeight * 0.92
    const targets: HTMLElement[] = []

    const mark = (el: HTMLElement, i: number) => {
      if (el.getBoundingClientRect().top < fold) return
      el.dataset.reveal = ''
      el.style.setProperty('--reveal-i', String(Math.min(i, 5)))
      targets.push(el)
    }

    document.querySelectorAll<HTMLElement>('main > section:not(:first-child)').forEach((section) => {
      const container = section.querySelector<HTMLElement>(':scope > .mx-auto, :scope > .relative')
      if (!container) return
      Array.from(container.children).forEach((child) => {
        if (!(child instanceof HTMLElement)) return
        // Grids reveal card by card with a short stagger.
        if (child.classList.contains('grid') && child.children.length > 1) {
          Array.from(child.children).forEach((card, i) => {
            if (card instanceof HTMLElement) mark(card, i)
          })
        } else {
          mark(child, 0)
        }
      })
    })

    if (targets.length === 0) return
    document.documentElement.classList.add('reveal-on')

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        })
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.1 },
    )
    targets.forEach((el) => observer.observe(el))

    return () => {
      observer.disconnect()
      targets.forEach((el) => el.classList.add('is-visible'))
    }
  }, [pathname])

  return null
}
