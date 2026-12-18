import type { Metadata } from 'next'
import { PageHero } from '@/components/PageHero'
import { SectionLabel } from '@/components/SectionLabel'
import { CTABand } from '@/components/CTABand'
import Link from 'next/link'
import Image from 'next/image'
import { IconTarget, IconMail, IconArrowRight, IconPhoneCall, IconLink } from '@/components/icons'
import { PRICING_PILLARS } from '@/lib/pricing'
import { CONTACT, mailto } from '@/lib/constants'

export const metadata: Metadata = {
  title: 'Company',
  description: 'Our mission, the founders leading SaccoSphere, what we offer and how to reach us.',
}

type Leader = {
  name: string
  role: string
  photo: string
  bio: string
  focus: string[]
  links: { label: string; href: string }[]
  badge?: string
}

const LEADERSHIP: Leader[] = [
  {
    name: 'Sir Anthony',
    role: 'Lead Founder & Chief Executive Officer',
    photo: '/team/sir-anthony.jpg',
    badge: 'Primary representative',
    bio: 'Sets SaccoSphere’s direction and leads product and marketing: what we build, for which SACCOs, and how we bring it to them. Sir Anthony owns product management, scope and company strategy, is the company’s primary representative, and also founded Realwinners Digital.',
    focus: ['Strategy', 'Product management', 'Marketing'],
    links: [
      { label: 'officialsiranthony@gmail.com', href: 'mailto:officialsiranthony@gmail.com' },
      { label: 'siranthony.online', href: 'https://siranthony.online' },
      { label: 'Realwinners Digital', href: 'https://realwinners.co.ke' },
    ],
  },
  {
    name: 'Isaac Yevisa',
    role: 'Co-founder & Chief Operating Officer',
    photo: '/team/isaac-yevisa.jpg',
    bio: 'Runs day-to-day operations: bringing SACCOs on board, supporting them once they are live, and the processes that keep the service dependable. A computer scientist by training, Isaac brings a technical eye to how operations grow.',
    focus: ['Operations', 'SACCO onboarding', 'Computer science'],
    links: [],
  },
  {
    name: 'Reagan Simiyu',
    role: 'Co-founder & Chief Technology Officer',
    photo: '/team/reagan-simiyu.jpg',
    bio: 'Leads engineering and builds the core of the platform: the records, payments and security controls that keep SACCO money and data safe. Reagan is a senior backend developer and a mechanical engineer by training.',
    focus: ['Engineering', 'Backend & security', 'Mechanical engineering'],
    links: [],
  },
]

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

      {/* Leadership */}
      <section id="leadership" className="scroll-mt-28 border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Leadership</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.2rem]">
            The founders building SaccoSphere
          </h2>
          <p className="mt-4 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
            Three founders covering what a SACCO platform needs: a clear product, dependable
            operations, and engineering that keeps money and records safe.
          </p>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {LEADERSHIP.map((p) => (
              <article key={p.name} className="flex flex-col overflow-hidden rounded-card border border-rule bg-white">
                <div className="relative aspect-[4/5] bg-surface">
                  {p.badge && (
                    <span className="absolute left-3 top-3 z-10 rounded-full bg-navy/85 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur">
                      {p.badge}
                    </span>
                  )}
                  <Image
                    src={p.photo}
                    alt={`${p.name}, ${p.role}`}
                    fill
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="font-serif text-[1.35rem] leading-tight text-ink">{p.name}</h3>
                  <div className="mt-1 text-[12.5px] font-semibold text-violet">{p.role}</div>
                  <p className="mt-3 text-[13.5px] leading-relaxed text-ink-soft">{p.bio}</p>
                  <ul className="mt-4 flex flex-wrap gap-1.5">
                    {p.focus.map((f) => (
                      <li key={f} className="rounded-full bg-surface px-2.5 py-1 text-[11.5px] font-medium text-ink-soft">
                        {f}
                      </li>
                    ))}
                  </ul>
                  {p.links.length > 0 && (
                    <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1.5 border-t border-rule pt-4 text-[12.5px]">
                      {p.links.map((l) => (
                        <a
                          key={l.href}
                          href={l.href}
                          {...(l.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                          className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-violet hover:underline"
                        >
                          {l.href.startsWith('mailto:') ? <IconMail className="h-3.5 w-3.5 flex-shrink-0" /> : <IconLink className="h-3.5 w-3.5 flex-shrink-0" />}
                          <span className="break-all">{l.label}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* What we offer */}
      <section className="border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>What we offer</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.2rem]">
            The AI-powered platform for modern SACCOs
          </h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {PRICING_PILLARS.map((p) => (
              <div key={p.n} className="rounded-card border border-rule bg-surface p-6">
                <div className="mb-2 text-[15px] font-semibold text-ink">{p.title}</div>
                <p className="text-[13px] leading-relaxed text-ink-soft">{p.body}</p>
              </div>
            ))}
          </div>
          <Link href="/pricing" className="mt-6 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-violet">
            See the pricing schedule
            <IconArrowRight className="arrow-nudge h-3 w-3" />
          </Link>
        </div>
      </section>

      {/* Credits */}
      <section id="built-by" className="scroll-mt-28 border-b border-rule py-16">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <div className="grid gap-6 rounded-card border border-rule bg-surface p-6 sm:p-8 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <SectionLabel>Built by</SectionLabel>
              <h2 className="font-serif text-[1.6rem] leading-tight text-ink sm:text-[1.8rem]">
                Designed, built and managed by Realwinners Digital
              </h2>
              <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
                The SaccoSphere website, the member app and the SACCO and platform admin dashboards were
                built and are managed by Realwinners Digital, a Kenyan digital studio.
              </p>
            </div>
            <a
              href="https://realwinners.co.ke"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 self-start rounded-full border border-rule bg-white px-4 py-2 text-[13.5px] font-semibold text-violet transition-colors hover:border-violet/40 md:self-center"
            >
              <IconLink className="h-3.5 w-3.5" />
              realwinners.co.ke
            </a>
          </div>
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
              { label: 'Phone', value: CONTACT.phone, href: `tel:${CONTACT.phone.replace(/\s+/g, '')}` },
              ...(CONTACT.whatsapp ? [{ label: 'WhatsApp', value: CONTACT.whatsapp, href: `https://wa.me/${CONTACT.whatsapp.replace(/\D/g, '')}` }] : []),
            ].map((c) => (
              <a
                key={c.label}
                href={c.href}
                className="card-lift flex items-start gap-3 rounded-card border border-rule bg-white p-5 hover:border-violet/40"
              >
                {c.href.startsWith('tel:') ? (
                  <IconPhoneCall className="mt-0.5 h-4 w-4 flex-shrink-0 text-violet" />
                ) : (
                  <IconMail className="mt-0.5 h-4 w-4 flex-shrink-0 text-violet" />
                )}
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
