import Image from 'next/image'
type PageHeroProps = {
  photo?: 'member' | 'officer'
  eyebrow: string
  title: React.ReactNode
  subtitle?: string
}

// The compact navy hero used on every sub-page — same bookend treatment as
// Home's hero and the closing CTA, scaled down since a sub-page needs to get
// to its content fast, not re-sell the whole company.
export function PageHero({ eyebrow, title, subtitle, photo }: PageHeroProps) {
  return (
    <section className="texture relative overflow-hidden bg-navy pb-16 pt-28 sm:pt-32">
      <div className="glow -left-24 -top-20 h-[280px] w-[380px] bg-violet/30" />
      <div className="glow right-[5%] top-0 h-[180px] w-[240px] bg-indigo/80" />

      <div className={'relative z-10 mx-auto max-w-wide px-6 sm:px-10 '+(photo ? 'grid items-center gap-9 md:grid-cols-2' : '')}>
        <div>
        <div className="fade-up mb-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">
          {eyebrow}
        </div>
        <h1 className="fade-up [animation-delay:80ms] max-w-2xl font-serif text-[2.3rem] leading-[1.08] text-white sm:text-[3rem]">
          {title}
        </h1>
        {subtitle && <p className="fade-up [animation-delay:160ms] mt-5 max-w-xl text-[15px] leading-relaxed text-white/75 sm:text-[16px]">{subtitle}</p>}
        </div>
        {photo && <Image src={'/'+photo+'.png'} width={1536} height={1024} priority
          sizes="(min-width: 1120px) 502px, (min-width: 768px) 46vw, 92vw"
          className="w-full rounded-2xl ring-1 ring-white/20"
          alt={photo==='member'?'Illustration of a shop owner checking her phone':'Illustration of a SACCO officer reviewing an account with a member'}/>}
      </div>
    </section>
  )
}
