import Link from 'next/link'
import { Hero } from '@/components/Hero'
import { CTABand } from '@/components/CTABand'
import { SectionLabel } from '@/components/SectionLabel'
import { IconPortfolio, IconBuilding, IconScale, IconArrowRight } from '@/components/icons'
import { PRICING_PILLARS } from '@/lib/pricing'

const DOORS = [
  {
    icon: IconBuilding,
    title: 'Run a SACCO',
    body: 'Members, loans, savings, dividends and SASRA reports, all in one place your whole team can use.',
    href: '/for-saccos',
    cta: 'For SACCOs',
  },
  {
    icon: IconPortfolio,
    title: 'Belong to one',
    body: 'One app for every SACCO you belong to. Save, borrow and get your statement on your phone.',
    href: '/for-members',
    cta: 'For members',
  },
  {
    icon: IconScale,
    title: 'Check we’re safe',
    body: 'How we keep records correct and private, and why we never hold members’ money.',
    href: '/security',
    cta: 'Security & compliance',
  },
]

export default function HomePage() {
  return (
    <main>
      <Hero />

      {/* Three doors */}
      <section className="border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Start here</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.4rem]">
            Who SaccoSphere is for
          </h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-3">
            {DOORS.map((d) => (
              <Link
                key={d.title}
                href={d.href}
                className="group rounded-card border border-rule bg-white p-7 transition-colors hover:border-violet/40"
              >
                <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-[10px] bg-violet/10">
                  <d.icon className="h-5 w-5 text-violet" />
                </div>
                <div className="mb-2 text-[16px] font-semibold text-ink">{d.title}</div>
                <p className="mb-5 text-[13px] leading-relaxed text-ink-soft">{d.body}</p>
                <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-violet">
                  {d.cta}
                  <IconArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Why this exists — teaser into /network */}
      <section className="border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <div className="grid gap-10 sm:grid-cols-[1.2fr_1fr] sm:items-center">
            <div>
              <SectionLabel>Why one shared platform helps</SectionLabel>
              <h2 className="font-serif text-[2rem] leading-tight text-ink sm:text-[2.4rem]">
                One SACCO only sees <em className="italic">its own</em> part of a member&rsquo;s story
              </h2>
              <p className="mt-5 text-[15px] leading-relaxed text-ink-soft">
                Today, a member who is behind on a loan at one SACCO can get a new loan at another the
                same week, because neither SACCO can see the other&rsquo;s records. When both use
                SaccoSphere, the lender can see the whole picture before saying yes. Members&rsquo;
                information is shared only with their recorded consent.
              </p>
              <Link
                href="/network"
                className="mt-6 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-violet"
              >
                How the network works
                <IconArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="rounded-card border border-rule bg-white p-7">
              <div className="mb-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft/60">
                On one shared platform
              </div>
              <ul className="space-y-3 text-[13.5px] text-ink-soft">
                <li className="flex gap-2.5"><span className="text-mint">&bull;</span> See what a borrower owes at other SACCOs before approving</li>
                <li className="flex gap-2.5"><span className="text-mint">&bull;</span> Find guarantors from any SACCO on the platform</li>
                <li className="flex gap-2.5"><span className="text-mint">&bull;</span> A credit record that rewards members who save and repay well</li>
                <li className="flex gap-2.5"><span className="text-mint">&bull;</span> Every SACCO a member belongs to, in one app</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* How SaccoSphere is offered — teaser into /pricing */}
      <section className="border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>One platform, flexible services</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.4rem]">
            Pay for the Core. Add only what you need.
          </h2>
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-ink-soft">
            Every SACCO gets the full operating platform, priced by membership size. Integrations,
            analytics and specialist services are optional and quoted before they are switched on.
          </p>
          <div className="mt-10 grid gap-4 sm:grid-cols-4">
            {PRICING_PILLARS.map((p) => (
              <div key={p.n} className="rounded-card border border-rule bg-white p-6">
                <div className="mb-3 font-serif text-2xl text-violet">{p.n}</div>
                <div className="mb-2 text-[14px] font-semibold text-ink">{p.title}</div>
                <p className="text-[12.5px] leading-relaxed text-ink-soft">{p.body}</p>
              </div>
            ))}
          </div>
          <Link
            href="/pricing"
            className="mt-6 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-violet"
          >
            See pricing
            <IconArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </section>

      <CTABand
        id="demo"
        title={<>Bring your SACCO, or find yours, <em className="italic text-violet-light">on the network</em></>}
        body="Whether you run a SACCO or belong to one, getting started takes one conversation."
        buttons={[
          { label: 'For SACCOs', href: '/for-saccos' },
          { label: 'For members', href: '/for-members', variant: 'secondary' },
        ]}
      />
    </main>
  )
}
