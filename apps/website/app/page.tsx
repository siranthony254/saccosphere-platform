import Image from 'next/image'
import { MemberAppShowcase } from '@/components/demo/Previews'
import { Insights } from '@/components/demo/Insights'
import { Explorer } from '@/components/demo/Explorer'
import Link from 'next/link'
import { Hero } from '@/components/Hero'
import { CTABand } from '@/components/CTABand'
import { SectionLabel } from '@/components/SectionLabel'
import { ComingSoon } from '@/components/ComingSoon'
import { isLive, type Release } from '@/lib/releases'
import { IconPortfolio, IconBuilding, IconScale, IconArrowRight, IconSparkle } from '@/components/icons'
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

const AI_FEATURES: { tag: string; title: string; body: string; releases: Release[] }[] = [
  {
    tag: 'For members · Free',
    title: 'An assistant in every pocket',
    body: 'Members ask about their savings, loans and dividends in plain words and get an answer from their own records, any time of day.',
    releases: [],
  },
  {
    tag: 'Admin dashboards · Add-on',
    title: 'Reports explained, documents read',
    body: 'On your admin dashboard, AI helps your team read documents and explains reports in plain language. It shows where each answer came from, and a person approves every change.',
    releases: ['adminAi'],
  },
  {
    tag: 'Admin dashboards · Add-on',
    title: 'Early warnings and forecasts',
    body: 'Spot members likely to fall behind, see which loans carry the most risk, and forecast how much cash you will have.',
    releases: ['portfolioIntelligence', 'riskIntelligence', 'treasuryIntelligence'],
  },
]

export default function HomePage() {
  return (
    <main>
      <Hero />
      <Explorer />
      <MemberAppShowcase />

      {/* Three doors */}
      <section className="scroll-mt-20 border-b border-rule py-16">
        <div className="mx-auto max-w-wide px-6 sm:px-10">
          <SectionLabel>Start here</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.4rem]">
            Who SaccoSphere is for
          </h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-3">
            {DOORS.map((d) => (
              <Link
                key={d.title}
                href={d.href}
                className="card-lift group rounded-card border border-rule bg-white p-7 hover:border-violet/40"
              >
                {d.href==='/for-saccos'||d.href==='/for-members' ? (
                  <Image width={1536} height={1024} sizes="(min-width: 768px) 310px, 84vw" alt=""
                    className="mb-5 aspect-[3/2] w-full rounded-lg object-cover"
                    src={d.href==='/for-saccos'?'/officer.png':'/member.png'}/>
                ) : <div className="mb-5 grid aspect-[3/2] place-items-center rounded-lg bg-indigo text-violet-light">
                  <d.icon className="h-16 w-16"/>
                </div>}
                <div className="mb-2 text-[16px] font-semibold text-ink">{d.title}</div>
                <p className="mb-5 text-[13px] leading-relaxed text-ink-soft">{d.body}</p>
                <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-violet">
                  {d.cta}
                  <IconArrowRight className="arrow-nudge h-3 w-3" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* AI — the main differentiator */}
      <section className="texture texture-lines relative overflow-hidden border-b border-white/5 bg-navy py-20">
        <div className="glow -right-20 -top-10 h-[320px] w-[420px] bg-violet/30" />
        <div className="relative z-10 mx-auto max-w-wide px-6 sm:px-10">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-accent">
            <IconSparkle className="h-4 w-4" />
            SaccoSphere AI
          </div>
          <h2 className="mt-4 max-w-2xl font-serif text-[2.2rem] leading-tight text-white sm:text-[2.8rem]">
            The <em className="italic text-violet-light">AI-powered</em> platform for SACCOs
          </h2>
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/60">
            {AI_FEATURES.every((f) => f.releases.every(isLive))
              ? 'Older SACCO systems record what happened. SaccoSphere uses AI to help you understand it, answer your members, and act before small problems become bad loans.'
              : 'Older SACCO systems record what happened. SaccoSphere already uses AI to answer your members, and we are adding AI that helps you understand your numbers and act early.'}
          </p>
          <Insights />
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {AI_FEATURES.map((f) => (
              <div key={f.title} className="rounded-card border border-white/10 bg-white/[0.04] p-6">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-violet-light">{f.tag}</div>
                <div className="text-[16px] font-semibold text-white">{f.title}</div>
                <p className="mt-2 text-[13.5px] leading-relaxed text-white/75">{f.body}</p>
                {!f.releases.every(isLive) && (
                  <div className="mt-4">
                    <ComingSoon dark />
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="mt-6 max-w-2xl text-[13px] leading-relaxed text-muted">
            The members&rsquo; assistant is free. AI on admin dashboards {isLive('adminAi') ? 'is' : 'will be'} an optional add-on for SACCOs.
            Coming later: optional AI plans for members who want deeper analysis of their money.
          </p>
          <Link
            href="/platform#intelligence"
            className="mt-8 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-accent"
          >
            See what the AI does
            <IconArrowRight className="arrow-nudge h-3 w-3" />
          </Link>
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
                <IconArrowRight className="arrow-nudge h-3 w-3" />
              </Link>
            </div>
            <div className="rounded-card border border-rule bg-white p-7">
              <div className="mb-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft/60">
                On one shared platform
              </div>
              <ul className="space-y-3 text-[13.5px] text-ink-soft">
                <li className="flex gap-2.5"><span className="text-violet">&bull;</span> See what a borrower owes at other SACCOs before approving</li>
                <li className="flex gap-2.5"><span className="text-violet">&bull;</span> Find guarantors from any SACCO on the platform</li>
                <li className="flex gap-2.5"><span className="text-violet">&bull;</span> A credit record that rewards members who save and repay well</li>
                <li className="flex gap-2.5"><span className="text-violet">&bull;</span> Every SACCO a member belongs to, in one app</li>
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
            <IconArrowRight className="arrow-nudge h-3 w-3" />
          </Link>
        </div>
      </section>

      <CTABand
        id="demo"
        title={<>Bring your SACCO, or find yours, <em className="italic text-violet-light">on the network</em></>}
        body="Whether you run a SACCO or belong to one, getting started takes one conversation."
        buttons={[
          { label: 'Request a demo', href: '/for-saccos#demo' },
          { label: 'Try the sample SACCO', href: '/demo', variant: 'secondary' },
        ]}
      />
    </main>
  )
}
