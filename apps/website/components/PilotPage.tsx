'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { PageHero } from '@/components/PageHero'
import { CONTACT } from '@/lib/constants'
import { pilotApi, type PilotInvite } from '@/lib/pilot'

type Ctx = { token: string; preview: boolean; invite: PilotInvite | null }
const PilotContext = createContext<Ctx>({ token: '', preview: false, invite: null })
export const usePilot = () => useContext(PilotContext)

const phoneHref = `tel:${CONTACT.phone.replace(/\s+/g, '')}`

export function PhoneLink() {
  return (
    <a className="font-semibold text-violet underline" href={phoneHref}>
      {CONTACT.phone}
    </a>
  )
}

/** Opens the private link, then shows the invitation. `children` is the
 *  invitation itself, the same for every SACCO. */
export function PilotPage({ token, children }: { token: string; children: React.ReactNode }) {
  const [state, setState] = useState<'loading' | 'ready' | 'gone'>('loading')
  const [invite, setInvite] = useState<PilotInvite | null>(null)
  const [preview, setPreview] = useState(false)

  useEffect(() => {
    let active = true
    // Our own team previews with ?preview=1, so it isn't counted as a visit.
    const isPreview = new URLSearchParams(window.location.search).has('preview')
    setPreview(isPreview)
    pilotApi.open(token, isPreview).then((result) => {
      if (!active) return
      if (result.ok) setInvite(result.data)
      // If our server can't be reached the invitation still shows; only the
      // forms give way to a phone number.
      setState(!result.ok && result.kind === 'gone' ? 'gone' : 'ready')
    })
    return () => {
      active = false
    }
  }, [token])

  if (state === 'loading') {
    return (
      <main aria-busy="true">
        <PageHero eyebrow="Pilot program" title="Opening your invitation…" />
        <div className="min-h-[50vh]" />
      </main>
    )
  }

  if (state === 'gone') {
    return (
      <main>
        <PageHero
          eyebrow="Pilot program"
          title="This link no longer works"
          subtitle="It may have run out, or been replaced by a newer one."
        />
        <p className="mx-auto max-w-page px-6 py-16 text-[15px] text-ink-soft sm:px-10">
          Call us on <PhoneLink /> and we will send you a new link.
        </p>
      </main>
    )
  }

  return (
    <PilotContext.Provider value={{ token, preview, invite }}>
      <main>
        {preview && (
          <p className="fixed inset-x-0 bottom-0 z-50 bg-gold px-4 py-2 text-center text-[13px] font-semibold text-navy">
            Preview. This visit is not counted, and the forms are switched off.
          </p>
        )}
        <PageHero
          eyebrow="Pilot program · An invitation"
          title={invite ? `${invite.sacco_name}, join us from the start` : 'Join us from the start'}
          subtitle="SaccoSphere launches at the end of January 2027. We would like your SACCO to be one of our first 10 pilot SACCOs."
        />
        {children}
      </main>
    </PilotContext.Provider>
  )
}

export function DemoButton() {
  const { token, preview, invite } = usePilot()
  const [state, setState] = useState<'idle' | 'opening' | 'failed'>('idle')
  if (!invite?.has_demo) return null

  async function open() {
    // Opened before waiting, or the browser would block the new tab.
    const tab = window.open('', '_blank')
    setState('opening')
    const result = await pilotApi.demo(token, preview)
    if (!result.ok) {
      tab?.close()
      return setState('failed')
    }
    if (tab) {
      tab.opener = null
      tab.location.href = result.data.url
    } else {
      window.location.href = result.data.url
    }
    setState('idle')
  }

  return (
    <div className="mt-8 rounded-card border border-mint/40 bg-mint/10 p-6">
      <p className="text-[15px] font-semibold text-ink">Look around a demo SACCO</p>
      <p className="mt-1 text-[14px] leading-relaxed text-ink-soft">Every member and figure in it is made up.</p>
      <button
        type="button"
        onClick={open}
        disabled={state === 'opening'}
        className="mt-4 rounded-lg bg-mint px-5 py-3 text-[14px] font-semibold text-navy hover:opacity-90 disabled:opacity-60"
      >
        {state === 'opening' ? 'Opening…' : 'Open the demo'}
      </button>
      {state === 'failed' && (
        <p role="status" className="mt-3 text-[13px] text-ink-soft">
          The demo did not open. Please try again in a minute.
        </p>
      )}
    </div>
  )
}

export function DeclineLink() {
  const { token, preview, invite } = usePilot()
  const [state, setState] = useState<'idle' | 'sure' | 'busy' | 'done' | 'failed'>('idle')
  if (!invite || invite.joined) return null
  if (state === 'done') {
    return (
      <p role="status" className="text-[14px] text-ink-soft">
        Thank you for telling us. We will not write to you again.
      </p>
    )
  }

  async function decline() {
    setState('busy')
    const result = await pilotApi.decline(token)
    setState(result.ok ? 'done' : 'failed')
  }

  const asking = state === 'sure' || state === 'busy'
  return (
    <p className="text-[14px] text-ink-soft">
      Not for your SACCO?{' '}
      <button
        type="button"
        onClick={asking ? decline : () => setState('sure')}
        disabled={preview || state === 'busy'}
        className={asking ? 'font-semibold text-violet underline' : 'underline'}
      >
        {asking ? 'Yes, please don’t write to us again' : 'Ask us not to write again'}
      </button>
      {state === 'failed' && ' That did not go through. Please try again.'}
    </p>
  )
}
