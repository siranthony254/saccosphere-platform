import type { ReactNode } from 'react'
import { isLive, type Release } from '@/lib/releases'
import { ComingSoon } from './ComingSoon'
import { IconCheck } from './icons'

type IconComponent = (props: { className?: string }) => JSX.Element

/** Plain text, or text tied to a release that may not be live yet. */
export type Feature = string | { text: string; release: Release }

type FeatureSectionProps = {
  id: string
  icon: IconComponent
  eyebrow: string
  title: string
  intro: string
  features: Feature[]
  tone?: 'white' | 'surface'
  /** A sample screen shown beside the text; the list then sits under the intro. */
  preview?: ReactNode
}

// The repeated "capability block" pattern for the Platform and Security
// pages — icon + heading + intro paragraph + a scannable feature list.
// Alternating tone (white/surface) between sections on the same page gives
// visual rhythm without needing a different layout per section.
export function FeatureSection({ id, icon: Icon, eyebrow, title, intro, features, tone = 'white', preview }: FeatureSectionProps) {
  return (
    <section
      id={id}
      className={`scroll-mt-28 border-b border-rule py-16 ${tone === 'surface' ? 'bg-surface' : 'bg-white'}`}
    >
      <div className="mx-auto max-w-page px-6 sm:px-10">
        <div className={`grid gap-10 ${preview ? 'lg:grid-cols-[1fr_1.15fr] lg:items-center' : 'sm:grid-cols-[1fr_1.3fr]'}`}>
          <div>
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-[10px] bg-violet/10">
              <Icon className="h-5 w-5 text-violet" />
            </div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-violet">{eyebrow}</div>
            <h2 className="font-serif text-[1.7rem] leading-tight text-ink">{title}</h2>
            <p className="mt-4 text-[14px] leading-relaxed text-ink-soft">{intro}</p>
          {preview && <List features={features} single />}
          </div>
          {preview ? <div className="min-w-0">{preview}</div> : <List features={features} />}
        </div>
      </div>
    </section>
  )
}

function List({ features, single = false }: { features: Feature[]; single?: boolean }) {
  return (
          <ul className={`grid gap-3 self-start ${single ? 'mt-6 sm:grid-cols-2' : 'sm:grid-cols-2'}`}>
            {features.map((f) => {
              const text = typeof f === 'string' ? f : f.text
              const soon = typeof f !== 'string' && !isLive(f.release)
              return (
                <li key={text} className="flex gap-2.5 rounded-lg border border-rule bg-white p-4 text-[13px] leading-snug text-ink-soft">
                  {!soon && <IconCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-violet" />}
                  <span>
                    {text}
                    {soon && (
                      <span className="mt-2 block">
                        <ComingSoon />
                      </span>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
  )
}
