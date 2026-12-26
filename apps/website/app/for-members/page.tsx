import { MemberTour } from '@/components/demo/MemberTour'
import { MemberAppShowcase } from '@/components/demo/Previews'
import type { Metadata } from 'next'
import { PageHero } from '@/components/PageHero'
import { SectionLabel } from '@/components/SectionLabel'
import { CTABand } from '@/components/CTABand'
import { SaccoDirectory } from '@/components/SaccoDirectory'
import {
  IconPortfolio,
  IconSend,
  IconUsers,
  IconFile,
  IconBell,
  IconSparkle,
} from '@/components/icons'
import { MEMBER_FAQ, MEMBER_APP_URL } from '@/lib/constants'

export const metadata: Metadata = {
  title: 'For Members',
  description: 'One account for every SACCO you belong to. Find your SACCO on the network.',
}

const CAPABILITIES = [
  { icon: IconPortfolio, title: 'All your SACCOs in one place', body: 'Your savings, loans and dividends from every SACCO you belong to, on one screen.' },
  { icon: IconSend, title: 'Save from your phone', body: 'Pay in from M-Pesa with one prompt on your phone, or use your SACCO’s Paybill from the M-Pesa menu.' },
  { icon: IconUsers, title: 'Borrow and guarantee', body: 'Apply for a loan, ask people to guarantee you, or answer a guarantor request, confirmed with a code sent to your phone.' },
  { icon: IconFile, title: 'Statements any time', body: 'Download your statement whenever you need it. No trip to the office.' },
  { icon: IconSparkle, title: 'A free AI assistant', body: 'Ask about your savings, loans or dividends in plain words and get an answer straight away, at no cost to you. Optional AI plans for deeper analysis are coming later.' },
  { icon: IconBell, title: 'Never miss anything', body: 'Alerts when a loan is decided, someone asks you to guarantee them, or something needs your reply.' },
]

export default function ForMembersPage() {
  return (
    <main>
      <PageHero photo="member"
        eyebrow="For members"
        title="One account for every SACCO you belong to"
        subtitle="Open the member app, or search the network below to find your SACCO."
      />
      <MemberTour />
      <MemberAppShowcase title="SACCOs, credit unions, cooperatives and microfinance in one app" />

      <section className="border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>What you can do</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.4rem]">
            Things you used to visit the office for
          </h2>
          <div
            className="mt-10 grid gap-4"
            style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}
          >
            {CAPABILITIES.map((c) => (
              <div key={c.title} className="rounded-card border border-rule bg-white p-6">
                <c.icon className="mb-4 h-6 w-6 text-violet" />
                <div className="mb-2 text-[13.5px] font-semibold text-ink">{c.title}</div>
                <p className="text-[12.5px] leading-relaxed text-ink-soft">{c.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-wrap gap-3">
            <a
              href={MEMBER_APP_URL}
              className="rounded-lg bg-navy px-6 py-3.5 text-[14px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              Open the member app
            </a>
            <a
              href="#directory"
              className="rounded-lg border border-rule bg-white px-6 py-3.5 text-[14px] font-medium text-ink transition-colors hover:bg-surface"
            >
              Find your SACCO
            </a>
          </div>
        </div>
      </section>

      <SaccoDirectory />

      <section className="border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Questions members ask first</SectionLabel>
          <div className="mt-8 divide-y divide-rule">
            {MEMBER_FAQ.map((item) => (
              <div key={item.q} className="py-5">
                <div className="mb-2 text-[14.5px] font-semibold text-ink">{item.q}</div>
                <p className="text-[13.5px] leading-relaxed text-ink-soft">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <CTABand
        title={<>Your SACCO life, <em className="italic text-violet-light">in one place</em></>}
        body="Search the network above, then open the member app to join or sign in."
        buttons={[
          { label: 'Search the network', href: '#directory' },
          { label: 'For SACCOs', href: '/for-saccos', variant: 'secondary' },
        ]}
      />
    </main>
  )
}
