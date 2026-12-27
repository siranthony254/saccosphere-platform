import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { availableApis } from '@saccosphere/schemas'
import { legalDocs } from '@saccosphere/api-client'
import { usePermission } from '../hooks/useCapabilities'
import { LEGAL_KEY, unread } from '../pages/Legal/Legal'

/** A slim reminder while a SaccoSphere terms version is waiting for this SACCO's acknowledgement (F-43).
 *  Only for staff who can acknowledge; it can be put away until the next visit. */
export function LegalBanner() {
  const allowed = usePermission('SUPPORT_TICKET_CREATE') && availableApis.legalDocs
  const { pathname } = useLocation()
  const [hidden, setHidden] = useState(() => sessionStorage.getItem('legal-banner-hidden') === '1')
  const list = useQuery({ queryKey: LEGAL_KEY, queryFn: legalDocs.list, enabled: allowed, retry: false, staleTime: 5 * 60_000 })
  const waiting = (list.data ?? []).filter(d => unread(d).length)
  if (!allowed || hidden || !waiting.length || pathname.startsWith('/legal')) return null
  const coming = waiting.find(d => d.coming && !d.coming.acknowledged)
  return <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-200 bg-violet-50 px-5 py-2 text-sm text-violet-900">
    <span>{coming
      ? <>SaccoSphere has updated the <strong>{coming.title}</strong> from {new Date(coming.coming!.effective_from + 'T00:00:00')
        .toLocaleDateString('en-KE', { day: 'numeric', month: 'short' })}.</>
      : <>{waiting.length === 1 ? `Please read SaccoSphere's ${waiting[0].title}.` : `${waiting.length} SaccoSphere terms and policies are waiting for your acknowledgement.`}</>}
      {' '}<Link className="font-semibold underline" to="/legal">Read and acknowledge</Link></span>
    <button type="button" className="text-xs underline" onClick={() => { sessionStorage.setItem('legal-banner-hidden', '1'); setHidden(true) }}>Not now</button>
  </div>
}
