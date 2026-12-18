import type { Metadata } from 'next'
import { PageHero } from '@/components/PageHero'
import { SectionLabel } from '@/components/SectionLabel'
import { CTABand } from '@/components/CTABand'
import Link from 'next/link'
import { IconTarget, IconMail, IconBriefcase, IconArrowRight } from '@/components/icons'
import { PRICING_PILLARS } from '@/lib/pricing'
import { CONTACT, mailto } from '@/lib/constants'

export const metadata: Metadata = {
  title: 'Company',
  description: 'Our mission, what we offer, careers and how to reach us.',
}

export default function CompanyPage() {
  return (
    <main>
      <PageHero
        eyebrow="Company"
        title="Infrastructure for a sector that was never given any"
        subtitle="SaccoSphere exists because thousands of Kenyan SACCOs still run serious money on spreadsheets and old office software. We are building something better."
      />

      {/* Mission */}
      <section className="border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <div className="grid gap-10 sm:grid-cols-[auto_1fr]">
            <div className="flex h-12 w-12 items-center justify-center rounded-[10px] bg-violet/10">
              <IconTarget className="h-6 w-6 text-violet" />
            </div>
            <div>
              <SectionLabel>Mission</SectionLabel>
              <h2 className="max-w-xl font-serif text-[1.9rem] leading-tight text-ink">
                Give every SACCO the infrastructure only the largest one could otherwise afford
              </h2>
              <p className="mt-4 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
                A SACCO with 400 members and a SACCO with 40,000 members face the same
                regulatory expectations and the same member expectations of a modern bank. Most
                can&rsquo;t build that themselves. SaccoSphere exists so they don&rsquo;t have to — and so
                that a member&rsquo;s cooperative life isn&rsquo;t limited to whichever single institution
                happened to digitise first.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* What we offer */}
      <section className="border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>What we offer</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.2rem]">
            The operating platform for modern SACCOs
          </h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {PRICING_PILLARS.map((p) => (
              <div key={p.n} className="rounded-card border border-rule bg-white p-6">
                <div className="mb-2 text-[15px] font-semibold text-ink">{p.title}</div>
                <p className="text-[13px] leading-relaxed text-ink-soft">{p.body}</p>
              </div>
            ))}
          </div>
          <Link href="/pricing" className="mt-6 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-violet">
            See the pricing schedule
            <IconArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </section>

      {/* Careers */}
      <section id="careers" className="scroll-mt-28 border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Careers</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.2rem]">
            Open roles
          </h2>
          <div className="mt-10 flex items-center justify-between gap-4 rounded-card border border-rule bg-white p-6">
            <div className="flex items-center gap-4">
              <IconBriefcase className="h-6 w-6 text-violet" />
              <div>
                <div className="text-[14px] font-semibold text-ink">Backend engineer — payments & ledger</div>
                <div className="text-[12px] text-ink-soft">Remote (Kenya) · Full-time</div>
              </div>
            </div>
            <a
              href={mailto(CONTACT.email, 'Backend engineer role')}
              className="whitespace-nowrap rounded-lg border border-rule bg-surface px-4 py-2 text-[12.5px] font-semibold text-ink hover:bg-white"
            >
              Apply
            </a>
          </div>
          <p className="mt-4 text-[12.5px] text-ink-soft">
            Don&rsquo;t see a fit but think you should be here anyway? Email us — we read every one.
          </p>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="scroll-mt-28 border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Contact</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.2rem]">
            Talk to us directly
          </h2>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: 'General questions', value: CONTACT.email, href: mailto(CONTACT.email) },
              { label: 'Sales and demos', value: CONTACT.salesEmail, href: mailto(CONTACT.salesEmail, 'Demo request') },
              { label: 'Privacy and data requests', value: CONTACT.privacyEmail, href: mailto(CONTACT.privacyEmail) },
              ...(CONTACT.phone ? [{ label: 'Phone', value: CONTACT.phone, href: `tel:${CONTACT.phone.replace(/\s+/g, '')}` }] : []),
              ...(CONTACT.whatsapp ? [{ label: 'WhatsApp', value: CONTACT.whatsapp, href: `https://wa.me/${CONTACT.whatsapp.replace(/\D/g, '')}` }] : []),
            ].map((c) => (
              <a
                key={c.label}
                href={c.href}
                className="flex items-start gap-3 rounded-card border border-rule bg-white p-5 transition-colors hover:border-violet/40"
              >
                <IconMail className="mt-0.5 h-4 w-4 flex-shrink-0 text-violet" />
                <span>
                  <span className="block text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-soft">{c.label}</span>
                  <span className="mt-1 block break-all text-[14px] font-medium text-ink">{c.value}</span>
                </span>
              </a>
            ))}
          </div>
          <p className="mt-6 text-[13px] text-ink-soft">
            Checking how we keep data safe? See{' '}
            <Link href="/security" className="font-semibold text-violet hover:underline">Security &amp; compliance</Link>.
          </p>
        </div>
      </section>

      <CTABand
        title={<>Still deciding which page you need? <em className="italic text-violet-light">Start here.</em></>}
        body="Running a SACCO, a member of one, or doing diligence — there's a page built for exactly that."
        buttons={[
          { label: 'For SACCOs', href: '/for-saccos' },
          { label: 'For members', href: '/for-members', variant: 'secondary' },
        ]}
      />
    </main>
  )
}
