import { Overview } from './demo/Overview'
import Link from 'next/link'
import { isLive } from '@/lib/releases'
import { HeroFacts } from './HeroFacts'
import { IconSparkle } from './icons'

export function Hero() {
  return (
    <section id="top" className="texture relative overflow-hidden bg-navy pb-12 pt-28 sm:pt-32">
      <div className="glow -left-20 -top-16 h-[420px] w-[560px] bg-violet/40" />
      <div className="glow -right-16 top-10 h-[300px] w-[380px] bg-indigo/80" />
      <div className="glow right-[28%] bottom-0 h-[220px] w-[300px] bg-violet/20" />

      <div className="relative z-10 mx-auto max-w-[1240px] px-5 sm:px-10">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1fr] lg:gap-14">
        <div>
        <div className="fade-up mb-7 inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-accent">
          <IconSparkle className="h-3.5 w-3.5" />
          AI-powered platform for SACCOs
        </div>

        <h1 className="fade-up [animation-delay:80ms] text-balance font-serif text-[2.6rem] leading-[1.05] text-white sm:text-[3.6rem] lg:text-[clamp(3rem,5vw,4.25rem)]">
          Run your SACCO on <em className="italic text-violet-light">one simple platform</em>
        </h1>

        <p className="fade-up [animation-delay:160ms] mt-6 max-w-xl text-[17px] leading-relaxed text-white/75 sm:text-[18px]">
          {isLive('adminAi') && isLive('riskIntelligence')
            ? 'Members, savings, loans, accounts and reports in one place, with AI that explains your numbers and warns you early, plus an app your members will actually use.'
            : 'Manage savings, review loans and reconcile accounts in one place. Members can follow every transaction from their phones.'}
        </p>

        <div className="fade-up [animation-delay:240ms] mt-9 flex flex-wrap gap-3">
          <Link
            href="#explore"
            className="rounded-lg bg-violet px-6 py-3.5 text-[14px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            Explore the platform ↓
          </Link>
          <Link
            href="/for-members#member-tour"
            className="rounded-lg border border-white/15 bg-white/5 px-6 py-3.5 text-[14px] font-medium text-white/80 transition-colors hover:bg-white/10"
          >
            See the member app
          </Link>
        </div>

        </div>
        <div className="min-w-0 rounded-[22px] bg-white/10 p-1.5 ring-1 ring-white/20">
          <Overview />
        </div>
        </div>
        <div className="fade-up [animation-delay:320ms]">
          <HeroFacts />
        </div>
      </div>
    </section>
  )
}
